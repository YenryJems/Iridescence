"""Dynamic DS2 Connector agent tools and Gemini function declarations."""

from __future__ import annotations

import asyncio
import inspect
import re
import time
from typing import Any

from backend.config.settings import get_dataset_by_id, load_datasets
from backend.connector.client import DS2ConnectorClient
from backend.connector.normalizer import (
    compare_normalized_datasets,
    extract_records,
    normalize_payload,
)
import pandas as pd


_SECRET_KEY_FRAGMENTS: tuple[str, ...] = (
    "token",
    "secret",
    "password",
    "passwd",
    "api_key",
    "apikey",
    "authorization",
    "cookie",
    "credential",
    "private_key",
)

_INTERNAL_DB_KEYS: set[str] = {
    "_id",
    "fieldid",
    "dbproject",
    "objectid",
    "datasetversion",
}

_PII_KEY_FRAGMENTS: tuple[str, ...] = (
    "email",
    "phone",
    "mobile",
    "telephone",
    "ssn",
    "national_id",
    "tax_id",
    "iban",
    "home_address",
    "street_address",
    "owner_name",
    "farmer_name",
    "full_name",
)

_JWT_RE = re.compile(r"eyJ[A-Za-z0-9_\-]+\.[A-Za-z0-9_\-]+\.[A-Za-z0-9_\-]+")
_API_KEY_RE = re.compile(r"(?:AQ\.|AIza)[A-Za-z0-9_\-\.]{10,}")

# Short-TTL in-memory cache for DS2 fetches (speeds up follow-up queries & demo flow)
_FETCH_CACHE_TTL_SECONDS = 60.0
_FETCH_CACHE: dict[str, tuple[float, dict[str, Any], dict[str, Any] | None]] = {}


def _build_raw_vs_clean_preview(raw_rows: Any, clean_rows: list[dict[str, Any]]) -> dict[str, Any] | None:
    """Build a safe before/after preview showing messy raw keys vs clean human-readable fields."""
    if not isinstance(raw_rows, list) or not raw_rows or not clean_rows:
        return None
    raw_first = raw_rows[0] if isinstance(raw_rows[0], dict) else None
    clean_first = clean_rows[0] if isinstance(clean_rows[0], dict) else None
    if not raw_first or not clean_first:
        return None

    # Scrub only actual secrets/PII from the raw example while keeping messy keys (e.g., fieldId, areaStremma)
    safe_raw: dict[str, Any] = {}
    for k, v in list(raw_first.items())[:8]:
        k_str = str(k)
        k_low = k_str.lower()
        if any(frag in k_low for frag in _SECRET_KEY_FRAGMENTS):
            continue
        if any(frag in k_low for frag in _PII_KEY_FRAGMENTS):
            safe_raw[k_str] = "[REDACTED]"
            continue
        if isinstance(v, str):
            v = _JWT_RE.sub("[REDACTED_TOKEN]", v)
            v = _API_KEY_RE.sub("[REDACTED_KEY]", v)
        safe_raw[k_str] = v

    _CLEAN_LABELS: dict[str, str] = {
        "datetime": "Recorded",
        "date_time": "Recorded",
        "timestamp": "Recorded",
        "field_id": "Station / Field",
        "fielduuid": "Field",
        "prefecture": "Region",
        "pm10": "Coarse Dust (PM10)",
        "pm25": "Fine Dust (PM2.5)",
        "o3": "Ozone (O₃)",
        "no2": "Air Gas (NO₂)",
        "areastremma": "Field Size",
        "yieldkgperstremma": "Yield Rate",
        "yieldkg": "Total Harvest",
        "normalizedcrop": "Crop",
        "watermark": "Soil Moisture",
        "rainmm": "Rainfall",
        "airtemp": "Air Temp",
        "airhumid": "Humidity",
    }

    human_clean: dict[str, Any] = {}
    for k, v in list(clean_first.items())[:10]:
        if v is None or v == "":
            continue
        leaf = str(k).split(".")[-1]
        norm_key = leaf.lower().replace("-", "_")
        pretty_key = _CLEAN_LABELS.get(
            norm_key,
            re.sub(r"([a-z])([A-Z])", r"\1 \2", leaf.replace("_", " ").replace("-", " ")).strip().title(),
        )
        if norm_key in {"datetime", "date_time", "timestamp"} and isinstance(v, str) and len(v) >= 10:
            v = v[:10]
        elif norm_key in {"field_id", "prefecture", "normalizedcrop"} and isinstance(v, str):
            v = v.replace("_", " ").title()
        elif norm_key in {"pm10", "pm25", "o3", "no2"} and isinstance(v, (int, float)):
            v = f"{round(v, 1)} µg/m³"
        elif norm_key == "areastremma" and isinstance(v, (int, float)):
            v = f"{round(v / 10.0, 2)} ha"
        elif norm_key == "yieldkgperstremma" and isinstance(v, (int, float)):
            v = f"{round(v / 100.0, 1)} tons/ha"
        elif isinstance(v, float):
            v = round(v, 2)
        human_clean[pretty_key] = v
        if len(human_clean) >= 6:
            break

    return {"raw_sample": safe_raw, "clean_sample": human_clean}


def _sanitize_error(message: str | None) -> str:
    """Scrub any accidental JWTs or API keys from connector error messages."""
    if not message:
        return "Connector request failed."
    cleaned = _JWT_RE.sub("[REDACTED_TOKEN]", str(message))
    cleaned = _API_KEY_RE.sub("[REDACTED_KEY]", cleaned)
    return cleaned


def _sanitize_row(row: Any) -> Any:
    """Strip secrets/internal DB noise and mask PII keys in record previews."""
    if not isinstance(row, dict):
        return row
    sanitized: dict[str, Any] = {}
    for raw_k, val in row.items():
        k = str(raw_k)
        leaf = k.rsplit(".", 1)[-1].lower()
        k_low = k.lower()
        if any(frag in k_low for frag in _SECRET_KEY_FRAGMENTS):
            continue
        if leaf in _INTERNAL_DB_KEYS:
            continue
        if any(frag in k_low for frag in _PII_KEY_FRAGMENTS):
            sanitized[k] = "[REDACTED]"
            continue
        if isinstance(val, str):
            val = _JWT_RE.sub("[REDACTED_TOKEN]", val)
            val = _API_KEY_RE.sub("[REDACTED_KEY]", val)
        sanitized[k] = val
    return sanitized


