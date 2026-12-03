"""Async DS2 Connector client with local JSON fixture mock fallback."""

from __future__ import annotations

import json
from pathlib import Path
import time
from typing import Any

import httpx

from backend.config.settings import settings


class DS2ConnectorClient:
    """Fetches dataset payloads from local mock fixtures or live DS2 APIs."""

    async def fetch_dataset(self, dataset: dict[str, Any]) -> dict[str, Any]:
        """Fetch a single dataset defined by a registry entry in ``datasets.json``.

        Reads from ``settings.FIXTURES_DIR`` when ``settings.USE_MOCK_DATA`` is
        enabled, otherwise performs an asynchronous HTTP GET against
        ``settings.DS2_CONNECTOR_BASE_URL``.
        """
        endpoint_path = str(dataset.get("endpoint_path", ""))
        agreement_id = str(dataset.get("agreement_id", ""))
        mock_file = str(dataset.get("mock_fixture_file", ""))

        start = time.perf_counter()

        if settings.USE_MOCK_DATA:
            return self._fetch_mock(
                endpoint_path=endpoint_path,
                agreement_id=agreement_id,
                mock_file=mock_file,
                start=start,
            )

        return await self._fetch_live(
            endpoint_path=endpoint_path,
            agreement_id=agreement_id,
            start=start,
        )

    def _fetch_mock(
        self,
        endpoint_path: str,
        agreement_id: str,
        mock_file: str,
        start: float,
    ) -> dict[str, Any]:
        """Load a JSON payload from the configured fixtures directory."""
        if not mock_file:
            return self._error_result(
                endpoint_path=endpoint_path,
                agreement_id=agreement_id,
                source_mode="mock",
                start=start,
                error="Dataset entry does not define 'mock_fixture_file'.",
            )

        fixture_path = Path(settings.FIXTURES_DIR) / mock_file
        try:
            raw_text = fixture_path.read_text(encoding="utf-8")
            payload = json.loads(raw_text)
        except (OSError, json.JSONDecodeError) as exc:
            return self._error_result(
                endpoint_path=endpoint_path,
                agreement_id=agreement_id,
                source_mode="mock",
                start=start,
                error=f"Failed to load mock fixture '{fixture_path}': {exc}",
            )

        latency_ms = round((time.perf_counter() - start) * 1000.0, 2)
        return {
            "raw_payload": payload,
            "endpoint": endpoint_path,
            "agreement_id": agreement_id,
            "source_mode": "mock",
            "status": "ok",
            "latency_ms": latency_ms,
            "error": None,
        }

    async def _fetch_live(
        self,
        endpoint_path: str,
        agreement_id: str,
        start: float,
    ) -> dict[str, Any]:
        """Perform an async HTTP GET to the configured live DS2 Connector API."""
        base_url = str(getattr(settings, "DS2_CONNECTOR_BASE_URL", "")).strip()
        if not base_url:
            return self._error_result(
                endpoint_path=endpoint_path,
                agreement_id=agreement_id,
                source_mode="live",
                start=start,
                error="DS2_CONNECTOR_BASE_URL is not configured for live mode.",
            )

        url = f"{base_url.rstrip('/')}/{endpoint_path.lstrip('/')}"
        headers: dict[str, str] = {
            "Accept": "application/json",
            "X-DS2-Agreement-Id": agreement_id,
        }
        api_key = str(getattr(settings, "DS2_CONNECTOR_API_KEY", "")).strip()
        if api_key:
            headers["Authorization"] = f"Bearer {api_key}"

        timeout = float(getattr(settings, "REQUEST_TIMEOUT_SECONDS", 15.0) or 15.0)

        try:
            async with httpx.AsyncClient(timeout=timeout) as client:
                response = await client.get(url, headers=headers)
                response.raise_for_status()
                payload = response.json()
        except (httpx.HTTPError, ValueError) as exc:
            return self._error_result(
                endpoint_path=endpoint_path,
                agreement_id=agreement_id,
                source_mode="live",
                start=start,
                error=str(exc),
            )

        latency_ms = round((time.perf_counter() - start) * 1000.0, 2)
        return {
            "raw_payload": payload,
            "endpoint": endpoint_path,
            "agreement_id": agreement_id,
            "source_mode": "live",
            "status": "ok",
            "latency_ms": latency_ms,
            "error": None,
        }

    @staticmethod
    def _error_result(
        endpoint_path: str,
        agreement_id: str,
        source_mode: str,
        start: float,
        error: str,
    ) -> dict[str, Any]:
        """Build a standardized connector error response dictionary."""
        latency_ms = round((time.perf_counter() - start) * 1000.0, 2)
        return {
            "raw_payload": None,
            "endpoint": endpoint_path,
            "agreement_id": agreement_id,
            "source_mode": source_mode,
            "status": "error",
            "latency_ms": latency_ms,
            "error": error,
        }
