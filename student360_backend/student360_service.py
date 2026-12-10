"""Business logic orchestrating Gemini classification and ServiceNow Student360 tables."""

from __future__ import annotations

from typing import Any

from config import (
    CATEGORY_TO_GROUP,
    TABLE_ACADEMIC_TASK,
    TABLE_STUDENT_PROFILE,
    TABLE_STUDENT_REQUEST,
    VALID_CATEGORIES,
)
from gemini_classifier import GeminiClassifier
from schemas import (
    ClassificationResult,
    Student360ViewResponse,
    StudentRequestSubmitResponse,
    SyncTicketRequest,
    SyncTicketResponse,
    normalize_bool,
)
from servicenow_client import ServiceNowClient, ServiceNowNotFoundError


def extract_field_value(field: Any, prefer_display: bool = False) -> str:
    """Safely extract string values from ServiceNow fields (plain string or {display_value, value} dict)."""
    if field is None:
        return ""
    if isinstance(field, dict):
        if prefer_display:
            return str(field.get("display_value") or field.get("value") or "").strip()
        return str(field.get("value") or field.get("display_value") or "").strip()
    return str(field).strip()


def simplify_record(record: dict[str, Any]) -> dict[str, Any]:
    """Flatten ServiceNow {display_value, value} dicts into clean JSON-friendly values."""
    simplified: dict[str, Any] = {}
    for key, val in record.items():
        if isinstance(val, dict) and ("display_value" in val or "value" in val):
            simplified[key] = val.get("display_value") if val.get("display_value") not in (None, "") else val.get("value")
        else:
            simplified[key] = val
    return simplified