def _sanitize_rows(rows: Any) -> list[dict[str, Any]]:
    """Sanitize a list of record dictionaries."""
    if not isinstance(rows, list):
        return []
    return [_sanitize_row(r) for r in rows if isinstance(r, dict)]


def _format_dataset_catalog_hint(datasets: list[dict[str, Any]]) -> str:
    """Format active dataset IDs and metadata into a concise parameter description."""
    if not datasets:
        return "No datasets are currently registered."
    parts = [
        f"{ds.get('id')} ({ds.get('domain', 'general')}, {ds.get('region', 'unknown')})"
        for ds in datasets
        if ds.get("id")
    ]
    return "; ".join(parts)


def _build_query_params(
    page: int | None = None,
    page_size: int | None = None,
    from_time: str | None = None,
    to_time: str | None = None,
) -> dict[str, Any]:
    """Build safe, bounded DS2 pagination and time-range query parameters."""
    params: dict[str, Any] = {}
    if page is not None:
        try:
            parsed_page = int(page)
            if parsed_page >= 1:
                params["page"] = parsed_page
        except (TypeError, ValueError):
            pass
    if page_size is not None:
        try:
            parsed_size = int(page_size)
            if parsed_size >= 1:
                params["pageSize"] = min(parsed_size, 500)
        except (TypeError, ValueError):
            pass
    if isinstance(from_time, str) and from_time.strip():
        params["fromTime"] = from_time.strip()
    if isinstance(to_time, str) and to_time.strip():
        params["toTime"] = to_time.strip()
    return params


def _extract_pagination(
    raw_payload: Any,
    fetch_result: dict[str, Any],
) -> dict[str, Any] | None:
    """Extract pagination totals (page, pageSize, total) from DS2 payloads when present."""
    if isinstance(fetch_result.get("pagination"), dict):
        return fetch_result["pagination"]

    candidates: list[dict[str, Any]] = []
    if isinstance(raw_payload, dict):
        candidates.append(raw_payload)
        nested = raw_payload.get("response_data")
        if isinstance(nested, dict):
            candidates.append(nested)

    for obj in candidates:
        page = obj.get("page")
        page_size = obj.get("pageSize", obj.get("page_size"))
        total = obj.get("total", obj.get("totalCount", obj.get("total_count")))
        if any(val is not None for val in (page, page_size, total)):
            info: dict[str, Any] = {}
            if page is not None:
                info["page"] = page
            if page_size is not None:
                info["pageSize"] = page_size
            if total is not None:
                info["total"] = total
            return info

    return None


_CORE_ID_COLUMNS: set[str] = {
    "timestamp",
    "date",
    "time",
    "year",
    "fielduuid",
    "field_uuid",
    "prefecture",
    "region",
    "station",
    "station_name",
    "normalizedcrop",
    "crop",
    "varieties",
    "lat",
    "lon",
    "latitude",
    "longitude",
}


def _project_payload_columns(raw_payload: Any, columns: list[str] | None) -> Any:
    """Keep only core ID/time columns plus columns requested for the current query."""
    if not columns:
        return raw_payload
    wanted = [str(c).strip().lower() for c in columns if str(c).strip()]
    if not wanted:
        return raw_payload

    records = extract_records(raw_payload)
    if not records:
        return raw_payload

    projected: list[dict[str, Any]] = []
    for rec in records:
        if not isinstance(rec, dict):
            continue
        slim: dict[str, Any] = {}
        for k, v in rec.items():
            k_low = str(k).lower()
            if k_low in _CORE_ID_COLUMNS or any(w in k_low for w in wanted):
                slim[k] = v
            elif isinstance(v, dict):
                # Project nested dicts (e.g., measurements: {WATERMARK, RAINMM, ...})
                nested_slim = {
                    nk: nv
                    for nk, nv in v.items()
                    if str(nk).lower() in _CORE_ID_COLUMNS
                    or any(w in str(nk).lower() or w in f"{k_low}.{str(nk).lower()}" for w in wanted)
                }
                if nested_slim:
                    slim[k] = nested_slim
        if slim:
            projected.append(slim)

    return projected if projected else raw_payload


