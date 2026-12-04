"""Lazy-loaded, field-level map layer computation over DS2 Precision Agriculture datasets."""

from __future__ import annotations

import hashlib
import math
import time
from typing import Any

from backend.config.settings import load_datasets
from backend.connector.client import DS2ConnectorClient

_ds2_client = DS2ConnectorClient()

PREFECTURES = [
    "Agio Oros",
    "Drama",
    "Evvia",
    "Florina",
    "Fthiotida",
    "Imathia",
    "Karditsa",
    "Kozani",
    "Lakonia",
    "Larisa",
    "Magnisia",
    "Pella",
    "Pieria",
    "Thessaloniki",
]

PREFECTURE_CENTROIDS: dict[str, tuple[float, float]] = {
    "Agio Oros": (40.264, 24.215),
    "Drama": (41.150, 24.147),
    "Evvia": (38.523, 23.858),
    "Florina": (40.782, 21.409),
    "Fthiotida": (38.900, 22.433),
    "Imathia": (40.524, 22.202),
    "Karditsa": (39.364, 21.921),
    "Kozani": (40.301, 21.789),
    "Lakonia": (37.074, 22.430),
    "Larisa": (39.639, 22.419),
    "Magnisia": (39.366, 22.942),
    "Pella": (40.802, 22.050),
    "Pieria": (40.271, 22.502),
    "Thessaloniki": (40.640, 22.944),
}

ORCHARD_KEYWORDS = {
    "apple",
    "peach",
    "cherry",
    "pear",
    "plum",
    "apricot",
    "almond",
    "walnut",
    "olive",
    "kiwi",
    "pomegranate",
    "fig",
    "citrus",
    "orange",
    "lemon",
    "nectarine",
    "quince",
    "chestnut",
    "pistachio",
    "grape",
    "vine",
    "orchard",
}

LAYER_META: dict[str, dict[str, Any]] = {
    "water_status": {
        "id": "water_status",
        "label": "Water status",
        "dataset_id": "agronit_greek_soil_weather",
        "mode": "live",
        "legend": [
            {"status": "green", "label": "Moist"},
            {"status": "yellow", "label": "Getting dry"},
            {"status": "red", "label": "Water now"},
            {"status": "gray", "label": "No recent data"},
        ],
    },
    "frost_heat": {
        "id": "frost_heat",
        "label": "Frost / Heat",
        "dataset_id": "agronit_greek_soil_weather",
        "mode": "live",
        "legend": [
            {"status": "green", "label": "OK"},
            {"status": "yellow", "label": "Watch"},
            {"status": "red", "label": "Frost or Heat risk"},
            {"status": "gray", "label": "No recent data"},
        ],
    },
    "disease_risk": {
        "id": "disease_risk",
        "label": "Disease risk",
        "dataset_id": "agronit_greek_soil_weather",
        "mode": "live",
        "legend": [
            {"status": "green", "label": "Low"},
            {"status": "yellow", "label": "Medium"},
            {"status": "red", "label": "High"},
            {"status": "gray", "label": "No recent data"},
        ],
    },
    "spray_window": {
        "id": "spray_window",
        "label": "Spray window",
        "dataset_id": "agronit_greek_soil_weather",
        "mode": "live",
        "legend": [
            {"status": "green", "label": "Good"},
            {"status": "yellow", "label": "Marginal"},
            {"status": "red", "label": "Do not spray"},
            {"status": "gray", "label": "No recent data"},
        ],
    },
    "yield": {
        "id": "yield",
        "label": "Yield",
        "dataset_id": "agronit_greek_crop_yield",
        "mode": "annual",
        "legend": [
            {"status": "green", "label": "Above regional avg"},
            {"status": "yellow", "label": "Near regional avg"},
            {"status": "red", "label": "Below regional avg"},
            {"status": "gray", "label": "No recent data"},
        ],
    },
    "irrigation_use": {
        "id": "irrigation_use",
        "label": "Irrigation use",
        "dataset_id": "agronit_greek_irrigation",
        "mode": "annual",
        "legend": [
            {"status": "green", "label": "Efficient water use"},
            {"status": "yellow", "label": "Moderate water use"},
            {"status": "red", "label": "High water use"},
            {"status": "gray", "label": "No recent data"},
        ],
    },
    "chill_hours": {
        "id": "chill_hours",
        "label": "Chill hours",
        "dataset_id": "agronit_greek_soil_weather",
        "mode": "live",
        "legend": [
            {"status": "green", "label": "On track (orchard)"},
            {"status": "yellow", "label": "Moderate (orchard)"},
            {"status": "red", "label": "Low chill (orchard)"},
            {"status": "gray", "label": "N/A or no data"},
        ],
    },
}