class Student360Service:
    """Coordinates Student360 workflows across Gemini and ServiceNow."""

    def __init__(
        self,
        sn_client: ServiceNowClient,
        classifier: GeminiClassifier,
        allow_confidential_api: bool = False,
    ) -> None:
        self._sn = sn_client
        self._classifier = classifier
        self._allow_confidential_api = allow_confidential_api

    def _resolve_student_sys_id(self, student_id: str | None) -> str | None:
        if not student_id:
            return None
        profiles = self._sn.query_records(
            TABLE_STUDENT_PROFILE,
            sysparm_query=f"u_student_id={student_id}",
            sysparm_fields="sys_id,u_student_id",
            sysparm_limit=1,
            display_value="false",
        )
        if not profiles:
            return None
        return extract_field_value(profiles[0].get("sys_id")) or None

    def build_request_payload(
        self,
        classification: ClassificationResult,
        student_sys_id: str | None = None,
    ) -> dict[str, Any]:
        """Build the ServiceNow Student Request POST payload without overriding SN routing rules."""
        payload: dict[str, Any] = {
            "u_category": classification.category,
            "u_module": classification.module,
            "u_ai_intent": classification.intent,
            "u_is_confidential": "true" if classification.is_confidential else "false",
            "u_description": classification.description,
        }
        if student_sys_id:
            payload["u_student"] = student_sys_id
        return payload

    def submit_request_from_message(
        self,
        message: str,
        student_id: str | None = None,
    ) -> StudentRequestSubmitResponse:
        """Classify a student message and create a Student Request in ServiceNow."""
        classification = self._classifier.classify(message)
        student_sys_id = self._resolve_student_sys_id(student_id)
        payload = self.build_request_payload(classification, student_sys_id=student_sys_id)

        created = self._sn.create_record(TABLE_STUDENT_REQUEST, payload, display_value="all")
        ticket_id = extract_field_value(created.get("number"))
        sys_id = extract_field_value(created.get("sys_id"))
        routed_to = (
            extract_field_value(created.get("u_assignment_group"), prefer_display=True)
            or CATEGORY_TO_GROUP.get(classification.category, "Support")
        )

        return StudentRequestSubmitResponse(
            ticket_id=ticket_id,
            sys_id=sys_id,
            routed_to=routed_to,
            intent=classification.intent,
            category=classification.category,
            module=classification.module,
            is_confidential=classification.is_confidential,
        )

    def filter_confidential_requests(
        self,
        requests_list: list[dict[str, Any]],
    ) -> tuple[list[dict[str, Any]], int]:
        """Filter out confidential requests unless ALLOW_CONFIDENTIAL_API is explicitly enabled."""
        if self._allow_confidential_api:
            return [simplify_record(r) for r in requests_list], 0

        safe_requests: list[dict[str, Any]] = []
        confidential_count = 0
        for rec in requests_list:
            is_conf = normalize_bool(extract_field_value(rec.get("u_is_confidential")), default=False)
            if is_conf:
                confidential_count += 1
            else:
                safe_requests.append(simplify_record(rec))
        return safe_requests, confidential_count

    def get_student_360_view(self, student_id: str) -> Student360ViewResponse:
        """Return unified Student Profile, pending/completed Academic Tasks, and safe Requests."""
        profiles = self._sn.query_records(
            TABLE_STUDENT_PROFILE,
            sysparm_query=f"u_student_id={student_id}",
            sysparm_limit=1,
            display_value="all",
        )
        if not profiles:
            raise ServiceNowNotFoundError(f"Student profile not found for student_id={student_id!r}.")

        profile = simplify_record(profiles[0])
        profile_sys_id = extract_field_value(profiles[0].get("sys_id"))

        raw_tasks = self._sn.query_records(
            TABLE_ACADEMIC_TASK,
            sysparm_query=f"u_student={profile_sys_id}^ORDERBYu_due_date",
            sysparm_limit=50,
            display_value="all",
        )
        pending_tasks: list[dict[str, Any]] = []
        completed_tasks: list[dict[str, Any]] = []
        for task in raw_tasks:
            is_done = normalize_bool(extract_field_value(task.get("u_completed")), default=False)
            simplified = simplify_record(task)
            if is_done:
                completed_tasks.append(simplified)
            else:
                pending_tasks.append(simplified)

        raw_requests = self._sn.query_records(
            TABLE_STUDENT_REQUEST,
            sysparm_query=f"u_student={profile_sys_id}^ORDERBYDESCsys_created_on",
            sysparm_limit=50,
            display_value="all",
        )
        safe_requests, confidential_count = self.filter_confidential_requests(raw_requests)

        return Student360ViewResponse(
            student=profile,
            tasks={"pending": pending_tasks, "completed": completed_tasks},
            requests=safe_requests,
            confidential_items_count=confidential_count,
        )

    def list_recent_requests(self, limit: int = 15, category: str | None = None) -> list[dict[str, Any]]:
        """List recent non-confidential Student Requests, optionally filtered by category."""
        safe_limit = max(1, min(limit, 100))
        query_parts = ["u_is_confidential!=true"]
        if category:
            cleaned_cat = category.strip().lower()
            if cleaned_cat not in VALID_CATEGORIES:
                raise ValueError(f"Invalid category {category!r}. Must be one of {VALID_CATEGORIES}.")
            query_parts.append(f"u_category={cleaned_cat}")
        query_parts.append("ORDERBYDESCsys_created_on")

        records = self._sn.query_records(
            TABLE_STUDENT_REQUEST,
            sysparm_query="^".join(query_parts),
            sysparm_limit=safe_limit,
            display_value="all",
        )
        safe_requests, _ = self.filter_confidential_requests(records)
        return safe_requests

    def update_resolution(self, sys_id: str, resolution_summary: str) -> dict[str, Any]:
        """Update u_resolution_summary on an existing Student Request."""
        updated = self._sn.update_record(
            TABLE_STUDENT_REQUEST,
            sys_id,
            {"u_resolution_summary": resolution_summary},
            display_value="all",
        )
        return simplify_record(updated)

    def sync_ticket(self, req: SyncTicketRequest) -> SyncTicketResponse:
        """Sync a pre-classified CampusCare ticket to ServiceNow without calling Gemini."""
        if req.category == "counselling" or req.module == "emotional":
            return SyncTicketResponse(
                success=True,
                skipped=True,
                reason="Sensitive/counselling categories are not synced via general sync.",
            )

        existing = self._sn.query_records(
            TABLE_STUDENT_REQUEST,
            sysparm_query=f"u_external_ref={req.external_ref}",
            sysparm_fields="sys_id,number",
            sysparm_limit=1,
            display_value="false",
        )
        if existing:
            return SyncTicketResponse(
                success=True,
                sn_sys_id=extract_field_value(existing[0].get("sys_id")) or None,
                sn_number=extract_field_value(existing[0].get("number")) or None,
                duplicate=True,
            )

        student_sys_id = self._resolve_student_sys_id(req.student_id)
        payload: dict[str, Any] = {
            "u_external_ref": req.external_ref,
            "u_category": req.category,
            "u_module": req.module,
            "u_ai_intent": req.intent,
            "u_is_confidential": "false",
            "u_description": req.description,
        }
        if student_sys_id:
            payload["u_student"] = student_sys_id

        created = self._sn.create_record(TABLE_STUDENT_REQUEST, payload, display_value="all")
        return SyncTicketResponse(
            success=True,
            sn_sys_id=extract_field_value(created.get("sys_id")) or None,
            sn_number=extract_field_value(created.get("number")) or None,
            duplicate=False,
        )