async def _fetch_and_normalize_one(
    client: DS2ConnectorClient,
    dataset: dict[str, Any],
    query_params: dict[str, Any] | None = None,
    columns: list[str] | None = None,
) -> tuple[dict[str, Any], dict[str, Any] | None]:
    """Fetch a single dataset via DS2ConnectorClient (with 60s TTL cache) and normalize its payload."""
    params = query_params or {}
    norm_cols = tuple(sorted({str(c).strip().lower() for c in (columns or []) if str(c).strip()}))
    cache_key = f"{dataset.get('id')}|{sorted(params.items())}|{norm_cols}"
    now = time.monotonic()
    cached = _FETCH_CACHE.get(cache_key)
    if cached is not None and (now - cached[0]) < _FETCH_CACHE_TTL_SECONDS:
        return cached[1], cached[2]

    # Reuse raw fetch from unprojected cache if available to avoid extra HTTP calls
    raw_cache_key = f"{dataset.get('id')}|{sorted(params.items())}|()"
    raw_cached = _FETCH_CACHE.get(raw_cache_key)
    if raw_cached is not None and (now - raw_cached[0]) < _FETCH_CACHE_TTL_SECONDS:
        fetch_result = raw_cached[1]
    else:
        call_kwargs: dict[str, Any] = {}
        if params:
            try:
                sig = inspect.signature(client.fetch_dataset)
                accepts_var_kw = any(
                    p.kind == inspect.Parameter.VAR_KEYWORD
                    for p in sig.parameters.values()
                )
                if "query_params" in sig.parameters or accepts_var_kw:
                    call_kwargs["query_params"] = params
                elif "params" in sig.parameters:
                    call_kwargs["params"] = params
                else:
                    if "page" in params and "page" in sig.parameters:
                        call_kwargs["page"] = params["page"]
                    if "pageSize" in params:
                        if "page_size" in sig.parameters:
                            call_kwargs["page_size"] = params["pageSize"]
                        elif "pageSize" in sig.parameters:
                            call_kwargs["pageSize"] = params["pageSize"]
                    if "fromTime" in params:
                        if "from_time" in sig.parameters:
                            call_kwargs["from_time"] = params["fromTime"]
                        elif "fromTime" in sig.parameters:
                            call_kwargs["fromTime"] = params["fromTime"]
                    if "toTime" in params:
                        if "to_time" in sig.parameters:
                            call_kwargs["to_time"] = params["toTime"]
                        elif "toTime" in sig.parameters:
                            call_kwargs["toTime"] = params["toTime"]
            except (TypeError, ValueError):
                pass

        fetch_result = await client.fetch_dataset(dataset, **call_kwargs)
        if fetch_result.get("status") != "ok" or fetch_result.get("raw_payload") is None:
            return fetch_result, None

    is_historical = str(dataset.get("dataset_type", "live")).strip().lower() == "historical"
    payload_for_norm = _project_payload_columns(fetch_result["raw_payload"], columns)
    normalized = normalize_payload(
        payload_for_norm,
        check_staleness=not is_historical,
    )
    _FETCH_CACHE[cache_key] = (now, fetch_result, normalized)
    return fetch_result, normalized


async def list_available_datasets(
    tool_trace: list[dict[str, Any]],
) -> dict[str, Any]:
    """Return all active datasets from the dynamic registry and record a tool trace."""
    started = time.perf_counter()
    datasets = load_datasets()
    latency_ms = round((time.perf_counter() - started) * 1000, 2)

    summaries = [
        {
            "id": ds.get("id"),
            "name": ds.get("name", ds.get("id")),
            "region": ds.get("region", ""),
            "domain": ds.get("domain", ""),
            "description": ds.get("description", ""),
            "agreement_id": ds.get("agreement_id", ""),
            "endpoint_path": ds.get("endpoint_path", ""),
            "is_placeholder": bool(ds.get("is_placeholder", False)),
        }
        for ds in datasets
    ]

    tool_trace.append(
        {
            "tool": "list_available_datasets",
            "dataset_id": None,
            "dataset_name": "Dataset Registry",
            "endpoint": "/api/datasets",
            "status": "ok",
            "latency_ms": latency_ms,
            "source_mode": "registry",
            "quality": None,
            "summary": {
                "count": len(summaries),
                "datasets": summaries,
            },
        }
    )

    return {
        "status": "ok",
        "count": len(summaries),
        "datasets": summaries,
    }


async def fetch_dataset(
    dataset_id: str,
    tool_trace: list[dict[str, Any]],
    page: int | None = None,
    page_size: int | None = None,
    from_time: str | None = None,
    to_time: str | None = None,
    columns: list[str] | None = None,
) -> dict[str, Any]:
    """Fetch and normalize a registered dataset, appending a structured tool trace."""
    query_params = _build_query_params(
        page=page,
        page_size=page_size,
        from_time=from_time,
        to_time=to_time,
    )
    dataset = get_dataset_by_id(dataset_id)
    if dataset is None:
        available_ids = [ds.get("id") for ds in load_datasets()]
        error_msg = f"Dataset '{dataset_id}' was not found in the active registry."
        tool_trace.append(
            {
                "tool": "fetch_dataset",
                "dataset_id": dataset_id,
                "dataset_name": dataset_id,
                "endpoint": "",
                "status": "error",
                "latency_ms": 0.0,
                "source_mode": "registry",
                "quality": None,
                "pagination": None,
                "query_params": query_params or None,
                "summary": {
                    "error": error_msg,
                    "available_ids": available_ids,
                },
            }
        )
        return {
            "status": "error",
            "error": error_msg,
            "available_ids": available_ids,
        }

    client = DS2ConnectorClient()
    fetch_result, normalized = await _fetch_and_normalize_one(
        client, dataset, query_params=query_params, columns=columns
    )

    endpoint = (
        fetch_result.get("endpoint")
        or dataset.get("endpoint_url")
        or dataset.get("endpoint_path", "")
    )
    agreement_id = fetch_result.get("agreement_id") or dataset.get("agreement_id", "")
    latency_ms = float(fetch_result.get("latency_ms") or 0.0)
    source_mode = fetch_result.get("source_mode") or "unknown"
    pagination = _extract_pagination(fetch_result.get("raw_payload"), fetch_result)

    if normalized is None:
        error_msg = _sanitize_error(
            fetch_result.get("error") or "Connector returned no payload."
        )
        tool_trace.append(
            {
                "tool": "fetch_dataset",
                "dataset_id": dataset["id"],
                "dataset_name": dataset.get("name", dataset["id"]),
                "endpoint": endpoint,
                "agreement_id": agreement_id,
                "status": "error",
                "latency_ms": latency_ms,
                "source_mode": source_mode,
                "quality": None,
                "pagination": pagination,
                "query_params": query_params or None,
                "summary": {"error": error_msg},
            }
        )
        return {
            "status": "error",
            "dataset_id": dataset["id"],
            "dataset_name": dataset.get("name", dataset["id"]),
            "error": error_msg,
        }

    clean_samples = _sanitize_rows(normalized.get("sample_rows", []))
    raw_vs_clean = _build_raw_vs_clean_preview(normalized.get("sample_rows", []), clean_samples)
    summary: dict[str, Any] = {
        "record_count": normalized.get("record_count", 0),
        "columns": normalized.get("columns", []),
        "numeric_stats": normalized.get("numeric_stats", {}),
        "imputation": normalized.get("imputation"),
        "sample_rows": clean_samples,
    }
    if raw_vs_clean is not None:
        summary["raw_vs_clean"] = raw_vs_clean
    if pagination is not None:
        summary["pagination"] = pagination

    tool_trace.append(
        {
            "tool": "fetch_dataset",
            "dataset_id": dataset["id"],
            "dataset_name": dataset.get("name", dataset["id"]),
            "endpoint": endpoint,
            "agreement_id": agreement_id,
            "status": "ok",
            "latency_ms": latency_ms,
            "source_mode": source_mode,
            "quality": normalized.get("quality"),
            "pagination": pagination,
            "query_params": query_params or None,
            "summary": summary,
        }
    )

    result_payload: dict[str, Any] = {
        "status": "ok",
        "dataset_id": dataset["id"],
        "dataset_name": dataset.get("name", dataset["id"]),
        "region": dataset.get("region", ""),
        "domain": dataset.get("domain", ""),
        "description": dataset.get("description", ""),
        "endpoint": endpoint,
        "agreement_id": agreement_id,
        "source_mode": source_mode,
        "latency_ms": latency_ms,
        "quality": normalized.get("quality"),
        "pagination": pagination,
        **summary,
    }
    if dataset.get("region_centroid"):
        result_payload["region_centroid"] = dataset["region_centroid"]
    if normalized.get("geo_points") is not None:
        result_payload["geo_points"] = normalized["geo_points"]
    return result_payload


