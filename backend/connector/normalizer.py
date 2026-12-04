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
_MISSING_SENTINELS: tuple[float, ...] = (-9999.0, -999.0, -99999.0)
_ENTITY_COL_HINTS: tuple[str, ...] = ("field_id", "fieldid", "station_id", "sensor_id", "node_id")
_GROUP_COL_HINTS: tuple[str, ...] = ("normalizedcrop", "crop", "dbproject", "field_id", "fieldid", "station_id")


def _extract_available_measurements_map(payload: Any) -> dict[str, set[str]]:
    """Map field_id -> set of supported measurement keys from meta.sources[].availableMeasurements."""
    if not isinstance(payload, dict):
        return {}
    meta = payload.get("meta")
    if not isinstance(meta, dict):
        return {}
    sources = meta.get("sources")
    if not isinstance(sources, list):
        return {}
    avail_map: dict[str, set[str]] = {}
    for src in sources:
        if not isinstance(src, dict):
            continue
        fid = str(src.get("field_id") or src.get("fieldId") or "").strip()
        avail = src.get("availableMeasurements")
        if fid and isinstance(avail, list):
            avail_map[fid] = {str(m).strip().upper() for m in avail if m}
    return avail_map


def _find_hint_column(columns: list[str], hints: tuple[str, ...]) -> str | None:
    lower_map = {str(c).lower().rsplit(".", 1)[-1]: str(c) for c in columns}
    for hint in hints:
        if hint in lower_map:
            return lower_map[hint]
    return None


def _compute_imputation_summary(
    df: pd.DataFrame,
    numeric_cols: list[str],
    ts_col: str | None,
    payload: Any,
) -> dict[str, Any]:
    """Non-destructive tiered statistical imputation (Time -> Ridge -> Stratified Group Median)."""
    if not numeric_cols or df.empty:
        return {
            "strategy": "hybrid_time_ridge_group_median",
            "total_missing_raw": 0,
            "structural_omitted_count": 0,
            "imputed_count": 0,
            "remaining_missing_count": 0,
            "columns": {},
        }

    cols = [str(c) for c in df.columns.tolist()]
    entity_col = _find_hint_column(cols, _ENTITY_COL_HINTS)
    group_col = _find_hint_column(cols, _GROUP_COL_HINTS)
    avail_map = _extract_available_measurements_map(payload)

    work = pd.DataFrame(index=df.index)
    for col in numeric_cols:
        work[col] = pd.to_numeric(df[col], errors="coerce").replace(
            [np.inf, -np.inf, *_MISSING_SENTINELS], np.nan
        )

    # Precompute parsed timestamp for time-series interpolation
    parsed_ts = _parse_timestamp_series(df[ts_col], ts_col) if ts_col else None
    corr_matrix = work.corr(numeric_only=True) if len(numeric_cols) >= 2 else pd.DataFrame()

    total_missing_raw = 0
    total_structural = 0
    total_imputed = 0
    total_remaining = 0
    col_reports: dict[str, dict[str, Any]] = {}

    for col in numeric_cols:
        raw_series = work[col]
        missing_mask = raw_series.isna()
        col_missing = int(missing_mask.sum())
        if col_missing == 0:
            continue
        total_missing_raw += col_missing

        # Structural omission mask (never impute metrics not supported by a field's hardware)
        structural_mask = pd.Series(False, index=df.index)
        if avail_map and entity_col and entity_col in df.columns:
            leaf_upper = col.rsplit(".", 1)[-1].strip().upper()
            structural_mask = missing_mask & df[entity_col].map(
                lambda fid: str(fid) in avail_map and leaf_upper not in avail_map[str(fid)]
            )

        col_structural = int(structural_mask.sum())
        total_structural += col_structural
        eligible_mask = missing_mask & ~structural_mask
        if not eligible_mask.any():
            continue

        filled = raw_series.copy()
        methods_used: list[str] = []
        uncertainties: list[float] = []

        # Tier 1: Bounded time-series linear interpolation (limit=3) per entity
        if parsed_ts is not None and parsed_ts.notna().sum() >= 3:
            tmp = pd.DataFrame({"_ts": parsed_ts, "_val": filled})
            if entity_col and entity_col in df.columns:
                tmp["_ent"] = df[entity_col].astype(str)
                tmp_sorted = tmp.sort_values(["_ent", "_ts"])
                interp_vals = tmp_sorted.groupby("_ent", sort=False)["_val"].transform(
                    lambda s: s.interpolate(method="linear", limit=3, limit_area="inside")
                )
            else:
                tmp_sorted = tmp.sort_values("_ts")
                interp_vals = tmp_sorted["_val"].interpolate(
                    method="linear", limit=3, limit_area="inside"
                )
            interp_aligned = interp_vals.reindex(df.index)
            t1_mask = eligible_mask & interp_aligned.notna()
            if t1_mask.any():
                filled.loc[t1_mask] = interp_aligned.loc[t1_mask]
                methods_used.append("time_interpolation")
                diffs = raw_series.dropna().diff().dropna()
                if len(diffs) >= 2:
                    uncertainties.append(float(1.96 * diffs.std(ddof=1) / math.sqrt(2.0)))

        # Tier 2: Multivariate Ridge / linear regression from best correlated column (|r| >= 0.70)
        rem_mask = eligible_mask & filled.isna()
        if rem_mask.any() and not corr_matrix.empty and col in corr_matrix.columns:
            corrs = corr_matrix[col].drop(labels=[col], errors="ignore").dropna()
            if not corrs.empty:
                best_pred = str(corrs.abs().idxmax())
                best_r = float(abs(corrs[best_pred]))
                if best_r >= 0.70:
                    paired = work[[best_pred, col]].dropna()
                    if len(paired) >= 6:
                        x = paired[best_pred].to_numpy(dtype=float)
                        y = paired[col].to_numpy(dtype=float)
                        x_mean, y_mean = float(x.mean()), float(y.mean())
                        var_x = float(((x - x_mean) ** 2).mean())
                        cov_xy = float(((x - x_mean) * (y - y_mean)).mean())
                        slope = cov_xy / (var_x + 1e-4)
                        intercept = y_mean - slope * x_mean
                        residuals = y - (slope * x + intercept)
                        res_std = float(np.std(residuals, ddof=1)) if len(residuals) > 1 else 0.0

                        can_pred = rem_mask & work[best_pred].notna()
                        if can_pred.any():
                            filled.loc[can_pred] = slope * work.loc[can_pred, best_pred] + intercept
                            methods_used.append(f"ridge({best_pred.rsplit('.', 1)[-1]})")
                            uncertainties.append(1.96 * res_std)

        # Tier 3: Stratified group median (never global mean across mixed crops/stations)
        rem_mask = eligible_mask & filled.isna()
        if rem_mask.any() and group_col and group_col in df.columns:
            grp_keys = df[group_col].astype(str)
            grp_counts = raw_series.groupby(grp_keys).transform("count")
            grp_medians = raw_series.groupby(grp_keys).transform("median")
            t3_mask = rem_mask & (grp_counts >= 2) & grp_medians.notna()
            if t3_mask.any():
                filled.loc[t3_mask] = grp_medians.loc[t3_mask]
                methods_used.append(f"group_median({group_col.rsplit('.', 1)[-1]})")
                valid_raw = raw_series.dropna()
                if len(valid_raw) >= 2:
                    mad = float((valid_raw - valid_raw.median()).abs().median())
                    uncertainties.append(1.96 * 1.4826 * mad)

        col_imputed = int((eligible_mask & filled.notna()).sum())
        col_remaining = int((eligible_mask & filled.isna()).sum())
        total_imputed += col_imputed
        total_remaining += col_remaining

        if col_imputed > 0 or col_structural > 0:
            raw_valid = raw_series.dropna()
            imp_valid = filled.dropna()
            col_reports[col] = {
                "method": "+".join(methods_used) if methods_used else "unimputed",
                "imputed_count": col_imputed,
                "structural_omitted_count": col_structural,
                "remaining_missing_count": col_remaining,
                "raw_mean": _round_stat(raw_valid.mean()) if not raw_valid.empty else None,
                "imputed_mean": _round_stat(imp_valid.mean()) if not imp_valid.empty else None,
                "uncertainty_95": _round_stat(max(uncertainties)) if uncertainties else None,
            }

    return {
        "strategy": "hybrid_time_ridge_group_median",
        "total_missing_raw": total_missing_raw,
        "structural_omitted_count": total_structural,
        "imputed_count": total_imputed,
        "remaining_missing_count": total_remaining,
        "columns": col_reports,
    }


