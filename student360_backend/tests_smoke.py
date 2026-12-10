"""Unit and smoke tests for Student360 backend."""

from __future__ import annotations

import os
from unittest.mock import MagicMock

import pytest

from app import create_app
from config import Settings, VALID_CATEGORIES
from gemini_classifier import GeminiClassifier, normalize_category, normalize_module
from schemas import ClassificationResult, Student360ViewResponse, StudentRequestSubmitResponse
from servicenow_client import ServiceNowClient
from student360_service import Student360Service


def test_category_normalization_and_fallback():
    assert normalize_category("wifi", "internet down") == "wifi"
    assert normalize_category("WIFI", "internet down") == "wifi"
    assert normalize_category("unknown_cat", "My hostel room AC is broken") == "hostel"
    assert normalize_category(None, "I feel very anxious and need counselling") == "counselling"
    assert normalize_category("invalid", "random text") in VALID_CATEGORIES


def test_module_normalization():
    assert normalize_module("campus", "wifi") == "campus"
    assert normalize_module("invalid_mod", "counselling") == "emotional"
    assert normalize_module(None, "resume") == "career"


def test_confidential_filtering():
    mock_sn = MagicMock(spec=ServiceNowClient)
    mock_classifier = MagicMock(spec=GeminiClassifier)
    service = Student360Service(sn_client=mock_sn, classifier=mock_classifier, allow_confidential_api=False)

    records = [
        {"sys_id": "1", "u_category": "wifi", "u_is_confidential": "false"},
        {"sys_id": "2", "u_category": "counselling", "u_is_confidential": "true"},
        {"sys_id": "3", "u_category": "fee", "u_is_confidential": {"value": "false", "display_value": "false"}},
    ]
    safe, conf_count = service.filter_confidential_requests(records)
    assert len(safe) == 2
    assert conf_count == 1
    assert all(r["sys_id"] != "2" for r in safe)


def test_payload_building():
    mock_sn = MagicMock(spec=ServiceNowClient)
    mock_classifier = MagicMock(spec=GeminiClassifier)
    service = Student360Service(sn_client=mock_sn, classifier=mock_classifier)

    classification = ClassificationResult(
        category="counselling",
        module="emotional",
        intent="mental_health_support",
        is_confidential=True,
        description="Student requested confidential counselling.",
    )
    payload = service.build_request_payload(classification, student_sys_id="abc123")
    assert payload == {
        "u_category": "counselling",
        "u_module": "emotional",
        "u_ai_intent": "mental_health_support",
        "u_is_confidential": "true",
        "u_description": "Student requested confidential counselling.",
        "u_student": "abc123",
    }


def test_flask_endpoints_smoke():
    mock_service = MagicMock(spec=Student360Service)
    mock_service.submit_request_from_message.return_value = StudentRequestSubmitResponse(
        ticket_id="SRQ01099",
        sys_id="sys999",
        routed_to="Campus Maintenance",
        intent="wifi_outage",
        category="wifi",
        module="campus",
        is_confidential=False,
    )
    mock_service.list_recent_requests.return_value = [{"sys_id": "sys999", "number": "SRQ01099"}]
    mock_service.update_resolution.return_value = {"sys_id": "sys999", "u_resolution_summary": "Router reset"}
    mock_service.get_student_360_view.return_value = Student360ViewResponse(
        student={"u_student_id": "2400032679", "u_name": "Test Student"},
        tasks={"pending": [], "completed": []},
        requests=[],
        confidential_items_count=0,
    )

    app = create_app(service=mock_service)
    client = app.test_client()

    health_resp = client.get("/health")
    assert health_resp.status_code == 200
    assert health_resp.get_json()["status"] == "ok"

    post_resp = client.post("/api/student-request", json={"message": "Hostel WiFi is down", "student_id": "2400032679"})
    assert post_resp.status_code == 201
    assert post_resp.get_json()["ticket_id"] == "SRQ01099"

    list_resp = client.get("/api/student-request?limit=5")
    assert list_resp.status_code == 200
    assert list_resp.get_json()["count"] == 1

    patch_resp = client.patch(f"/api/student-request/{'a' * 32}/resolve", json={"resolution_summary": "Router reset"})
    assert patch_resp.status_code == 200
    assert patch_resp.get_json()["success"] is True

    view_resp = client.get("/api/student-360/2400032679")
    assert view_resp.status_code == 200
    assert view_resp.get_json()["student"]["u_student_id"] == "2400032679"


@pytest.mark.skipif(os.getenv("RUN_LIVE_TESTS") != "1", reason="Set RUN_LIVE_TESTS=1 to run live PDI/Gemini tests.")
def test_live_servicenow_connectivity():
    cfg = Settings.from_env(require_all=True)
    sn = ServiceNowClient(cfg.sn_instance_url, cfg.sn_api_user, cfg.sn_api_password)
    records = sn.query_records("x_2336816_studen_0_u_student_request", sysparm_limit=1)
    assert isinstance(records, list)