async def check_data_quality(
    dataset_id: str,
    tool_trace: list[dict[str, Any]],
    page: int | None = None,
    page_size: int | None = None,
    from_time: str | None = None,
    to_time: str | None = None,
    columns: list[str] | None = None,
) -> dict[str, Any]:
    """Fetch, normalize, and inspect data quality metrics for a registered dataset."""
    query_params = _build_query_params(
        page=page,
        page_size=page_size,
        from_time=from_time,
        to_time=to_time,
    )
    dataset = get_dataset_by_id(dataset_id)
    if dataset is None:
        available_ids = [ds.get("id") for ds in load_datasets()]
        error_msg = f"Dataset '{dataset_id}' was not found in the active registry."
        tool_trace.append(
            {
                "tool": "check_data_quality",
                "dataset_id": dataset_id,
                "dataset_name": dataset_id,
                "endpoint": "",
                "status": "error",
                "latency_ms": 0.0,
                "source_mode": "registry",
                "quality": None,
                "pagination": None,
                "query_params": query_params or None,
                "summary": {
                    "error": error_msg,
                    "available_ids": available_ids,
                },
            }
        )
        return {
            "status": "error",
            "error": error_msg,
            "available_ids": available_ids,
        }

    client = DS2ConnectorClient()
    fetch_result, normalized = await _fetch_and_normalize_one(
        client, dataset, query_params=query_params, columns=columns
    )

    endpoint = (
        fetch_result.get("endpoint")
        or dataset.get("endpoint_url")
        or dataset.get("endpoint_path", "")
    )
    agreement_id = fetch_result.get("agreement_id") or dataset.get("agreement_id", "")
    latency_ms = float(fetch_result.get("latency_ms") or 0.0)
    source_mode = fetch_result.get("source_mode") or "unknown"
    pagination = _extract_pagination(fetch_result.get("raw_payload"), fetch_result)

    if normalized is None:
        error_msg = _sanitize_error(
            fetch_result.get("error") or "Connector returned no payload."
        )
        tool_trace.append(
            {
                "tool": "check_data_quality",
                "dataset_id": dataset["id"],
                "dataset_name": dataset.get("name", dataset["id"]),
                "endpoint": endpoint,
                "agreement_id": agreement_id,
                "status": "error",
                "latency_ms": latency_ms,
                "source_mode": source_mode,
                "quality": None,
                "pagination": pagination,
                "query_params": query_params or None,
                "summary": {"error": error_msg},
            }
        )
        return {
            "status": "error",
            "dataset_id": dataset["id"],
            "dataset_name": dataset.get("name", dataset["id"]),
            "error": error_msg,
        }

    quality = normalized.get("quality") or {}
    record_count = normalized.get("record_count", 0)
    clean_samples = _sanitize_rows(normalized.get("sample_rows", []))
    raw_vs_clean = _build_raw_vs_clean_preview(normalized.get("sample_rows", []), clean_samples)
    summary: dict[str, Any] = {
        "record_count": record_count,
        "columns": normalized.get("columns", []),
        "numeric_stats": normalized.get("numeric_stats", {}),
        "sample_rows": clean_samples,
        "quality": quality,
    }
    if raw_vs_clean is not None:
        summary["raw_vs_clean"] = raw_vs_clean
    if pagination is not None:
        summary["pagination"] = pagination

    tool_trace.append(
        {
            "tool": "check_data_quality",
            "dataset_id": dataset["id"],
            "dataset_name": dataset.get("name", dataset["id"]),
            "endpoint": endpoint,
            "agreement_id": agreement_id,
            "status": "ok",
            "latency_ms": latency_ms,
            "source_mode": source_mode,
            "quality": quality,
            "pagination": pagination,
            "query_params": query_params or None,
            "summary": summary,
        }
    )

    result_payload: dict[str, Any] = {
        "status": "ok",
        "dataset_id": dataset["id"],
        "dataset_name": dataset.get("name", dataset["id"]),
        "region": dataset.get("region", ""),
        "domain": dataset.get("domain", ""),
        "endpoint": endpoint,
        "agreement_id": agreement_id,
        "source_mode": source_mode,
        "latency_ms": latency_ms,
        "record_count": record_count,
        "quality": quality,
        "pagination": pagination,
        "columns": normalized.get("columns", []),
        "numeric_stats": normalized.get("numeric_stats", {}),
        "sample_rows": normalized.get("sample_rows", []),
    }
    if dataset.get("region_centroid"):
        result_payload["region_centroid"] = dataset["region_centroid"]
    if normalized.get("geo_points") is not None:
        result_payload["geo_points"] = normalized["geo_points"]
    return result_payload


