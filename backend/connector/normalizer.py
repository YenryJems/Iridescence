"""Schema-agnostic payload extraction, flattening, statistics, and quality scoring."""

from __future__ import annotations

from collections import deque
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
import math
import re
from typing import Any

import numpy as np
import pandas as pd

_CONTAINER_KEYS: tuple[str, ...] = (
    "records",
    "items",
    "data",
    "results",
    "observations",
    "features",
    "measurements",
    "rows",
    "values",
)

_TIMESTAMP_NAME_HINTS: tuple[str, ...] = (
    "time",
    "date",
    "timestamp",
    "recorded_at",
    "updated_at",
    "created_at",
    "observed_at",
    "measured_at",
)

_DATE_LIKE_RE = re.compile(r"[-/:T]")


def _ensure_dict_list(items: list[Any]) -> list[dict[str, Any]]:
    """Convert a list of arbitrary items into a list of dictionaries."""
    return [item if isinstance(item, dict) else {"value": item} for item in items]


def _search_container_keys(
    obj: dict[str, Any],
    depth: int = 0,
    max_depth: int = 3,
) -> list[dict[str, Any]] | None:
    """Recursively search known container keys up to ``max_depth``."""
    if depth > max_depth:
        return None

    lowered_map = {str(k).lower(): v for k, v in obj.items()}
    for key in _CONTAINER_KEYS:
        if key not in lowered_map:
            continue
        candidate = lowered_map[key]
        if isinstance(candidate, list):
            return _ensure_dict_list(candidate)
        if isinstance(candidate, dict) and depth < max_depth:
            nested = _search_container_keys(candidate, depth + 1, max_depth)
            if nested is not None:
                return nested

    if depth < max_depth:
        for val in obj.values():
            if isinstance(val, dict):
                nested = _search_container_keys(val, depth + 1, max_depth)
                if nested is not None:
                    return nested

    return None


def _find_first_dict_list(
    payload: dict[str, Any],
    max_depth: int = 5,
) -> list[dict[str, Any]] | None:
    """Breadth-first fallback to locate the first non-empty list of dicts."""
    queue: deque[tuple[Any, int]] = deque([(payload, 0)])
    while queue:
        current, depth = queue.popleft()
        if isinstance(current, dict):
            for val in current.values():
                if (
                    isinstance(val, list)
                    and len(val) > 0
                    and all(isinstance(item, dict) for item in val)
                ):
                    return val
                if isinstance(val, (dict, list)) and depth < max_depth:
                    queue.append((val, depth + 1))
        elif isinstance(current, list) and depth < max_depth:
            for item in current:
                if isinstance(item, (dict, list)):
                    queue.append((item, depth + 1))
    return None


def extract_records(payload: Any) -> list[dict[str, Any]]:
    """Extract a list of record dictionaries from any JSON payload shape.

    Supports top-level lists, common container envelopes (e.g. ``records``,
    ``data.items``, ``results``) up to depth 3, arbitrary nested lists of
    objects, or a single flat/nested dictionary.
    """
    if payload is None:
        return []

    if isinstance(payload, list):
        return _ensure_dict_list(payload)

    if isinstance(payload, dict):
        from_container = _search_container_keys(payload, depth=0, max_depth=3)
        if from_container is not None:
            return from_container

        fallback = _find_first_dict_list(payload, max_depth=5)
        if fallback is not None:
            return fallback

        return [payload]

    return [{"value": payload}]