_RAW_CACHE: dict[str, tuple[float, dict[str, Any]]] = {}
_CACHE_TTL_SECONDS = 300.0


def _to_float(val: Any) -> float | None:
    if val is None or isinstance(val, bool):
        return None
    try:
        num = float(val)
    except (TypeError, ValueError):
        return None
    if math.isnan(num) or math.isinf(num) or num <= -999:
        return None
    return num


def _normalize_prefecture(raw: Any) -> str | None:
    if not raw:
        return None
    text = str(raw).strip()
    lower = text.lower()
    for pref in PREFECTURES:
        if pref.lower() == lower or pref.lower() in lower:
            return pref
    return text


def _deterministic_coords(field_uuid: str, prefecture: str | None) -> tuple[float, float]:
    base_lat, base_lon = PREFECTURE_CENTROIDS.get(prefecture or "", (39.639, 22.419))
    digest = hashlib.sha256(field_uuid.encode("utf-8")).digest()
    d_lat = ((digest[0] / 255.0) - 0.5) * 0.22
    d_lon = ((digest[1] / 255.0) - 0.5) * 0.26
    return round(base_lat + d_lat, 5), round(base_lon + d_lon, 5)


def _extract_polygon_centroid(obj: dict[str, Any]) -> tuple[float, float] | None:
    lat = _to_float(obj.get("lat") or obj.get("latitude"))
    lon = _to_float(obj.get("lon") or obj.get("lng") or obj.get("longitude"))
    if lat is not None and lon is not None and -90 <= lat <= 90 and -180 <= lon <= 180:
        return round(lat, 5), round(lon, 5)
    centroid = obj.get("centroid")
    if isinstance(centroid, dict):
        clat = _to_float(centroid.get("lat") or centroid.get("latitude"))
        clon = _to_float(centroid.get("lon") or centroid.get("lng") or centroid.get("longitude"))
        if clat is not None and clon is not None:
            return round(clat, 5), round(clon, 5)
    elif isinstance(centroid, (list, tuple)) and len(centroid) == 2:
        clat = _to_float(centroid[0])
        clon = _to_float(centroid[1])
        if clat is not None and clon is not None:
            return round(clat, 5), round(clon, 5)
    return None


def _is_orchard_crop(crop: str | None) -> bool:
    if not crop:
        return False
    low = crop.lower()
    return any(kw in low for kw in ORCHARD_KEYWORDS)


async def _get_dataset_cached(dataset_id: str, limit: int = 500) -> dict[str, Any]:
    cache_key = f"{dataset_id}:{limit}"
    now = time.time()
    cached = _RAW_CACHE.get(cache_key)
    if cached and (now - cached[0]) < _CACHE_TTL_SECONDS:
        return cached[1]

    datasets = {d["id"]: d for d in load_datasets()}
    cfg = datasets.get(dataset_id)
    if not cfg:
        return {}

    try:
        resp = await _ds2_client.fetch_dataset(cfg, query_params={"page": 1, "pageSize": limit})
        raw = resp.get("raw_payload") if isinstance(resp, dict) else None
    except Exception:
        return {}

    if isinstance(raw, dict):
        _RAW_CACHE[cache_key] = (now, raw)
        return raw
    return {}


def _extract_records(raw: dict[str, Any]) -> list[dict[str, Any]]:
    for key in ("data", "records", "items", "rows", "results"):
        val = raw.get(key)
        if isinstance(val, list):
            return [r for r in val if isinstance(r, dict)]
    return []


def _get_field_uuid(rec: dict[str, Any]) -> str | None:
    for key in ("fieldUuid", "field_uuid", "field_id", "fieldId", "id"):
        val = rec.get(key)
        if val:
            return str(val).strip()
    return None