def _extract_prefectures(payload: Any) -> list[dict[str, str]]:
    """Extract unique prefecture metadata (slug, name) from payload meta.sources when present."""
    if not isinstance(payload, dict):
        return []
    meta = payload.get("meta")
    if not isinstance(meta, dict):
        return []
    sources = meta.get("sources")
    if not isinstance(sources, list):
        return []
    seen: dict[str, str] = {}
    for src in sources:
        if not isinstance(src, dict):
            continue
        pref = src.get("prefecture")
        if isinstance(pref, dict):
            slug = str(pref.get("slug") or "").strip().lower()
            name = str(pref.get("name") or slug).strip()
            if slug and slug not in seen:
                seen[slug] = name
    return [{"slug": k, "name": v} for k, v in sorted(seen.items())]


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


def normalize_payload(
    payload: Any,
    stale_hours: int = 48,
    check_staleness: bool = True,
) -> dict[str, Any]:
    """Flatten any JSON payload, clean sentinel nulls, compute stats, and score quality."""
    prefectures = _extract_prefectures(payload)
    records = extract_records(payload)
    if not records:
        return {
            "record_count": 0,
            "columns": [],
            "numeric_stats": {},
            "prefectures": prefectures,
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
            [np.inf, -np.inf, *_MISSING_SENTINELS], np.nan
        )
        sentinel_replaced = int(
            pd.to_numeric(series, errors="coerce").isin(_MISSING_SENTINELS).sum()
        )
        if sentinel_replaced > 0:
            df[col] = numeric
            flags.append(
                f"{sentinel_replaced} sentinel value(s) (-9999) treated as missing in column {col_name}"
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

    stale_row_mask = pd.Series(False, index=df.index)
    detected_ts_col: str | None = None
    for col in df.columns:
        col_name = str(col)
        parsed_ts = _parse_timestamp_series(df[col], col_name)
        if parsed_ts is None:
            continue
        if detected_ts_col is None:
            detected_ts_col = col_name
        if check_staleness:
            now_utc = datetime.now(timezone.utc)
            cutoff = now_utc - timedelta(hours=stale_hours)
            col_stale_mask = parsed_ts.notna() & (parsed_ts < cutoff)
            col_stale_count = int(col_stale_mask.sum())
            if col_stale_count > 0:
                stale_row_mask = stale_row_mask | col_stale_mask
                flags.append(
                    f"{col_stale_count} stale record(s) older than {stale_hours}h "
                    f"detected in column {col_name}"
                )

    stale_count = int(stale_row_mask.sum())
    imputation = _compute_imputation_summary(
        df=df,
        numeric_cols=list(numeric_stats.keys()),
        ts_col=detected_ts_col,
        payload=payload,
    )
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
        "prefectures": prefectures,
        "imputation": imputation,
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