async def compare_datasets(
    dataset_ids: list[str],
    tool_trace: list[dict[str, Any]],
    page: int | None = None,
    page_size: int | None = None,
    from_time: str | None = None,
    to_time: str | None = None,
) -> dict[str, Any]:
    """Fetch, normalize, and compare two or more registered datasets concurrently."""
    query_params = _build_query_params(
        page=page,
        page_size=page_size,
        from_time=from_time,
        to_time=to_time,
    )
    unique_ids: list[str] = []
    for raw_id in dataset_ids or []:
        cleaned = str(raw_id).strip()
        if cleaned and cleaned not in unique_ids:
            unique_ids.append(cleaned)

    resolved: list[dict[str, Any]] = []
    missing_ids: list[str] = []
    for ds_id in unique_ids:
        ds = get_dataset_by_id(ds_id)
        if ds is None:
            missing_ids.append(ds_id)
        elif all(existing["id"] != ds["id"] for existing in resolved):
            resolved.append(ds)

    if len(resolved) < 2:
        available_ids = [ds.get("id") for ds in load_datasets()]
        error_msg = (
            "At least 2 valid registered dataset IDs are required for comparison."
        )
        tool_trace.append(
            {
                "tool": "compare_datasets",
                "dataset_id": ", ".join(unique_ids) if unique_ids else None,
                "dataset_name": "Cross-Pilot Comparison",
                "endpoint": "",
                "status": "error",
                "latency_ms": 0.0,
                "source_mode": "registry",
                "quality": None,
                "pagination": None,
                "query_params": query_params or None,
                "summary": {
                    "error": error_msg,
                    "invalid_ids": missing_ids,
                    "available_ids": available_ids,
                },
            }
        )
        return {
            "status": "error",
            "error": error_msg,
            "invalid_ids": missing_ids,
            "available_ids": available_ids,
        }

    client = DS2ConnectorClient()
    results = await asyncio.gather(
        *(
            _fetch_and_normalize_one(client, ds, query_params=query_params)
            for ds in resolved
        )
    )

    entries: list[dict[str, Any]] = []
    per_dataset_stats: list[dict[str, Any]] = []
    endpoints: list[str] = []
    source_modes: set[str] = set()
    pagination_by_dataset: dict[str, dict[str, Any]] = {}
    total_latency_ms = 0.0
    failed: list[dict[str, Any]] = []

    for ds, (fetch_result, normalized) in zip(resolved, results):
        latency_ms = float(fetch_result.get("latency_ms") or 0.0)
        total_latency_ms += latency_ms
        endpoint = (
            fetch_result.get("endpoint")
            or ds.get("endpoint_url")
            or ds.get("endpoint_path", "")
        )
        source_mode = fetch_result.get("source_mode") or "unknown"
        pagination = _extract_pagination(fetch_result.get("raw_payload"), fetch_result)

        if normalized is None:
            failed.append(
                {
                    "dataset_id": ds["id"],
                    "error": fetch_result.get("error") or "Fetch failed.",
                }
            )
            continue

        if pagination is not None:
            pagination_by_dataset[ds["id"]] = pagination

        endpoints.append(endpoint)
        source_modes.add(source_mode)
        entries.append(
            {
                "dataset_id": ds["id"],
                "dataset_name": ds.get("name", ds["id"]),
                "domain": ds.get("domain", ""),
                "region": ds.get("region", ""),
                "normalized": normalized,
            }
        )
        ds_stat: dict[str, Any] = {
            "dataset_id": ds["id"],
            "dataset_name": ds.get("name", ds["id"]),
            "domain": ds.get("domain", ""),
            "region": ds.get("region", ""),
            "endpoint": endpoint,
            "agreement_id": fetch_result.get("agreement_id")
            or ds.get("agreement_id", ""),
            "source_mode": source_mode,
            "latency_ms": latency_ms,
            "record_count": normalized.get("record_count", 0),
            "columns": normalized.get("columns", []),
            "numeric_stats": normalized.get("numeric_stats", {}),
            "quality": normalized.get("quality", {}),
            "sample_rows": normalized.get("sample_rows", []),
            "pagination": pagination,
        }
        if ds.get("region_centroid"):
            ds_stat["region_centroid"] = ds["region_centroid"]
        if normalized.get("geo_points") is not None:
            ds_stat["geo_points"] = normalized["geo_points"]
        per_dataset_stats.append(ds_stat)

    if len(entries) < 2:
        error_msg = "Fewer than 2 datasets could be fetched for comparison."
        tool_trace.append(
            {
                "tool": "compare_datasets",
                "dataset_id": ", ".join(ds["id"] for ds in resolved),
                "dataset_name": "Cross-Pilot Comparison",
                "endpoint": ", ".join(endpoints),
                "status": "error",
                "latency_ms": round(total_latency_ms, 2),
                "source_mode": ", ".join(sorted(source_modes)) or "unknown",
                "quality": None,
                "pagination": pagination_by_dataset or None,
                "query_params": query_params or None,
                "summary": {"error": error_msg, "failed": failed},
            }
        )
        return {
            "status": "error",
            "error": error_msg,
            "failed": failed,
        }

    comparison = compare_normalized_datasets(entries)

    qualities = [item["quality"] for item in per_dataset_stats if item.get("quality")]
    total_records = sum(item.get("record_count", 0) for item in per_dataset_stats)
    total_missing = sum(int(q.get("missing_count", 0)) for q in qualities)
    total_stale = sum(int(q.get("stale_count", 0)) for q in qualities)
    total_outliers = sum(int(q.get("outlier_count", 0)) for q in qualities)
    avg_score = (
        round(sum(float(q.get("score", 0)) for q in qualities) / len(qualities), 1)
        if qualities
        else 0.0
    )
    combined_flags = [
        f"[{item['dataset_id']}] {flag}"
        for item in per_dataset_stats
        for flag in (item.get("quality") or {}).get("flags", [])
    ]
    if any((q.get("status") == "critical") for q in qualities):
        agg_status = "critical"
    elif any((q.get("status") == "warning") for q in qualities):
        agg_status = "warning"
    else:
        agg_status = "good"

    aggregated_quality = {
        "score": avg_score,
        "status": agg_status,
        "record_count": total_records,
        "missing_count": total_missing,
        "stale_count": total_stale,
        "outlier_count": total_outliers,
        "flags": combined_flags,
    }

    summary = {
        "comparison": comparison,
        "datasets": per_dataset_stats,
        "invalid_ids": missing_ids,
        "failed": failed,
    }

    tool_trace.append(
        {
            "tool": "compare_datasets",
            "dataset_id": ", ".join(item["dataset_id"] for item in per_dataset_stats),
            "dataset_name": "Cross-Pilot Comparison",
            "endpoint": ", ".join(endpoints),
            "status": "ok",
            "latency_ms": round(total_latency_ms, 2),
            "source_mode": ", ".join(sorted(source_modes)) or "mock",
            "quality": aggregated_quality,
            "pagination": pagination_by_dataset or None,
            "query_params": query_params or None,
            "summary": summary,
        }
    )

    return {
        "status": "ok",
        "compared_ids": [item["dataset_id"] for item in per_dataset_stats],
        "quality": aggregated_quality,
        "pagination": pagination_by_dataset or None,
        **summary,
    }