def _extract_measurement(rec: dict[str, Any], name: str) -> float | None:
    meas = rec.get("measurements")
    if isinstance(meas, dict) and name in meas:
        return _to_float(meas.get(name))
    return _to_float(rec.get(name))


def _format_date(ts: Any) -> str:
    if not ts:
        return "Latest reading"
    text = str(ts).strip()
    return text[:16].replace("T", " ")


async def _build_field_directory(
    soil_raw: dict[str, Any] | None = None,
    yield_raw: dict[str, Any] | None = None,
    irrig_raw: dict[str, Any] | None = None,
) -> dict[str, dict[str, Any]]:
    """Build field_uuid -> {prefecture, crop, lat, lon} directory by joining available sources."""
    directory: dict[str, dict[str, Any]] = {}

    def _upsert(fid: str, pref: str | None = None, crop: str | None = None, coords: tuple[float, float] | None = None) -> None:
        entry = directory.setdefault(fid, {"field_uuid": fid, "prefecture": None, "crop": None, "lat": None, "lon": None})
        if pref and not entry["prefecture"]:
            entry["prefecture"] = _normalize_prefecture(pref)
        if crop and not entry["crop"]:
            entry["crop"] = str(crop).strip()
        if coords and entry["lat"] is None:
            entry["lat"], entry["lon"] = coords

    if soil_raw:
        meta_sources = soil_raw.get("meta", {}).get("sources", [])
        if isinstance(meta_sources, list):
            for src in meta_sources:
                if not isinstance(src, dict):
                    continue
                fid = _get_field_uuid(src)
                if fid:
                    _upsert(
                        fid,
                        pref=src.get("prefecture") or src.get("region"),
                        crop=src.get("normalizedCrop") or src.get("crop"),
                        coords=_extract_polygon_centroid(src),
                    )
        for rec in _extract_records(soil_raw):
            fid = _get_field_uuid(rec)
            if fid:
                _upsert(
                    fid,
                    pref=rec.get("prefecture"),
                    crop=rec.get("normalizedCrop") or rec.get("crop"),
                    coords=_extract_polygon_centroid(rec),
                )

    for src_raw in (yield_raw, irrig_raw):
        if not src_raw:
            continue
        for rec in _extract_records(src_raw):
            fid = _get_field_uuid(rec)
            if fid:
                _upsert(
                    fid,
                    pref=rec.get("prefecture") or rec.get("region"),
                    crop=rec.get("normalizedCrop") or rec.get("crop") or rec.get("cropType"),
                    coords=_extract_polygon_centroid(rec),
                )

    # Assign deterministic prefecture-anchored coordinates if polygon/centroid missing
    for fid, entry in directory.items():
        if entry["lat"] is None or entry["lon"] is None:
            lat, lon = _deterministic_coords(fid, entry["prefecture"])
            entry["lat"], entry["lon"] = lat, lon

    return directory


