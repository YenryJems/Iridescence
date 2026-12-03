"""Dynamic DS2 Connector agent tools and Gemini function declarations."""

from __future__ import annotations

import asyncio
import time
from typing import Any

from backend.config.settings import get_dataset_by_id, load_datasets
from backend.connector.client import DS2ConnectorClient
from backend.connector.normalizer import compare_normalized_datasets, normalize_payload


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


async def _fetch_and_normalize_one(
    client: DS2ConnectorClient,
    dataset: dict[str, Any],
) -> tuple[dict[str, Any], dict[str, Any] | None]:
    """Fetch a single dataset via DS2ConnectorClient and normalize its payload."""
    fetch_result = await client.fetch_dataset(dataset)
    if fetch_result.get("status") != "ok" or fetch_result.get("raw_payload") is None:
        return fetch_result, None
    normalized = normalize_payload(fetch_result["raw_payload"])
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
) -> dict[str, Any]:
    """Fetch and normalize a registered dataset, appending a structured tool trace."""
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
    fetch_result, normalized = await _fetch_and_normalize_one(client, dataset)

    endpoint = fetch_result.get("endpoint") or dataset.get("endpoint_path", "")
    agreement_id = fetch_result.get("agreement_id") or dataset.get("agreement_id", "")
    latency_ms = float(fetch_result.get("latency_ms") or 0.0)
    source_mode = fetch_result.get("source_mode") or "unknown"

    if normalized is None:
        error_msg = fetch_result.get("error") or "Connector returned no payload."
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
                "summary": {"error": error_msg},
            }
        )
        return {
            "status": "error",
            "dataset_id": dataset["id"],
            "dataset_name": dataset.get("name", dataset["id"]),
            "error": error_msg,
        }

    summary = {
        "record_count": normalized.get("record_count", 0),
        "columns": normalized.get("columns", []),
        "numeric_stats": normalized.get("numeric_stats", {}),
        "sample_rows": normalized.get("sample_rows", []),
    }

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
            "summary": summary,
        }
    )

    return {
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
        **summary,
    }


async def check_data_quality(
    dataset_id: str,
    tool_trace: list[dict[str, Any]],
) -> dict[str, Any]:
    """Fetch, normalize, and inspect data quality metrics for a registered dataset."""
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
    fetch_result, normalized = await _fetch_and_normalize_one(client, dataset)

    endpoint = fetch_result.get("endpoint") or dataset.get("endpoint_path", "")
    agreement_id = fetch_result.get("agreement_id") or dataset.get("agreement_id", "")
    latency_ms = float(fetch_result.get("latency_ms") or 0.0)
    source_mode = fetch_result.get("source_mode") or "unknown"

    if normalized is None:
        error_msg = fetch_result.get("error") or "Connector returned no payload."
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
    summary = {
        "record_count": record_count,
        "columns": normalized.get("columns", []),
        "numeric_stats": normalized.get("numeric_stats", {}),
        "sample_rows": normalized.get("sample_rows", []),
        "quality": quality,
    }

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
        "agreement_id": agreement_id,
        "source_mode": source_mode,
        "latency_ms": latency_ms,
        "record_count": record_count,
        "quality": quality,
        "columns": normalized.get("columns", []),
        "numeric_stats": normalized.get("numeric_stats", {}),
    }


async def compare_datasets(
    dataset_ids: list[str],
    tool_trace: list[dict[str, Any]],
) -> dict[str, Any]:
    """Fetch, normalize, and compare two or more registered datasets concurrently."""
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
        *(_fetch_and_normalize_one(client, ds) for ds in resolved)
    )

    entries: list[dict[str, Any]] = []
    per_dataset_stats: list[dict[str, Any]] = []
    endpoints: list[str] = []
    source_modes: set[str] = set()
    total_latency_ms = 0.0
    failed: list[dict[str, Any]] = []

    for ds, (fetch_result, normalized) in zip(resolved, results):
        latency_ms = float(fetch_result.get("latency_ms") or 0.0)
        total_latency_ms += latency_ms
        endpoint = fetch_result.get("endpoint") or ds.get("endpoint_path", "")
        source_mode = fetch_result.get("source_mode") or "unknown"

        if normalized is None:
            failed.append(
                {
                    "dataset_id": ds["id"],
                    "error": fetch_result.get("error") or "Fetch failed.",
                }
            )
            continue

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
        per_dataset_stats.append(
            {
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
            }
        )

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
            "summary": summary,
        }
    )

    return {
        "status": "ok",
        "compared_ids": [item["dataset_id"] for item in per_dataset_stats],
        "quality": aggregated_quality,
        **summary,
    }


async def execute_tool(
    name: str,
    arguments: dict[str, Any] | None,
    tool_trace: list[dict[str, Any]],
) -> dict[str, Any]:
    """Dispatch a Gemini or router tool call by name."""
    args = arguments or {}
    if name == "list_available_datasets":
        return await list_available_datasets(tool_trace)
    if name == "fetch_dataset":
        return await fetch_dataset(str(args.get("dataset_id", "")), tool_trace)
    if name == "check_data_quality":
        return await check_data_quality(str(args.get("dataset_id", "")), tool_trace)
    if name == "compare_datasets":
        raw_ids = args.get("dataset_ids")
        dataset_ids = [str(item) for item in raw_ids] if isinstance(raw_ids, list) else []
        return await compare_datasets(dataset_ids, tool_trace)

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
                "Fetch live or mock telemetry from a registered DS2 Connector "
                "dataset, normalize its schema dynamically, and return summary "
                "statistics, quality metrics, and sample records."
            ),
            parameters=types.Schema(
                type=types.Type.OBJECT,
                properties={"dataset_id": dataset_id_schema},
                required=["dataset_id"],
            ),
        ),
        types.FunctionDeclaration(
            name="check_data_quality",
            description=(
                "Audit a registered DS2 dataset for data health: overall quality "
                "score, missing values, stale timestamps, and statistical outliers."
            ),
            parameters=types.Schema(
                type=types.Type.OBJECT,
                properties={"dataset_id": dataset_id_schema},
                required=["dataset_id"],
            ),
        ),
        types.FunctionDeclaration(
            name="compare_datasets",
            description=(
                "Fetch and compare two or more registered DS2 pilot datasets side "
                "by side across record counts, shared numeric metrics, and quality."
            ),
            parameters=types.Schema(
                type=types.Type.OBJECT,
                properties={
                    "dataset_ids": types.Schema(
                        type=types.Type.ARRAY,
                        description="List of at least two registered dataset IDs to compare.",
                        items=compare_item_schema,
                    )
                },
                required=["dataset_ids"],
            ),
        ),
    ]

    return [types.Tool(function_declarations=declarations)]