async def analyze_dataset(
    dataset_id: str,
    tool_trace: list[dict[str, Any]],
    group_by: str | None = None,
    sort_by: str | None = None,
    sort_order: str = "desc",
    filter_column: str | None = None,
    filter_value: str | None = None,
    top_n: int = 5,
    page: int | None = None,
    page_size: int | None = None,
    from_time: str | None = None,
    to_time: str | None = None,
    columns: list[str] | None = None,
) -> dict[str, Any]:
    """Run schema-agnostic profiling: distinct counts, optional filter, group-by, and top-N ranking."""
    query_params = _build_query_params(
        page=page,
        page_size=page_size,
        from_time=from_time,
        to_time=to_time,
    )
    dataset = get_dataset_by_id(dataset_id)
    if dataset is None:
        available_ids = [ds.get("id") for ds in load_datasets()]
        error_msg = f"Dataset '{dataset_id}' was not found in the active registry."
        tool_trace.append(
            {
                "tool": "analyze_dataset",
                "dataset_id": dataset_id,
                "dataset_name": dataset_id,
                "endpoint": "",
                "status": "error",
                "latency_ms": 0.0,
                "source_mode": "registry",
                "quality": None,
                "pagination": None,
                "query_params": query_params or None,
                "summary": {"error": error_msg, "available_ids": available_ids},
            }
        )
        return {"status": "error", "error": error_msg, "available_ids": available_ids}

    client = DS2ConnectorClient()
    fetch_result, normalized = await _fetch_and_normalize_one(
        client, dataset, query_params=query_params, columns=columns
    )
    endpoint = (
        fetch_result.get("endpoint")
        or dataset.get("endpoint_url")
        or dataset.get("endpoint_path", "")
    )
    agreement_id = fetch_result.get("agreement_id") or dataset.get("agreement_id", "")
    latency_ms = float(fetch_result.get("latency_ms") or 0.0)
    source_mode = fetch_result.get("source_mode") or "unknown"
    pagination = _extract_pagination(fetch_result.get("raw_payload"), fetch_result)

    if normalized is None:
        error_msg = _sanitize_error(
            fetch_result.get("error") or "Connector returned no payload."
        )
        tool_trace.append(
            {
                "tool": "analyze_dataset",
                "dataset_id": dataset["id"],
                "dataset_name": dataset.get("name", dataset["id"]),
                "endpoint": endpoint,
                "agreement_id": agreement_id,
                "status": "error",
                "latency_ms": latency_ms,
                "source_mode": source_mode,
                "quality": None,
                "pagination": pagination,
                "query_params": query_params or None,
                "summary": {"error": error_msg},
            }
        )
        return {"status": "error", "dataset_id": dataset["id"], "error": error_msg}

    projected_raw = _project_payload_columns(fetch_result.get("raw_payload"), columns)
    records = extract_records(projected_raw)
    df = pd.json_normalize(records, sep=".") if records else pd.DataFrame()

    # Optional case-insensitive filter
    filter_applied: dict[str, Any] | None = None
    if not df.empty and filter_column and filter_value is not None:
        col_map = {str(c).lower(): str(c) for c in df.columns}
        matched_col = col_map.get(filter_column.strip().lower())
        if matched_col:
            needle = str(filter_value).strip().lower()
            mask = df[matched_col].astype(str).str.lower().str.contains(needle, regex=False, na=False)
            df = df[mask]
            filter_applied = {
                "column": matched_col,
                "value": filter_value,
                "matched_rows": int(len(df)),
            }

    # Distinct counts & top values for non-numeric / low-cardinality columns
    distinct_summary: dict[str, Any] = {}
    if not df.empty:
        for col in df.columns:
            col_name = str(col)
            series = df[col].dropna()
            if series.empty:
                continue
            as_str = series.map(lambda v: str(v) if isinstance(v, (list, dict)) else v)
            try:
                nunique = int(as_str.nunique())
            except TypeError:
                nunique = int(series.astype(str).nunique())
                as_str = series.astype(str)
            if not pd.api.types.is_numeric_dtype(df[col]) or nunique <= 15:
                top_vals = {
                    str(k): int(v)
                    for k, v in as_str.value_counts().head(6).items()
                }
                distinct_summary[col_name] = {
                    "unique_count": nunique,
                    "top_values": top_vals,
                }

    # Optional group_by aggregation over numeric columns
    grouped_rows: list[dict[str, Any]] = []
    if not df.empty and group_by:
        col_map = {str(c).lower(): str(c) for c in df.columns}
        matched_group = col_map.get(group_by.strip().lower())
        if matched_group:
            num_cols = [
                str(c) for c in df.columns
                if pd.api.types.is_numeric_dtype(df[c]) and not pd.api.types.is_bool_dtype(df[c])
            ][:6]
            temp_df = df.copy()
            temp_df[matched_group] = temp_df[matched_group].astype(str)
            for grp_val, grp_df in list(temp_df.groupby(matched_group, dropna=False))[:15]:
                entry_row: dict[str, Any] = {
                    matched_group: str(grp_val),
                    "row_count": int(len(grp_df)),
                }
                for nc in num_cols:
                    vals = pd.to_numeric(grp_df[nc], errors="coerce").dropna()
                    if not vals.empty:
                        entry_row[f"{nc}_mean"] = round(float(vals.mean()), 3)
                        entry_row[f"{nc}_sum"] = round(float(vals.sum()), 3)
                grouped_rows.append(entry_row)
            grouped_rows.sort(key=lambda r: r.get("row_count", 0), reverse=True)

    # Optional sort_by ranking (Top-N / Bottom-N)
    ranked_rows: list[dict[str, Any]] = []
    clamped_n = max(1, min(int(top_n or 5), 10))
    if not df.empty and sort_by:
        col_map = {str(c).lower(): str(c) for c in df.columns}
        matched_sort = col_map.get(sort_by.strip().lower())
        if matched_sort:
            ascending = str(sort_order or "desc").strip().lower() == "asc"
            sorted_df = df.sort_values(by=matched_sort, ascending=ascending, na_position="last")
            for row in sorted_df.head(clamped_n).to_dict(orient="records"):
                ranked_rows.append(
                    {
                        str(k): (None if pd.isna(v) else v) if not isinstance(v, (list, dict)) else v
                        for k, v in row.items()
                    }
                )

    clean_samples = _sanitize_rows(normalized.get("sample_rows", []))
    raw_vs_clean = _build_raw_vs_clean_preview(normalized.get("sample_rows", []), clean_samples)
    summary: dict[str, Any] = {
        "record_count": int(len(df)),
        "total_fetched_rows": normalized.get("record_count", 0),
        "columns": normalized.get("columns", []),
        "numeric_stats": normalized.get("numeric_stats", {}),
        "distinct_summary": distinct_summary,
        "filter_applied": filter_applied,
        "grouped_rows": grouped_rows,
        "ranked_rows": _sanitize_rows(ranked_rows),
        "sample_rows": clean_samples,
    }
    if raw_vs_clean is not None:
        summary["raw_vs_clean"] = raw_vs_clean
    if pagination is not None:
        summary["pagination"] = pagination

    tool_trace.append(
        {
            "tool": "analyze_dataset",
            "dataset_id": dataset["id"],
            "dataset_name": dataset.get("name", dataset["id"]),
            "endpoint": endpoint,
            "agreement_id": agreement_id,
            "status": "ok",
            "latency_ms": latency_ms,
            "source_mode": source_mode,
            "quality": normalized.get("quality"),
            "pagination": pagination,
            "query_params": query_params or None,
            "summary": summary,
        }
    )

    return {
        "status": "ok",
        "dataset_id": dataset["id"],
        "dataset_name": dataset.get("name", dataset["id"]),
        "region": dataset.get("region", ""),
        "domain": dataset.get("domain", ""),
        "endpoint": endpoint,
        "source_mode": source_mode,
        "latency_ms": latency_ms,
        "quality": normalized.get("quality"),
        "pagination": pagination,
        **summary,
    }


