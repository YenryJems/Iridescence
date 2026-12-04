"""Async DS2 Connector client with per-offer Local Catalog auth, pagination, and mock fallback."""

from __future__ import annotations

import json
import os
from pathlib import Path
import time
from typing import Any

import httpx

from backend.config.settings import settings


class DS2ConnectorClient:
    """Fetches dataset payloads from local mock fixtures or live DS2 Local Catalog APIs."""

    async def fetch_dataset(
        self,
        dataset: dict[str, Any],
        query_params: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        """Fetch a single dataset defined by a registry entry in ``datasets.json``.

        Reads from ``settings.FIXTURES_DIR`` when ``settings.USE_MOCK_DATA`` is
        enabled; otherwise performs an asynchronous HTTP GET against the
        dataset's ``endpoint_url`` (preferred) or ``DS2_CONNECTOR_BASE_URL + endpoint_path``.
        """
        endpoint_url = self._resolve_endpoint_url(dataset)
        endpoint_label = endpoint_url or str(dataset.get("endpoint_path", ""))
        agreement_id = str(dataset.get("agreement_id", ""))
        mock_file = str(dataset.get("mock_fixture_file", ""))

        start = time.perf_counter()

        if settings.USE_MOCK_DATA:
            return self._fetch_mock(
                endpoint_label=endpoint_label,
                agreement_id=agreement_id,
                mock_file=mock_file,
                start=start,
            )

        return await self._fetch_live(
            dataset=dataset,
            endpoint_url=endpoint_url,
            endpoint_label=endpoint_label,
            agreement_id=agreement_id,
            query_params=query_params,
            start=start,
        )

    @staticmethod
    def _resolve_endpoint_url(dataset: dict[str, Any]) -> str:
        """Resolve a dataset's full live URL from env var, endpoint_url, or base + path."""
        url_env = str(dataset.get("endpoint_url_env", "")).strip()
        if url_env:
            from_env = os.getenv(url_env, "").strip()
            if from_env:
                return from_env

        direct_url = str(dataset.get("endpoint_url", "")).strip()
        if direct_url:
            return direct_url

        endpoint_path = str(dataset.get("endpoint_path", "")).strip()
        base_url = str(getattr(settings, "DS2_CONNECTOR_BASE_URL", "")).strip()
        if base_url and endpoint_path:
            return f"{base_url.rstrip('/')}/{endpoint_path.lstrip('/')}"
        return endpoint_path

    @staticmethod
    def _resolve_auth_header(dataset: dict[str, Any]) -> str | None:
        """Resolve per-offer Authorization header verbatim (no forced Bearer prefix)."""
        token_env = str(dataset.get("auth_token_env", "")).strip()
        if token_env:
            token = os.getenv(token_env, "").strip()
            if token:
                return token

        global_key = str(getattr(settings, "DS2_CONNECTOR_API_KEY", "")).strip()
        if global_key:
            return global_key
        return None

    @staticmethod
    def _build_request_params(
        dataset: dict[str, Any],
        query_params: dict[str, Any] | None,
    ) -> dict[str, Any]:
        """Merge dataset defaults with runtime query params, adapting pagination style."""
        defaults = dataset.get("default_query_params")
        merged: dict[str, Any] = dict(defaults) if isinstance(defaults, dict) else {}
        runtime = dict(query_params) if isinstance(query_params, dict) else {}

        style = str(dataset.get("pagination_style", "page_size")).strip().lower()
        if style == "limit_offset":
            limit_val = runtime.pop("limit", None)
            page_size = runtime.pop("pageSize", runtime.pop("page_size", None))
            page_num = runtime.pop("page", None)
            offset_val = runtime.pop("offset", None)
            from_time = runtime.pop("fromTime", runtime.pop("start", None))
            to_time = runtime.pop("toTime", runtime.pop("end", None))

            effective_limit = limit_val if limit_val is not None else page_size
            if effective_limit is not None:
                merged["limit"] = min(max(int(effective_limit), 1), 500)
            if offset_val is not None:
                merged["offset"] = max(int(offset_val), 0)
            elif page_num is not None:
                per_page = int(merged.get("limit", 100))
                merged["offset"] = max(int(page_num) - 1, 0) * per_page
            if from_time:
                merged["start"] = str(from_time)
            if to_time:
                merged["end"] = str(to_time)
            merged.update(runtime)
        else:
            merged.update(runtime)

        return {k: v for k, v in merged.items() if v is not None and v != ""}

    @staticmethod
    def _extract_pagination(payload: Any) -> dict[str, Any] | None:
        """Extract normalized pagination metadata from top-level or Agronit meta blocks."""
        if not isinstance(payload, dict):
            return None

        meta = payload.get("meta")
        if isinstance(meta, dict):
            total = meta.get("total")
            limit = meta.get("limit", meta.get("returned"))
            offset = meta.get("offset")
            if any(v is not None for v in (total, limit, offset)):
                info: dict[str, Any] = {}
                if limit is not None:
                    info["pageSize"] = int(limit)
                if offset is not None and limit:
                    info["page"] = (int(offset) // max(int(limit), 1)) + 1
                if total is not None:
                    info["total"] = int(total)
                if meta.get("nextOffset") is not None:
                    info["nextOffset"] = int(meta["nextOffset"])
                return info

        page = payload.get("page")
        page_size = payload.get("pageSize", payload.get("page_size"))
        total = payload.get("total", payload.get("totalCount"))
        if any(v is not None for v in (page, page_size, total)):
            info = {}
            if page is not None:
                info["page"] = page
            if page_size is not None:
                info["pageSize"] = page_size
            if total is not None:
                info["total"] = total
            return info

        return None

    def _fetch_mock(
        self,
        endpoint_label: str,
        agreement_id: str,
        mock_file: str,
        start: float,
    ) -> dict[str, Any]:
        """Load a JSON payload from the configured fixtures directory."""
        if not mock_file:
            return self._error_result(
                endpoint_label=endpoint_label,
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
                endpoint_label=endpoint_label,
                agreement_id=agreement_id,
                source_mode="mock",
                start=start,
                error=f"Failed to load mock fixture '{fixture_path}': {exc}",
            )

        latency_ms = round((time.perf_counter() - start) * 1000.0, 2)
        return {
            "raw_payload": payload,
            "endpoint": endpoint_label,
            "agreement_id": agreement_id,
            "source_mode": "mock",
            "status": "ok",
            "latency_ms": latency_ms,
            "pagination": self._extract_pagination(payload),
            "error": None,
        }

    async def _fetch_live(
        self,
        dataset: dict[str, Any],
        endpoint_url: str,
        endpoint_label: str,
        agreement_id: str,
        query_params: dict[str, Any] | None,
        start: float,
    ) -> dict[str, Any]:
        """Perform an async HTTP GET to the configured live DS2 Data Plane endpoint."""
        if not endpoint_url or not endpoint_url.startswith(("http://", "https://")):
            return self._error_result(
                endpoint_label=endpoint_label,
                agreement_id=agreement_id,
                source_mode="live",
                start=start,
                error="Live endpoint URL is not configured for this dataset.",
            )

        headers: dict[str, str] = {"Accept": "application/json"}
        if agreement_id:
            headers["X-DS2-Agreement-Id"] = agreement_id

        auth_header = self._resolve_auth_header(dataset)
        if auth_header:
            headers["Authorization"] = auth_header

        params = self._build_request_params(dataset, query_params)
        timeout = float(getattr(settings, "REQUEST_TIMEOUT_SECONDS", 20.0) or 20.0)

        try:
            async with httpx.AsyncClient(timeout=timeout) as client:
                response = await client.get(endpoint_url, headers=headers, params=params or None)
                response.raise_for_status()
                payload = response.json()
        except (httpx.HTTPError, ValueError) as exc:
            return self._error_result(
                endpoint_label=endpoint_label,
                agreement_id=agreement_id,
                source_mode="live",
                start=start,
                error=str(exc),
            )

        latency_ms = round((time.perf_counter() - start) * 1000.0, 2)
        return {
            "raw_payload": payload,
            "endpoint": endpoint_label,
            "agreement_id": agreement_id,
            "source_mode": "live",
            "status": "ok",
            "latency_ms": latency_ms,
            "pagination": self._extract_pagination(payload),
            "error": None,
        }

    @staticmethod
    def _error_result(
        endpoint_label: str,
        agreement_id: str,
        source_mode: str,
        start: float,
        error: str,
    ) -> dict[str, Any]:
        """Build a standardized connector error response dictionary."""
        latency_ms = round((time.perf_counter() - start) * 1000.0, 2)
        return {
            "raw_payload": None,
            "endpoint": endpoint_label,
            "agreement_id": agreement_id,
            "source_mode": source_mode,
            "status": "error",
            "latency_ms": latency_ms,
            "pagination": None,
            "error": error,
        }
