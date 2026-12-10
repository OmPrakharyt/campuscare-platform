"""Flask REST API for Student360."""

from __future__ import annotations

import hmac
import logging
import re
from flask import Flask, jsonify, request
from pydantic import ValidationError

from config import ConfigError, Settings
from gemini_classifier import GeminiClassifier
from schemas import ResolutionUpdateRequest, StudentMessageRequest, SyncTicketRequest
from servicenow_client import ServiceNowClient, ServiceNowError
from student360_service import Student360Service

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logger = logging.getLogger(__name__)

_SYS_ID_RE = re.compile(r"^[a-fA-F0-9]{32}$")
_STUDENT_ID_RE = re.compile(r"^[a-zA-Z0-9_-]{1,64}$")


def _error_response(message: str, code: str, status_code: int):
    return jsonify({"success": False, "error": message, "code": code}), status_code


def create_app(service: Student360Service | None = None, settings: Settings | None = None) -> Flask:
    """Application factory for Student360 backend."""
    app = Flask(__name__)

    if service is None:
        cfg = settings or Settings.from_env(require_all=True)
        sn_client = ServiceNowClient(
            instance_url=cfg.sn_instance_url,
            username=cfg.sn_api_user,
            password=cfg.sn_api_password,
        )
        classifier = GeminiClassifier(api_key=cfg.gemini_api_key, model=cfg.gemini_model)
        service = Student360Service(
            sn_client=sn_client,
            classifier=classifier,
            allow_confidential_api=cfg.allow_confidential_api,
        )
    else:
        cfg = settings

    expected_api_key = cfg.internal_api_key if cfg else ""

    @app.before_request
    def require_internal_api_key():
        if not request.path.startswith("/api/"):
            return None
        if not expected_api_key:
            return None
        provided = request.headers.get("X-API-Key", "")
        if not provided or not hmac.compare_digest(provided, expected_api_key):
            return _error_response("Unauthorized: missing or invalid X-API-Key.", "UNAUTHORIZED", 401)
        return None

    @app.get("/health")
    def health():
        return jsonify(
            {
                "success": True,
                "status": "ok",
                "service": "student360-backend",
                "confidential_api_enabled": cfg.allow_confidential_api if cfg else False,
            }
        ), 200

    @app.post("/api/student-request")
    def create_student_request():
        payload = request.get_json(silent=True)
        if not isinstance(payload, dict):
            return _error_response("Request body must be a JSON object.", "INVALID_JSON", 400)

        try:
            req_model = StudentMessageRequest.model_validate(payload)
        except ValidationError as exc:
            return _error_response(str(exc.errors()[0]["msg"]), "VALIDATION_ERROR", 400)

        if req_model.student_id and not _STUDENT_ID_RE.match(req_model.student_id):
            return _error_response("Invalid student_id format.", "VALIDATION_ERROR", 400)

        result = service.submit_request_from_message(
            message=req_model.message,
            student_id=req_model.student_id,
        )
        return jsonify(result.model_dump()), 201

    @app.post("/api/sync-ticket")
    def sync_ticket():
        payload = request.get_json(silent=True)
        if not isinstance(payload, dict):
            return _error_response("Request body must be a JSON object.", "INVALID_JSON", 400)

        try:
            req_model = SyncTicketRequest.model_validate(payload)
        except ValidationError as exc:
            return _error_response(str(exc.errors()[0]["msg"]), "VALIDATION_ERROR", 400)

        if req_model.student_id and not _STUDENT_ID_RE.match(req_model.student_id):
            return _error_response("Invalid student_id format.", "VALIDATION_ERROR", 400)

        result = service.sync_ticket(req_model)
        status_code = 200 if (result.duplicate or result.skipped) else 201
        return jsonify(result.model_dump()), status_code

    @app.get("/api/student-request")
    def list_student_requests():
        raw_limit = request.args.get("limit", "15")
        try:
            limit = int(raw_limit)
        except ValueError:
            return _error_response("Query parameter 'limit' must be an integer.", "VALIDATION_ERROR", 400)

        category = request.args.get("category")
        try:
            items = service.list_recent_requests(limit=limit, category=category)
        except ValueError as exc:
            return _error_response(str(exc), "VALIDATION_ERROR", 400)

        return jsonify({"success": True, "count": len(items), "requests": items}), 200

    @app.patch("/api/student-request/<sys_id>/resolve")
    def resolve_student_request(sys_id: str):
        cleaned_sys_id = sys_id.strip()
        if not _SYS_ID_RE.match(cleaned_sys_id):
            return _error_response("Invalid ServiceNow sys_id format.", "VALIDATION_ERROR", 400)

        payload = request.get_json(silent=True)
        if not isinstance(payload, dict):
            return _error_response("Request body must be a JSON object.", "INVALID_JSON", 400)

        try:
            req_model = ResolutionUpdateRequest.model_validate(payload)
        except ValidationError as exc:
            return _error_response(str(exc.errors()[0]["msg"]), "VALIDATION_ERROR", 400)

        updated = service.update_resolution(sys_id=cleaned_sys_id, resolution_summary=req_model.resolution_summary)
        return jsonify({"success": True, "request": updated}), 200

    @app.get("/api/student-360/<student_id>")
    def get_student_360(student_id: str):
        cleaned_id = student_id.strip()
        if not _STUDENT_ID_RE.match(cleaned_id):
            return _error_response("Invalid student_id format.", "VALIDATION_ERROR", 400)

        view = service.get_student_360_view(student_id=cleaned_id)
        return jsonify(view.model_dump()), 200

    @app.errorhandler(ServiceNowError)
    def handle_servicenow_error(exc: ServiceNowError):
        return _error_response(str(exc), exc.code, exc.status_code)

    @app.errorhandler(Exception)
    def handle_unexpected_error(exc: Exception):
        logger.exception("Unhandled server error: %s", type(exc).__name__)
        return _error_response("Internal server error.", "INTERNAL_ERROR", 500)

    return app


if __name__ == "__main__":
    try:
        runtime_settings = Settings.from_env(require_all=True)
    except ConfigError as err:
        raise SystemExit(f"Configuration error: {err}") from err

    flask_app = create_app(settings=runtime_settings)
    flask_app.run(host="127.0.0.1", port=runtime_settings.app_port, debug=False)
