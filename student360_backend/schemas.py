"""Pydantic data models and normalization helpers for Student360."""

from __future__ import annotations

import re
from typing import Any, Literal
from pydantic import BaseModel, Field, field_validator

from config import VALID_CATEGORIES, VALID_MODULES


def normalize_bool(value: Any, default: bool = False) -> bool:
    """Normalize ServiceNow/JSON boolean representations ('true', '1', True) safely."""
    if isinstance(value, bool):
        return value
    if value is None:
        return default
    if isinstance(value, (int, float)):
        return bool(value)
    if isinstance(value, str):
        cleaned = value.strip().lower()
        if cleaned in {"true", "1", "yes", "on"}:
            return True
        if cleaned in {"false", "0", "no", "off", ""}:
            return False
    return default


def to_snake_case(value: str, default: str = "general_support") -> str:
    """Convert an arbitrary intent string into clean snake_case."""
    cleaned = re.sub(r"[^a-zA-Z0-9]+", "_", value.strip().lower()).strip("_")
    return cleaned[:64] if cleaned else default


class StudentMessageRequest(BaseModel):
    """Incoming student support message payload."""

    message: str = Field(..., min_length=1, max_length=4000)
    student_id: str | None = Field(default=None, max_length=64)

    @field_validator("message")
    @classmethod
    def validate_message(cls, v: str) -> str:
        cleaned = " ".join(v.strip().split())
        if not cleaned:
            raise ValueError("message must not be empty.")
        return cleaned

    @field_validator("student_id")
    @classmethod
    def validate_student_id(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        return cleaned if cleaned else None


class ClassificationResult(BaseModel):
    """Normalized Gemini classification output."""

    category: Literal[
        "wifi",
        "hostel",
        "mess",
        "transport",
        "scholarship",
        "certificate",
        "resume",
        "counselling",
        "deadline",
        "library",
        "fee",
    ]
    module: Literal[
        "academic",
        "campus",
        "career",
        "certificate",
        "emotional",
        "support",
    ]
    intent: str = Field(..., min_length=1, max_length=64)
    is_confidential: bool = False
    description: str = Field(..., min_length=1, max_length=2000)

    @field_validator("intent")
    @classmethod
    def clean_intent(cls, v: str) -> str:
        return to_snake_case(v)

    @field_validator("is_confidential", mode="before")
    @classmethod
    def parse_confidential(cls, v: Any) -> bool:
        return normalize_bool(v, default=False)

    @field_validator("description")
    @classmethod
    def clean_description(cls, v: str) -> str:
        cleaned = " ".join(v.strip().split())
        if not cleaned:
            raise ValueError("description must not be empty.")
        return cleaned[:2000]


class ResolutionUpdateRequest(BaseModel):
    """Payload for updating u_resolution_summary on a Student Request."""

    resolution_summary: str = Field(..., min_length=1, max_length=4000)

    @field_validator("resolution_summary")
    @classmethod
    def clean_summary(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("resolution_summary must not be empty.")
        return cleaned


class StudentRequestSubmitResponse(BaseModel):
    """Response returned after creating a ServiceNow Student Request."""

    success: bool = True
    ticket_id: str
    sys_id: str
    routed_to: str
    intent: str
    category: str
    module: str
    is_confidential: bool


class Student360ViewResponse(BaseModel):
    """Unified Student360 profile, academic tasks, and safe requests view."""

    success: bool = True
    student: dict[str, Any]
    tasks: dict[str, list[dict[str, Any]]]
    requests: list[dict[str, Any]]
    confidential_items_count: int = 0


class SyncTicketRequest(BaseModel):
    """Pre-classified ticket sync payload from CampusCare Next.js server."""

    external_ref: str = Field(..., min_length=1, max_length=100)
    category: Literal[
        "wifi",
        "hostel",
        "mess",
        "transport",
        "scholarship",
        "certificate",
        "resume",
        "counselling",
        "deadline",
        "library",
        "fee",
    ]
    module: Literal[
        "academic",
        "campus",
        "career",
        "certificate",
        "emotional",
        "support",
    ]
    description: str = Field(..., min_length=1, max_length=2000)
    intent: str = Field(..., min_length=1, max_length=64)
    student_id: str | None = Field(default=None, max_length=64)

    @field_validator("external_ref", "description")
    @classmethod
    def clean_text(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Field must not be empty.")
        return cleaned

    @field_validator("intent")
    @classmethod
    def clean_intent(cls, v: str) -> str:
        return to_snake_case(v)

    @field_validator("student_id")
    @classmethod
    def clean_student_id(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        return cleaned if cleaned else None


class SyncTicketResponse(BaseModel):
    """Response returned from POST /api/sync-ticket."""

    success: bool = True
    sn_sys_id: str | None = None
    sn_number: str | None = None
    duplicate: bool = False
    skipped: bool = False
    reason: str | None = None