def _to_json_safe(value: Any) -> Any:
    """Convert numpy/pandas/datetime values into native JSON-serializable types."""
    if value is None:
        return None

    if isinstance(value, (bool, np.bool_)):
        return bool(value)

    if isinstance(value, dict):
        return {str(k): _to_json_safe(v) for k, v in value.items()}

    if isinstance(value, (list, tuple)):
        return [_to_json_safe(v) for v in value]

    if isinstance(value, np.ndarray):
        return [_to_json_safe(v) for v in value.tolist()]

    if isinstance(value, (pd.Timestamp, datetime, date)):
        try:
            if pd.isna(value):
                return None
        except (TypeError, ValueError):
            pass
        return value.isoformat()

    if isinstance(value, np.integer):
        return int(value)

    if isinstance(value, int):
        return value

    if isinstance(value, (float, np.floating, Decimal)):
        as_float = float(value)
        if math.isnan(as_float) or math.isinf(as_float):
            return None
        return as_float

    if isinstance(value, str):
        return value

    try:
        if pd.isna(value):
            return None
    except (TypeError, ValueError):
        pass

    return str(value)


def _round_stat(value: float | int | None, digits: int = 4) -> float | None:
    """Safely convert a scalar statistic to a rounded native float."""
    if value is None:
        return None
    as_float = float(value)
    if math.isnan(as_float) or math.isinf(as_float):
        return None
    return round(as_float, digits)


def _is_numeric_series(series: pd.Series) -> bool:
    """Return True if the series holds numeric values (excluding booleans)."""
    if pd.api.types.is_bool_dtype(series):
        return False
    if pd.api.types.is_numeric_dtype(series):
        return True

    non_null = series.dropna()
    if non_null.empty:
        return False

    return bool(
        non_null.map(
            lambda v: isinstance(v, (int, float, np.integer, np.floating, Decimal))
            and not isinstance(v, (bool, np.bool_))
        ).all()
    )


def _is_timestamp_name(col_name: str) -> bool:
    """Check whether a column name looks like a timestamp field."""
    lowered = col_name.lower()
    leaf = lowered.rsplit(".", 1)[-1]
    if leaf.endswith("_at"):
        return True
    return any(hint in lowered for hint in _TIMESTAMP_NAME_HINTS)


def _parse_timestamp_series(series: pd.Series, col_name: str) -> pd.Series | None:
    """Detect and parse a timestamp-like series into UTC datetimes."""
    if pd.api.types.is_datetime64_any_dtype(series):
        return pd.to_datetime(series, utc=True, errors="coerce")

    if pd.api.types.is_bool_dtype(series) or pd.api.types.is_numeric_dtype(series):
        return None

    non_null = series.dropna()
    if non_null.empty:
        return None

    # Only attempt parsing if non-null items are strings or date/datetime objects.
    valid_candidates = non_null.map(
        lambda v: isinstance(v, (datetime, date, pd.Timestamp))
        or (isinstance(v, str) and bool(_DATE_LIKE_RE.search(v.strip())))
    )
    if not valid_candidates.any():
        return None

    try:
        parsed = pd.to_datetime(series, utc=True, format="ISO8601", errors="coerce")
    except (TypeError, ValueError):
        parsed = pd.to_datetime(series, utc=True, format="mixed", errors="coerce")

    parsed_non_null = int(parsed.notna().sum())
    total_non_null = int(non_null.shape[0])
    if parsed_non_null == 0 or total_non_null == 0:
        return None

    parse_ratio = parsed_non_null / total_non_null
    if _is_timestamp_name(col_name) or parse_ratio >= 0.7:
        return parsed

    return None


def _count_outliers(valid: pd.Series) -> int:
    """Count statistical outliers in a finite numeric series with >= 4 values."""
    if len(valid) < 4:
        return 0

    q1 = float(valid.quantile(0.25))
    q3 = float(valid.quantile(0.75))
    iqr = q3 - q1

    if iqr > 0:
        lower = q1 - 1.5 * iqr
        upper = q3 + 1.5 * iqr
        return int(((valid < lower) | (valid > upper)).sum())

    std = float(valid.std(ddof=0))
    if std > 0:
        z_scores = (valid - float(valid.mean())).abs() / std
        return int((z_scores > 2.5).sum())

    return 0