async def execute_tool(
    name: str,
    arguments: dict[str, Any] | None,
    tool_trace: list[dict[str, Any]],
) -> dict[str, Any]:
    """Dispatch a Gemini or router tool call by name."""
    args = arguments or {}
    page = args.get("page")
    page_size = args.get("pageSize", args.get("page_size"))
    from_time = args.get("fromTime", args.get("from_time"))
    to_time = args.get("toTime", args.get("to_time"))
    raw_cols = args.get("columns")
    columns = [str(c) for c in raw_cols] if isinstance(raw_cols, list) else None

    if name == "list_available_datasets":
        return await list_available_datasets(tool_trace)
    if name == "fetch_dataset":
        return await fetch_dataset(
            str(args.get("dataset_id", "")),
            tool_trace,
            page=page,
            page_size=page_size,
            from_time=from_time,
            to_time=to_time,
            columns=columns,
        )
    if name == "check_data_quality":
        return await check_data_quality(
            str(args.get("dataset_id", "")),
            tool_trace,
            page=page,
            page_size=page_size,
            from_time=from_time,
            to_time=to_time,
            columns=columns,
        )
    if name == "analyze_dataset":
        return await analyze_dataset(
            str(args.get("dataset_id", "")),
            tool_trace,
            group_by=args.get("group_by"),
            sort_by=args.get("sort_by"),
            sort_order=str(args.get("sort_order", "desc")),
            filter_column=args.get("filter_column"),
            filter_value=args.get("filter_value"),
            top_n=int(args.get("top_n", 5) or 5),
            page=page,
            page_size=page_size,
            from_time=from_time,
            to_time=to_time,
            columns=columns,
        )
    if name == "compare_datasets":
        raw_ids = args.get("dataset_ids")
        dataset_ids = [str(item) for item in raw_ids] if isinstance(raw_ids, list) else []
        return await compare_datasets(
            dataset_ids,
            tool_trace,
            page=page,
            page_size=page_size,
            from_time=from_time,
            to_time=to_time,
        )

    return {
        "status": "error",
        "error": f"Unknown tool '{name}'.",
    }


