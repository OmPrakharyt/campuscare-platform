"""Configuration, environment validation, and ServiceNow domain constants."""

from __future__ import annotations

import os
from dataclasses import dataclass
from dotenv import load_dotenv

load_dotenv()


class ConfigError(RuntimeError):
    """Raised when required environment configuration is missing or invalid."""


# Exact 11 u_category values -> Assignment Group display names
CATEGORY_TO_GROUP: dict[str, str] = {
    "wifi": "Campus Maintenance",
    "hostel": "Hostel Services",
    "mess": "Mess & Dining",
    "transport": "Transport Services",
    "scholarship": "Scholarships",
    "certificate": "Certificate Cell",
    "resume": "Career & Placement Cell",
    "counselling": "Counselling & Wellbeing",
    "deadline": "Academic Support",
    "library": "Library Services",
    "fee": "Fee & Accounts",
}

VALID_CATEGORIES: tuple[str, ...] = tuple(CATEGORY_TO_GROUP.keys())

VALID_MODULES: tuple[str, ...] = (
    "academic",
    "campus",
    "career",
    "certificate",
    "emotional",
    "support",
)

# ServiceNow scoped table names (x_2336816_studen_0)
TABLE_STUDENT_REQUEST = "x_2336816_studen_0_u_student_request"
TABLE_STUDENT_PROFILE = "x_2336816_studen_0_u_student_profile"
TABLE_ACADEMIC_TASK = "x_2336816_studen_0_u_academic_task"


def _parse_bool(value: str | None, default: bool = False) -> bool:
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


@dataclass(frozen=True)
class Settings:
    """Validated runtime configuration."""

    gemini_api_key: str
    gemini_model: str
    sn_instance_url: str
    sn_api_user: str
    sn_api_password: str
    app_port: int
    allow_confidential_api: bool
    internal_api_key: str

    @classmethod
    def from_env(cls, require_all: bool = True) -> "Settings":
        """Load and validate settings from environment variables."""
        gemini_api_key = os.getenv("GEMINI_API_KEY", "").strip()
        gemini_model = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip() or "gemini-2.5-flash"
        sn_instance_url = os.getenv("SN_INSTANCE_URL", "").strip().rstrip("/")
        sn_api_user = os.getenv("SN_API_USER", "").strip()
        sn_api_password = os.getenv("SN_API_PASSWORD", "").strip()
        internal_api_key = os.getenv("INTERNAL_API_KEY", "").strip()

        raw_port = os.getenv("APP_PORT", "5000").strip()
        try:
            app_port = int(raw_port)
        except ValueError as exc:
            raise ConfigError(f"APP_PORT must be an integer, got {raw_port!r}.") from exc

        allow_confidential_api = _parse_bool(os.getenv("ALLOW_CONFIDENTIAL_API"), default=False)

        if require_all:
            missing = []
            if not gemini_api_key:
                missing.append("GEMINI_API_KEY")
            if not sn_instance_url:
                missing.append("SN_INSTANCE_URL")
            if not sn_api_user:
                missing.append("SN_API_USER")
            if not sn_api_password:
                missing.append("SN_API_PASSWORD")
            if missing:
                raise ConfigError(
                    "Missing required environment variable(s): "
                    + ", ".join(missing)
                    + ". Copy .env.example to .env and populate all required values."
                )

        return cls(
            gemini_api_key=gemini_api_key,
            gemini_model=gemini_model,
            sn_instance_url=sn_instance_url,
            sn_api_user=sn_api_user,
            sn_api_password=sn_api_password,
            app_port=app_port,
            allow_confidential_api=allow_confidential_api,
            internal_api_key=internal_api_key,
        )
