"""Gemini AI classifier with strict schema enforcement and deterministic fallbacks."""

from __future__ import annotations

import json
import logging
from typing import Any

from google import genai
from google.genai import types

from config import VALID_CATEGORIES, VALID_MODULES
from schemas import ClassificationResult, normalize_bool, to_snake_case

logger = logging.getLogger(__name__)

_CATEGORY_KEYWORDS: dict[str, tuple[str, ...]] = {
    "counselling": (
        "counselling",
        "counseling",
        "mental health",
        "depressed",
        "depression",
        "anxiety",
        "panic",
        "suicidal",
        "self harm",
        "self-harm",
        "overwhelmed",
        "stress",
        "stressed",
        "lonely",
        "therapy",
        "wellbeing",
    ),
    "wifi": ("wifi", "wi-fi", "internet", "network", "lan", "router", "hotspot", "connectivity"),
    "hostel": ("hostel", "dorm", "roommate", "warden", "water", "electricity", "ac ", "fan", "plumbing"),
    "mess": ("mess", "dining", "food", "canteen", "breakfast", "lunch", "dinner", "meal"),
    "transport": ("bus", "shuttle", "transport", "cab", "parking", "commute", "route"),
    "scholarship": ("scholarship", "financial aid", "stipend", "fellowship", "grant"),
    "certificate": ("certificate", "bonafide", "transcript", "degree", "migration", "tc ", "noc"),
    "resume": ("resume", "cv", "placement", "internship", "career", "portfolio"),
    "deadline": ("deadline", "assignment", "submission", "exam", "extension", "syllabus", "attendance", "academic"),
    "library": ("library", "book", "journal", "borrow", "return", "fine", "reading room"),
    "fee": ("fee", "fees", "tuition", "payment", "receipt", "refund", "invoice", "challan"),
}

_CATEGORY_TO_DEFAULT_MODULE: dict[str, str] = {
    "wifi": "campus",
    "hostel": "campus",
    "mess": "campus",
    "transport": "campus",
    "scholarship": "support",
    "certificate": "certificate",
    "resume": "career",
    "counselling": "emotional",
    "deadline": "academic",
    "library": "academic",
    "fee": "support",
}

_SYSTEM_INSTRUCTION = f"""You are the Student360 triage classifier for a university support platform.
Classify the student's message into a strict JSON object with these exact fields:
- category: MUST be one of {list(VALID_CATEGORIES)}
- module: MUST be one of {list(VALID_MODULES)}
- intent: short snake_case label describing the specific issue (e.g. "wifi_outage", "exam_extension", "mental_health_support")
- is_confidential: boolean; MUST be true if category is "counselling" or the message expresses emotional distress, mental health concerns, or sensitive personal matters.
- description: concise, clear 1-2 sentence summary of the student's request suitable for a ServiceNow ticket.
"""


def normalize_category(raw_category: Any, message: str) -> str:
    """Ensure category is strictly one of the 11 allowed ServiceNow u_category values."""
    if isinstance(raw_category, str):
        candidate = raw_category.strip().lower()
        if candidate in VALID_CATEGORIES:
            return candidate

    lowered = message.lower()
    for category, keywords in _CATEGORY_KEYWORDS.items():
        if any(kw in lowered for kw in keywords):
            return category

    return "deadline"


def normalize_module(raw_module: Any, category: str) -> str:
    """Ensure module is strictly one of the 6 allowed ServiceNow u_module values."""
    if isinstance(raw_module, str):
        candidate = raw_module.strip().lower()
        if candidate in VALID_MODULES:
            return candidate
    return _CATEGORY_TO_DEFAULT_MODULE.get(category, "support")


def _detect_confidentiality(category: str, raw_confidential: Any, message: str) -> bool:
    if category == "counselling":
        return True
    lowered = message.lower()
    if any(kw in lowered for kw in _CATEGORY_KEYWORDS["counselling"]):
        return True
    return normalize_bool(raw_confidential, default=False)


class GeminiClassifier:
    """Classifies student messages using Google Gemini structured JSON output."""

    def __init__(self, api_key: str, model: str = "gemini-2.5-flash") -> None:
        self._client = genai.Client(api_key=api_key)
        self._model = model

    def classify(self, message: str) -> ClassificationResult:
        """Classify a student message, falling back to deterministic heuristics on API/parse errors."""
        try:
            response = self._client.models.generate_content(
                model=self._model,
                contents=message,
                config=types.GenerateContentConfig(
                    system_instruction=_SYSTEM_INSTRUCTION,
                    response_mime_type="application/json",
                    temperature=0.1,
                ),
            )
            raw_text = (response.text or "").strip()
            if not raw_text:
                raise ValueError("Empty response from Gemini")
            payload = json.loads(raw_text)
            if not isinstance(payload, dict):
                raise ValueError("Gemini response JSON is not an object")
            return self._normalize_payload(payload, message)
        except Exception as exc:
            logger.warning("Gemini classification failed (%s); using deterministic fallback.", type(exc).__name__)
            return self._fallback_classify(message)

    def _normalize_payload(self, payload: dict[str, Any], message: str) -> ClassificationResult:
        category = normalize_category(payload.get("category"), message)
        module = normalize_module(payload.get("module"), category)
        is_confidential = _detect_confidentiality(category, payload.get("is_confidential"), message)
        intent = to_snake_case(str(payload.get("intent") or f"{category}_request"))
        description = str(payload.get("description") or message).strip() or message

        return ClassificationResult(
            category=category,  # type: ignore[arg-type]
            module=module,  # type: ignore[arg-type]
            intent=intent,
            is_confidential=is_confidential,
            description=description,
        )

    def _fallback_classify(self, message: str) -> ClassificationResult:
        category = normalize_category(None, message)
        module = normalize_module(None, category)
        is_confidential = _detect_confidentiality(category, False, message)
        return ClassificationResult(
            category=category,  # type: ignore[arg-type]
            module=module,  # type: ignore[arg-type]
            intent=f"{category}_request",
            is_confidential=is_confidential,
            description=message,
        )