def build_gemini_tools() -> list[Any]:
    """Build dynamic Gemini function declarations from the live datasets.json registry."""
    from google.genai import types

    datasets = load_datasets()
    dataset_ids = [str(ds["id"]) for ds in datasets if ds.get("id")]
    catalog_hint = _format_dataset_catalog_hint(datasets)

    dataset_id_schema = types.Schema(
        type=types.Type.STRING,
        description=f"Registered DS2 dataset ID. Active datasets: {catalog_hint}",
        enum=dataset_ids if dataset_ids else None,
    )

    compare_item_schema = types.Schema(
        type=types.Type.STRING,
        description=f"Registered DS2 dataset ID to compare. Active datasets: {catalog_hint}",
        enum=dataset_ids if dataset_ids else None,
    )

    page_schema = types.Schema(
        type=types.Type.INTEGER,
        description="Optional 1-based page number for paginated DS2 endpoints (default: 1).",
    )
    page_size_schema = types.Schema(
        type=types.Type.INTEGER,
        description="Optional bounded page size (100-200 recommended, max 500) so large DS2 offers are never pulled in full.",
    )
    from_time_schema = types.Schema(
        type=types.Type.STRING,
        description="Optional ISO-8601 start timestamp filter (e.g., '2026-01-01T00:00:00Z') for time-series DS2 offers.",
    )
    to_time_schema = types.Schema(
        type=types.Type.STRING,
        description="Optional ISO-8601 end timestamp filter (e.g., '2026-12-04T23:59:59Z') for time-series DS2 offers.",
    )
    columns_schema = types.Schema(
        type=types.Type.ARRAY,
        description=(
            "Optional list of ONLY the metric column names needed for the user's question "
            "(e.g., ['WATERMARK', 'RAINMM'] for watering/soil moisture, ['AIRTEMP'] for frost/heat, "
            "['WINDSPEEDKMH', 'RAINMM', 'AIRTEMP'] for spraying, ['LEAFWET', 'AIRHUMID', 'AIRTEMP'] for disease risk). "
            "Always pass this when answering focused questions so unrelated columns don't add noise or quality flags."
        ),
        items=types.Schema(type=types.Type.STRING),
    )

    declarations = [
        types.FunctionDeclaration(
            name="list_available_datasets",
            description=(
                "List all currently registered DS2 pilot datasets with their IDs, "
                "regions, domains, agreement IDs, and descriptions."
            ),
            parameters=types.Schema(
                type=types.Type.OBJECT,
                properties={},
            ),
        ),
        types.FunctionDeclaration(
            name="fetch_dataset",
            description=(
                "Fetch live or mock telemetry from a registered DS2 Local Catalog "
                "dataset, normalize its schema dynamically, and return summary "
                "statistics, pagination totals, quality metrics, and sample records. "
                "Use page/pageSize and fromTime/toTime on large time-series offers."
            ),
            parameters=types.Schema(
                type=types.Type.OBJECT,
                properties={
                    "dataset_id": dataset_id_schema,
                    "columns": columns_schema,
                    "page": page_schema,
                    "pageSize": page_size_schema,
                    "fromTime": from_time_schema,
                    "toTime": to_time_schema,
                },
                required=["dataset_id"],
            ),
        ),
        types.FunctionDeclaration(
            name="check_data_quality",
            description=(
                "Audit a registered DS2 dataset for data health: overall quality "
                "score, missing values, stale timestamps, statistical outliers, and "
                "pagination coverage before recommending field or operational actions."
            ),
            parameters=types.Schema(
                type=types.Type.OBJECT,
                properties={
                    "dataset_id": dataset_id_schema,
                    "columns": columns_schema,
                    "page": page_schema,
                    "pageSize": page_size_schema,
                    "fromTime": from_time_schema,
                    "toTime": to_time_schema,
                },
                required=["dataset_id"],
            ),
        ),
        types.FunctionDeclaration(
            name="analyze_dataset",
            description=(
                "All-in-one schema-agnostic profiler for a registered DS2 dataset: "
                "returns columns, numeric stats, data quality, sample rows, distinct counts "
                "(e.g., how many unique fields, crops, years, or stations), plus optional "
                "filtering, group-by sums/averages, and top/bottom rankings. Call this "
                "DIRECTLY (do not call fetch_dataset first) whenever a user asks 'how many', "
                "'how big', 'which is best/worst', 'breakdown by', or analytical questions."
            ),
            parameters=types.Schema(
                type=types.Type.OBJECT,
                properties={
                    "dataset_id": dataset_id_schema,
                    "columns": columns_schema,
                    "group_by": types.Schema(
                        type=types.Type.STRING,
                        description="Optional column name to group records by (e.g., crop, year, station, prefecture).",
                    ),
                    "sort_by": types.Schema(
                        type=types.Type.STRING,
                        description="Optional column name to rank top/bottom records by (e.g., areaStremma, yieldKg, pm25).",
                    ),
                    "sort_order": types.Schema(
                        type=types.Type.STRING,
                        description="Sort direction: 'desc' (highest/largest first) or 'asc' (lowest/smallest first).",
                        enum=["desc", "asc"],
                    ),
                    "filter_column": types.Schema(
                        type=types.Type.STRING,
                        description="Optional column name to filter records on before summarizing.",
                    ),
                    "filter_value": types.Schema(
                        type=types.Type.STRING,
                        description="Optional case-insensitive value substring to match in filter_column.",
                    ),
                    "top_n": types.Schema(
                        type=types.Type.INTEGER,
                        description="Number of ranked rows to return (1-10, default 5).",
                    ),
                    "page": page_schema,
                    "pageSize": page_size_schema,
                    "fromTime": from_time_schema,
                    "toTime": to_time_schema,
                },
                required=["dataset_id"],
            ),
        ),
        types.FunctionDeclaration(
            name="compare_datasets",
            description=(
                "Fetch and correlate two or more registered DS2 pilot datasets in "
                "parallel (for example, correlating crop yield, irrigation, soil/weather "
                "sensors, and air quality, or comparing pilots across regions) across "
                "record counts, shared numeric metrics, and data quality."
            ),
            parameters=types.Schema(
                type=types.Type.OBJECT,
                properties={
                    "dataset_ids": types.Schema(
                        type=types.Type.ARRAY,
                        description="List of at least two registered dataset IDs to compare or correlate.",
                        items=compare_item_schema,
                    ),
                    "page": page_schema,
                    "pageSize": page_size_schema,
                    "fromTime": from_time_schema,
                    "toTime": to_time_schema,
                },
                required=["dataset_ids"],
            ),
        ),
    ]

    return [types.Tool(function_declarations=declarations)]