def _evaluate_soil_layer(
    layer: str,
    fid: str,
    info: dict[str, Any],
    recs: list[dict[str, Any]],
) -> dict[str, Any]:
    crop = info.get("crop") or "Mixed crop"
    pref = info.get("prefecture") or "Unknown region"

    if layer == "chill_hours" and info.get("crop") and not _is_orchard_crop(info.get("crop")):
        return {
            "status": "gray",
            "status_label": "Not an orchard crop",
            "reason": f"Chill hours apply to orchard crops, not {crop}.",
            "action": "Switch to Water status or Frost / Heat for this field.",
            "why": [],
        }

    if not recs:
        return {
            "status": "gray",
            "status_label": "No recent data",
            "reason": "No recent sensor readings reported for this field.",
            "action": "Check field sensor battery or connectivity.",
            "why": [],
        }

    latest = recs[-1]
    latest_date = _format_date(latest.get("timestamp") or latest.get("date"))

    if layer == "water_status":
        wm_vals = [v for r in recs if (v := _extract_measurement(r, "WATERMARK")) is not None]
        rain_vals = [v for r in recs if (v := _extract_measurement(r, "RAINMM")) is not None]
        evapo_vals = [v for r in recs if (v := _extract_measurement(r, "EVAPO_DAILY") or _extract_measurement(r, "EVAPOTRANSPIRATION")) is not None]
        if not wm_vals and not rain_vals and not evapo_vals:
            return {
                "status": "gray",
                "status_label": "No recent data",
                "reason": "No soil moisture or rainfall readings in this window.",
                "action": "Inspect soil moisture probe.",
                "why": [],
            }
        wm = wm_vals[-1] if wm_vals else None
        rain = round(sum(rain_vals), 1) if rain_vals else 0.0
        evapo = round(evapo_vals[-1], 1) if evapo_vals else None

        if wm is not None:
            if wm >= 60:
                status, label = "red", "Water now"
                reason = "Root-zone soil is dry and plants are under moisture stress."
                action = "Schedule irrigation soon to restore root-zone moisture."
            elif wm >= 30:
                status, label = "yellow", "Getting dry"
                reason = "Soil moisture is trending down after recent evaporation."
                action = "Monitor over the next 24h and plan a light irrigation."
            else:
                status, label = "green", "Moist"
                reason = "Root-zone moisture is well supplied."
                action = "No irrigation needed right now."
        else:
            if rain >= 5:
                status, label = "green", "Moist"
                reason = "Recent rainfall has replenished topsoil moisture."
                action = "Hold irrigation and re-check tomorrow."
            elif evapo is not None and evapo >= 4.5:
                status, label = "yellow", "Getting dry"
                reason = "High daily water loss with little recent rain."
                action = "Check soil by hand before irrigating."
            else:
                status, label = "green", "Moist"
                reason = "Mild water loss and steady field conditions."
                action = "Continue routine monitoring."

        why = []
        if wm is not None:
            why.append({"label": "Soil moisture tension", "value": f"{round(wm, 1)} cbar", "date": latest_date})
        why.append({"label": "Rainfall in window", "value": f"{rain} mm", "date": latest_date})
        if evapo is not None:
            why.append({"label": "Daily water loss", "value": f"{evapo} mm/day", "date": latest_date})
        return {"status": status, "status_label": label, "reason": reason, "action": action, "why": why}

    if layer == "frost_heat":
        temps = [v for r in recs if (v := _extract_measurement(r, "AIRTEMP")) is not None]
        if not temps:
            return {
                "status": "gray",
                "status_label": "No recent data",
                "reason": "No recent air temperature readings available.",
                "action": "Check weather station sensor.",
                "why": [],
            }
        tmin, tmax = round(min(temps), 1), round(max(temps), 1)
        if tmin <= 1.0:
            status, label = "red", "Frost risk"
            reason = f"Temperatures dropped near freezing ({tmin}°C)."
            action = "Activate frost protection or inspect sensitive buds."
        elif tmax >= 35.0:
            status, label = "red", "Heat risk"
            reason = f"Peak heat reached {tmax}°C, risking heat stress."
            action = "Avoid midday spraying and ensure adequate soil moisture."
        elif tmin <= 4.0 or tmax >= 31.0:
            status, label = "yellow", "Watch"
            reason = "Temperatures are approaching frost or heat thresholds."
            action = "Keep a close eye on overnight lows and afternoon highs."
        else:
            status, label = "green", "OK"
            reason = "Temperatures stayed within a safe range for crops."
            action = "Normal field operations can proceed."
        return {
            "status": status,
            "status_label": label,
            "reason": reason,
            "action": action,
            "why": [
                {"label": "Lowest air temp", "value": f"{tmin} °C", "date": latest_date},
                {"label": "Highest air temp", "value": f"{tmax} °C", "date": latest_date},
            ],
        }

    if layer == "disease_risk":
        lw_vals = [v for r in recs if (v := _extract_measurement(r, "LEAFWET")) is not None]
        rh_vals = [v for r in recs if (v := _extract_measurement(r, "AIRHUMID")) is not None]
        t_vals = [v for r in recs if (v := _extract_measurement(r, "AIRTEMP")) is not None]
        if not lw_vals and not rh_vals:
            return {
                "status": "gray",
                "status_label": "No recent data",
                "reason": "No leaf moisture or humidity readings available.",
                "action": "Inspect weather station sensors.",
                "why": [],
            }
        lw = round(max(lw_vals), 1) if lw_vals else None
        rh = round(sum(rh_vals) / len(rh_vals), 1) if rh_vals else None
        t_avg = round(sum(t_vals) / len(t_vals), 1) if t_vals else None

        wet_high = (lw is not None and lw >= 6) or (rh is not None and rh >= 85)
        mild_temp = t_avg is None or (12.0 <= t_avg <= 28.0)

        if wet_high and mild_temp:
            status, label = "red", "High"
            reason = "Prolonged moisture and mild temperatures favor fungal disease."
            action = "Scout leaves closely and consider preventive treatment."
        elif (lw is not None and lw >= 3) or (rh is not None and rh >= 72):
            status, label = "yellow", "Medium"
            reason = "Moderate humidity could allow early fungal pressure."
            action = "Check lower canopy during morning walk."
        else:
            status, label = "green", "Low"
            reason = "Dry foliage and air conditions keep disease pressure low."
            action = "No preventive spray needed right now."

        why = []
        if lw is not None:
            why.append({"label": "Peak leaf wetness", "value": f"{lw}", "date": latest_date})
        if rh is not None:
            why.append({"label": "Average air humidity", "value": f"{rh}%", "date": latest_date})
        if t_avg is not None:
            why.append({"label": "Average air temp", "value": f"{t_avg} °C", "date": latest_date})
        return {"status": status, "status_label": label, "reason": reason, "action": action, "why": why}

    if layer == "spray_window":
        wind_vals = [v for r in recs if (v := _extract_measurement(r, "WINDSPEEDKMH")) is not None]
        rain_vals = [v for r in recs if (v := _extract_measurement(r, "RAINMM")) is not None]
        if not wind_vals and not rain_vals:
            return {
                "status": "gray",
                "status_label": "No recent data",
                "reason": "No recent wind or rain readings available.",
                "action": "Check local wind before spraying.",
                "why": [],
            }
        wind = round(wind_vals[-1], 1) if wind_vals else 0.0
        rain = round(rain_vals[-1], 1) if rain_vals else 0.0
        if wind > 15.0 or rain > 0.5:
            status, label = "red", "Do not spray"
            reason = "Strong wind or rain will cause drift or wash-off."
            action = "Postpone spraying until wind calms and rain stops."
        elif wind > 10.0 or rain > 0.0:
            status, label = "yellow", "Marginal"
            reason = "Breezy or damp conditions may reduce spray coverage."
            action = "Use low-drift nozzles or wait for calmer early-morning air."
        else:
            status, label = "green", "Good"
            reason = "Calm wind and dry skies provide a clean spray window."
            action = "Safe to proceed with scheduled application."
        return {
            "status": status,
            "status_label": label,
            "reason": reason,
            "action": action,
            "why": [
                {"label": "Wind speed", "value": f"{wind} km/h", "date": latest_date},
                {"label": "Recent rain", "value": f"{rain} mm", "date": latest_date},
            ],
        }

    # chill_hours
    chill_vals = [v for r in recs if (v := _extract_measurement(r, "CHILL_HOURS")) is not None]
    if not chill_vals:
        return {
            "status": "gray",
            "status_label": "No recent data",
            "reason": "No chill-hour accumulation recorded for this orchard.",
            "action": "Verify winter temperature logging.",
            "why": [],
        }
    chill = round(max(chill_vals), 1)
    if chill >= 600:
        status, label = "green", "On track"
        reason = "Orchard has accumulated strong winter chill hours."
        action = "Bud break timing looks healthy."
    elif chill >= 300:
        status, label = "yellow", "Moderate"
        reason = "Chill hours are building but still below full orchard target."
        action = "Continue tracking winter accumulation."
    else:
        status, label = "red", "Low chill"
        reason = "Low chill accumulation so far for orchard dormancy."
        action = "Monitor for delayed or uneven spring flowering."
    return {
        "status": status,
        "status_label": label,
        "reason": reason,
        "action": action,
        "why": [{"label": "Accumulated chill hours", "value": f"{chill} hrs", "date": latest_date}],
    }