def _compute_quality_score(
    record_count: int,
    column_count: int,
    numeric_cell_count: int,
    missing_count: int,
    stale_count: int,
    outlier_count: int,
) -> tuple[int, str]:
    """Compute a 0-100 data quality score and status label."""
    if record_count == 0:
        return 0, "critical"

    total_cells = max(record_count * max(column_count, 1), 1)
    missing_ratio = missing_count / total_cells
    stale_ratio = stale_count / max(record_count, 1)
    outlier_ratio = outlier_count / max(numeric_cell_count, 1)

    missing_penalty = min(
        40.0,
        missing_ratio * 150.0 + (5.0 if missing_count > 0 else 0.0),
    )
    stale_penalty = min(
        40.0,
        stale_ratio * 50.0 + (10.0 if stale_count > 0 else 0.0),
    )
    outlier_penalty = min(
        30.0,
        outlier_ratio * 150.0 + (5.0 if outlier_count > 0 else 0.0),
    )

    raw_score = 100.0 - missing_penalty - stale_penalty - outlier_penalty
    score = max(0, min(100, int(round(raw_score))))

    if score >= 85:
        status = "good"
    elif score >= 60:
        status = "warning"
    else:
        status = "critical"

    return score, status


def normalize_payload(payload: Any, stale_hours: int = 48) -> dict[str, Any]:
    """Flatten any JSON payload, compute numeric stats, and score data quality."""
    records = extract_records(payload)
    if not records:
        return {
            "record_count": 0,
            "columns": [],
            "numeric_stats": {},
            "quality": {
                "score": 0,
                "status": "critical",
                "record_count": 0,
                "missing_count": 0,
                "stale_count": 0,
                "outlier_count": 0,
                "flags": ["Payload contains no records."],
            },
            "sample_rows": [],
        }

    df = pd.json_normalize(records, sep=".")
    record_count = int(len(df))
    columns = [str(col) for col in df.columns.tolist()]

    flags: list[str] = []
    numeric_stats: dict[str, dict[str, Any]] = {}
    outlier_count = 0
    numeric_cell_count = 0

    for col in df.columns:
        col_name = str(col)
        series = df[col]
        if not _is_numeric_series(series):
            continue

        numeric = pd.to_numeric(series, errors="coerce").replace(
            [np.inf, -np.inf], np.nan
        )
        valid = numeric.dropna()
        if valid.empty:
            continue

        count = int(len(valid))
        numeric_cell_count += count
        std_val = float(valid.std(ddof=1)) if count > 1 else 0.0

        numeric_stats[col_name] = {
            "count": count,
            "min": _round_stat(valid.min()),
            "max": _round_stat(valid.max()),
            "mean": _round_stat(valid.mean()),
            "median": _round_stat(valid.median()),
            "std": _round_stat(std_val),
        }

        col_outliers = _count_outliers(valid)
        if col_outliers > 0:
            outlier_count += col_outliers
            flags.append(
                f"{col_outliers} statistical outlier(s) detected in column {col_name}"
            )

    missing_series = df.isna().sum()
    missing_count = int(missing_series.sum())
    for col, col_missing in missing_series.items():
        col_missing_int = int(col_missing)
        if col_missing_int > 0:
            flags.append(
                f"{col_missing_int} missing value(s) detected in column {col}"
            )

    now_utc = datetime.now(timezone.utc)
    cutoff = now_utc - timedelta(hours=stale_hours)
    stale_row_mask = pd.Series(False, index=df.index)

    for col in df.columns:
        col_name = str(col)
        parsed_ts = _parse_timestamp_series(df[col], col_name)
        if parsed_ts is None:
            continue

        col_stale_mask = parsed_ts.notna() & (parsed_ts < cutoff)
        col_stale_count = int(col_stale_mask.sum())
        if col_stale_count > 0:
            stale_row_mask = stale_row_mask | col_stale_mask
            flags.append(
                f"{col_stale_count} stale record(s) older than {stale_hours}h "
                f"detected in column {col_name}"
            )

    stale_count = int(stale_row_mask.sum())
    score, status = _compute_quality_score(
        record_count=record_count,
        column_count=len(columns),
        numeric_cell_count=numeric_cell_count,
        missing_count=missing_count,
        stale_count=stale_count,
        outlier_count=outlier_count,
    )

    sample_records = df.head(5).to_dict(orient="records")
    sample_rows = [
        {str(k): _to_json_safe(v) for k, v in row.items()} for row in sample_records
    ]

    return {
        "record_count": record_count,
        "columns": columns,
        "numeric_stats": numeric_stats,
        "quality": {
            "score": score,
            "status": status,
            "record_count": record_count,
            "missing_count": missing_count,
            "stale_count": stale_count,
            "outlier_count": outlier_count,
            "flags": flags,
        },
        "sample_rows": sample_rows,
    }


