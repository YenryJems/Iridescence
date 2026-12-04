"""Application settings and dynamic DS2 dataset registry loader."""

from __future__ import annotations

import json
import logging
import os
from pathlib import Path
from typing import Any

from dotenv import load_dotenv

logger = logging.getLogger(__name__)

_BACKEND_DIR = Path(__file__).resolve().parent.parent
_BASE_DIR = _BACKEND_DIR.parent

# Load repo-root .env first, then allow backend/.env to override.
load_dotenv(_BASE_DIR / ".env", override=False)
load_dotenv(_BACKEND_DIR / ".env", override=True)

_PLACEHOLDER_KEYS = {
    "",
    "your_key_here",
    "your_api_key",
    "your_gemini_api_key",
    "changeme",
    "placeholder",
    "none",
    "null",
}


def _parse_bool(value: str | None, default: bool = True) -> bool:
    """Parse common truthy/falsy string representations into a boolean."""
    if value is None:
        return default
    normalized = value.strip().lower()
    if normalized in {"true", "1", "yes", "on"}:
        return True
    if normalized in {"false", "0", "no", "off"}:
        return False
    return default


def _parse_float(value: str | None, default: float = 15.0) -> float:
    """Parse a positive float value safely with a fallback default."""
    if value is None or not value.strip():
        return default
    try:
        parsed = float(value.strip())
        return parsed if parsed > 0 else default
    except ValueError:
        return default


def _parse_origins(value: str | None) -> list[str]:
    """Parse a comma-separated CORS origins string into a clean list."""
    if not value:
        return ["http://localhost:5173", "http://localhost:8000"]
    origins = [origin.strip() for origin in value.split(",") if origin.strip()]
    return origins or ["http://localhost:5173", "http://localhost:8000"]


class Settings:
    """Runtime settings for DS2 EcoPulse loaded from environment variables."""

    BASE_DIR: Path = _BASE_DIR
    BACKEND_DIR: Path = _BACKEND_DIR
    DATASETS_PATH: Path = _BACKEND_DIR / "config" / "datasets.json"
    FIXTURES_DIR: Path = _BACKEND_DIR / "fixtures"
    FRONTEND_DIST_DIR: Path = _BASE_DIR / "frontend" / "dist"

    def __init__(self) -> None:
        self.GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "").strip()
        self.GEMINI_FALLBACK_API_KEY: str = os.getenv(
            "GEMINI_FALLBACK_API_KEY", ""
        ).strip()
        self.GEMINI_MODEL: str = (
            os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip()
            or "gemini-3.5-flash-lite"
        )
        self.DS2_CONNECTOR_BASE_URL: str = (
            os.getenv(
                "DS2_CONNECTOR_BASE_URL",
                "https://sandbox-connector.ds2.example.eu",
            )
            .strip()
            .rstrip("/")
        )
        self.DS2_CONNECTOR_API_KEY: str = os.getenv(
            "DS2_CONNECTOR_API_KEY", ""
        ).strip()
        self.USE_MOCK_DATA: bool = _parse_bool(
            os.getenv("USE_MOCK_DATA"), default=True
        )
        self.REQUEST_TIMEOUT_SECONDS: float = _parse_float(
            os.getenv("REQUEST_TIMEOUT_SECONDS"), default=15.0
        )
        self.CORS_ORIGINS: list[str] = _parse_origins(
            os.getenv("CORS_ORIGINS")
        )

    def get_gemini_api_keys(self) -> list[str]:
        """Return ordered non-placeholder Gemini API keys (primary first, then fallback)."""
        keys: list[str] = []
        for raw in (self.GEMINI_API_KEY, self.GEMINI_FALLBACK_API_KEY):
            cleaned = (raw or "").strip()
            if cleaned and cleaned.lower() not in _PLACEHOLDER_KEYS and cleaned not in keys:
                keys.append(cleaned)
        return keys

    def is_llm_configured(self) -> bool:
        """Return True when at least one non-placeholder Gemini API key is configured."""
        return bool(self.get_gemini_api_keys())


settings = Settings()


def load_datasets() -> list[dict[str, Any]]:
    """Read active dataset definitions dynamically from backend/config/datasets.json."""
    path = settings.DATASETS_PATH
    if not path.is_file():
        logger.warning("Dataset registry file not found at %s", path)
        return []

    try:
        raw = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        logger.error("Failed to read dataset registry %s: %s", path, exc)
        return []

    datasets = raw.get("datasets", []) if isinstance(raw, dict) else []
    if not isinstance(datasets, list):
        logger.warning("Invalid 'datasets' entry in %s; expected list", path)
        return []

    return [entry for entry in datasets if isinstance(entry, dict) and entry.get("id")]


def get_dataset_by_id(dataset_id: str) -> dict[str, Any] | None:
    """Look up a registered dataset by ID dynamically from datasets.json."""
    if not dataset_id or not isinstance(dataset_id, str):
        return None

    target = dataset_id.strip()
    datasets = load_datasets()

    for dataset in datasets:
        if dataset.get("id") == target:
            return dataset

    target_lower = target.lower()
    for dataset in datasets:
        if str(dataset.get("id", "")).strip().lower() == target_lower:
            return dataset

    return None