async def get_map_layer_fields(
    layer: str = "water_status",
    prefectures: list[str] | None = None,
    crops: list[str] | None = None,
    statuses: list[str] | None = None,
    time_window: str = "24h",
    year: int | None = None,
    search: str = "",
) -> dict[str, Any]:
    """Lazily load only the required DS2 dataset(s) and return filtered field markers."""
    meta = LAYER_META.get(layer) or LAYER_META["water_status"]
    layer_id = meta["id"]

    soil_raw: dict[str, Any] | None = None
    yield_raw: dict[str, Any] | None = None
    irrig_raw: dict[str, Any] | None = None

    # Lazy loading: only fetch the dataset required for the selected layer
    if meta["dataset_id"] == "agronit_greek_soil_weather":
        soil_raw = await _get_dataset_cached("agronit_greek_soil_weather", limit=500)
        # Lightweight join for normalizedCrop if available
        yield_raw = await _get_dataset_cached("agronit_greek_crop_yield", limit=300)
    elif meta["dataset_id"] == "agronit_greek_crop_yield":
        yield_raw = await _get_dataset_cached("agronit_greek_crop_yield", limit=500)
    elif meta["dataset_id"] == "agronit_greek_irrigation":
        irrig_raw = await _get_dataset_cached("agronit_greek_irrigation", limit=500)

    directory = await _build_field_directory(soil_raw=soil_raw, yield_raw=yield_raw, irrig_raw=irrig_raw)
    all_fields: list[dict[str, Any]] = []

    if meta["dataset_id"] == "agronit_greek_soil_weather":
        by_field: dict[str, list[dict[str, Any]]] = {}
        for rec in _extract_records(soil_raw or {}):
            fid = _get_field_uuid(rec)
            if fid:
                by_field.setdefault(fid, []).append(rec)

        for fid, info in directory.items():
            eval_res = _evaluate_soil_layer(layer_id, fid, info, by_field.get(fid, []))
            all_fields.append({**info, **eval_res})

    elif layer_id == "yield":
        recs = _extract_records(yield_raw or {})
        selected_year = year or 2024
        filtered_recs = [r for r in recs if int(_to_float(r.get("year")) or 0) == selected_year]
        if not filtered_recs:
            filtered_recs = recs

        # Compute baseline average per (crop, prefecture)
        group_sums: dict[tuple[str, str], list[float]] = {}
        by_field_rec: dict[str, dict[str, Any]] = {}
        for r in filtered_recs:
            fid = _get_field_uuid(r)
            yval = _to_float(r.get("yieldKgPerStremma") or r.get("yield_kg_per_stremma"))
            if not fid:
                continue
            by_field_rec[fid] = r
            if yval is not None:
                info = directory.get(fid, {})
                key = ((info.get("crop") or "unknown").lower(), (info.get("prefecture") or "unknown").lower())
                group_sums.setdefault(key, []).append(yval)

        for fid, info in directory.items():
            r = by_field_rec.get(fid)
            yval = _to_float(r.get("yieldKgPerStremma") or r.get("yield_kg_per_stremma")) if r else None
            if yval is None:
                all_fields.append({
                    **info,
                    "status": "gray",
                    "status_label": "No recent data",
                    "reason": f"No harvest yield recorded for {selected_year}.",
                    "action": "Select another year to compare historical yield.",
                    "why": [],
                })
                continue
            key = ((info.get("crop") or "unknown").lower(), (info.get("prefecture") or "unknown").lower())
            peers = group_sums.get(key) or [yval]
            avg = sum(peers) / len(peers)
            ratio = yval / avg if avg > 0 else 1.0
            if ratio >= 1.08:
                status, label = "green", "Above regional avg"
                reason = f"Yield beat similar {info.get('crop') or 'crop'} fields in {info.get('prefecture') or 'the region'}."
                action = "Keep current management practices as a benchmark."
            elif ratio >= 0.92:
                status, label = "yellow", "Near regional avg"
                reason = "Yield tracked close to the local average for this crop."
                action = "Review irrigation and fertilizer timing for upside."
            else:
                status, label = "red", "Below regional avg"
                reason = "Yield lagged behind nearby fields growing the same crop."
                action = "Compare soil moisture and disease history for this plot."
            all_fields.append({
                **info,
                "status": status,
                "status_label": label,
                "reason": reason,
                "action": action,
                "why": [
                    {"label": "Field yield", "value": f"{round(yval, 1)} kg/stremma", "date": str(r.get("year") or selected_year)},
                    {"label": "Local crop average", "value": f"{round(avg, 1)} kg/stremma", "date": str(r.get("year") or selected_year)},
                ],
            })

    elif layer_id == "irrigation_use":
        recs = _extract_records(irrig_raw or {})
        selected_year = year or 2024
        filtered_recs = [r for r in recs if int(_to_float(r.get("year") or r.get("seasonYear")) or 0) == selected_year]
        if not filtered_recs:
            filtered_recs = recs

        per_stremma_vals: list[float] = []
        by_field_irrig: dict[str, tuple[float, float | None, str]] = {}
        for r in filtered_recs:
            fid = _get_field_uuid(r)
            if not fid:
                continue
            totals = r.get("seasonalTotals") if isinstance(r.get("seasonalTotals"), dict) else {}
            m3 = _to_float(totals.get("totalVolumeM3") or totals.get("m3") or totals.get("volumeM3") or r.get("totalVolumeM3"))
            area = _to_float(r.get("areaStremma") or r.get("area_stremma")) or 1.0
            eff = _to_float(r.get("efficiency") or totals.get("efficiency"))
            if m3 is not None and area > 0:
                rate = m3 / area
                per_stremma_vals.append(rate)
                by_field_irrig[fid] = (rate, eff, str(r.get("year") or selected_year))

        avg_rate = (sum(per_stremma_vals) / len(per_stremma_vals)) if per_stremma_vals else 0.0
        for fid, info in directory.items():
            item = by_field_irrig.get(fid)
            if not item:
                all_fields.append({
                    **info,
                    "status": "gray",
                    "status_label": "No recent data",
                    "reason": f"No seasonal irrigation log found for {selected_year}.",
                    "action": "Try another year or check irrigation records.",
                    "why": [],
                })
                continue
            rate, eff, yr = item
            ratio = rate / avg_rate if avg_rate > 0 else 1.0
            if ratio <= 0.9:
                status, label = "green", "Efficient water use"
                reason = "Used less water per stremma than similar fields."
                action = "Maintain current irrigation schedule."
            elif ratio <= 1.15:
                status, label = "yellow", "Moderate water use"
                reason = "Water volume per stremma is close to the regional average."
                action = "Check soil moisture before peak summer runs."
            else:
                status, label = "red", "High water use"
                reason = "Applied noticeably more water per stremma than peers."
                action = "Check for leaks, runoff, or over-irrigation."
            why = [{"label": "Water used", "value": f"{round(rate, 1)} m³/stremma", "date": yr}]
            if eff is not None:
                why.append({"label": "System efficiency", "value": f"{round(eff * 100 if eff <= 1 else eff, 1)}%", "date": yr})
            all_fields.append({**info, "status": status, "status_label": label, "reason": reason, "action": action, "why": why})

    total_fields = len(all_fields)
    available_crops = sorted({f["crop"] for f in all_fields if f.get("crop")})
    available_prefectures = sorted({f["prefecture"] for f in all_fields if f.get("prefecture")})

    # Apply user filters
    pref_set = {p.lower() for p in (prefectures or []) if p}
    crop_set = {c.lower() for c in (crops or []) if c}
    status_set = {s.lower() for s in (statuses or []) if s}
    search_q = (search or "").strip().lower()

    matched = []
    for f in all_fields:
        if pref_set and (f.get("prefecture") or "").lower() not in pref_set:
            continue
        if crop_set and (f.get("crop") or "").lower() not in crop_set:
            continue
        if status_set and (f.get("status") or "").lower() not in status_set:
            continue
        if search_q and search_q not in (f.get("field_uuid") or "").lower():
            continue
        matched.append(f)

    return {
        "layer": meta,
        "time_window": time_window,
        "year": year,
        "total_fields": total_fields,
        "matched_fields": len(matched),
        "available_prefectures": available_prefectures or PREFECTURES,
        "available_crops": available_crops,
        "fields": matched,
    }