def compare_normalized_datasets(entries: list[dict[str, Any]]) -> dict[str, Any]:
    """Compare normalized summaries across multiple datasets.

    Each entry is expected to follow:
    ``{"dataset_id", "dataset_name", "domain", "region", "normalized"}``.
    """
    metric_presence: dict[str, list[tuple[dict[str, Any], dict[str, Any]]]] = {}
    record_counts: dict[str, int] = {}
    quality_comparison: dict[str, dict[str, Any]] = {}
    domain_specific_metrics: dict[str, dict[str, Any]] = {}

    for entry in entries:
        dataset_id = str(entry.get("dataset_id", "unknown"))
        dataset_name = str(entry.get("dataset_name", dataset_id))
        domain = str(entry.get("domain", "unknown"))
        region = str(entry.get("region", "unknown"))
        normalized = entry.get("normalized") or {}

        record_counts[dataset_id] = int(normalized.get("record_count", 0))

        quality = normalized.get("quality") or {}
        quality_comparison[dataset_id] = {
            "dataset_name": dataset_name,
            "domain": domain,
            "region": region,
            "score": quality.get("score", 0),
            "status": quality.get("status", "critical"),
            "record_count": quality.get("record_count", record_counts[dataset_id]),
            "missing_count": quality.get("missing_count", 0),
            "stale_count": quality.get("stale_count", 0),
            "outlier_count": quality.get("outlier_count", 0),
            "flags": list(quality.get("flags", [])),
        }

        numeric_stats = normalized.get("numeric_stats") or {}
        for metric_name, stats in numeric_stats.items():
            metric_presence.setdefault(metric_name, []).append((entry, stats))

    shared_numeric_metrics: dict[str, dict[str, dict[str, Any]]] = {}

    for metric_name, occurrences in metric_presence.items():
        if len(occurrences) >= 2:
            shared_numeric_metrics[metric_name] = {}
            for entry, stats in occurrences:
                dataset_id = str(entry.get("dataset_id", "unknown"))
                shared_numeric_metrics[metric_name][dataset_id] = {
                    "dataset_name": str(entry.get("dataset_name", dataset_id)),
                    "domain": str(entry.get("domain", "unknown")),
                    "count": stats.get("count"),
                    "min": stats.get("min"),
                    "max": stats.get("max"),
                    "mean": stats.get("mean"),
                    "median": stats.get("median"),
                }
        else:
            entry, stats = occurrences[0]
            dataset_id = str(entry.get("dataset_id", "unknown"))
            if dataset_id not in domain_specific_metrics:
                domain_specific_metrics[dataset_id] = {
                    "dataset_name": str(entry.get("dataset_name", dataset_id)),
                    "domain": str(entry.get("domain", "unknown")),
                    "metrics": {},
                }
            domain_specific_metrics[dataset_id]["metrics"][metric_name] = {
                "count": stats.get("count"),
                "min": stats.get("min"),
                "max": stats.get("max"),
                "mean": stats.get("mean"),
                "median": stats.get("median"),
                "std": stats.get("std"),
            }

    return _to_json_safe(
        {
            "dataset_count": len(entries),
            "record_counts": record_counts,
            "shared_numeric_metrics": shared_numeric_metrics,
            "domain_specific_metrics": domain_specific_metrics,
            "quality_comparison": quality_comparison,
        }
    )
