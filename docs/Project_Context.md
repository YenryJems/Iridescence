# Iridescence — Project Context: Precision Agriculture Decision Copilot

> **Status:** All 3 core tracks complete — Person 3 UI merged to `main` (PR #1), Person 2 AI/Backend merged to `main` (PR #2), and Person 1 wired & live-verified all 4 target Greek DS2 Local Catalog offers (`agronit_greek_soil_weather`, `agronit_greek_crop_yield`, `agronit_greek_irrigation`, `agronit_greek_air_quality`) with `USE_MOCK_DATA=false`. Remaining: Bonus CONT Helm Chart/Marketplace packaging and 4-minute demo video.  
> **Hackathon Track:** DS2 IDT Hackathon (`ds2-eu/HackathonDS2`) — Adaptable AI Agent Module over DS2 Local Catalog Data Offers.

---

## 1. Product Vision & Decision Scope

**Iridescence** is a multilingual **Precision Agriculture Decision Copilot** chatbot built on top of the **DS2 Inter-Data Space Technology (IDT)** sandbox.

Rather than forcing farmers, agronomists, or regional water officers to inspect raw JSON APIs or paginated telemetry tables, Iridescence queries live DS2 Local Catalog data offers and delivers **decision-ready answers** that combine plain-language guidance with **embedded visual aids** and **actionable field tools**.

### Core Precision Agriculture Decisions Supported
1. **Irrigation & Water Optimization:** Detect low soil moisture, irregular irrigation flow, or municipal water-grid pressure drops and recommend when/where to adjust irrigation.
2. **Crop & Soil Stress Diagnostics:** Identify thermal, moisture, salinity, or environmental stress signals across sensor stations or plots.
3. **Anomaly & Sensor Health Alerts:** Automatically flag missing telemetry, stale stations, and statistical outliers before bad data causes wrong field actions.
4. **Weather & Cross-Domain Environmental Impacts:** Correlate agricultural telemetry with nearby urban air quality, microclimate, or water-grid DS2 offers for holistic regional awareness.

---

## 2. Target Personas & Languages

### Personas (Precision-Ag Tailored Trio)
| Persona Key | Display Label | Communication Style & Focus |
|---|---|---|
| `farmer` *(or `field_operator`)* | **Farmer / Field Operator** | Plain, jargon-free operational language; immediate field actions (`irrigate`, `inspect valve`, `check sensor`); zero API/JSON terminology. |
| `agronomist` *(or `analyst`)* | **Agronomist / Coop Advisor** | Technical soil/crop/environmental metrics (`min`, `max`, `mean`, `median`, `std`), outlier/staleness diagnostics, and quantitative cross-plot deltas. |
| `regional_officer` *(or `city_officer`)* | **Regional Policy / Water Officer** | Basin-level water/environmental risk, service continuity, cross-region comparisons, and DS2 agreement/source accountability. |

### Supported Languages
- **EN** — English
- **EL** — Greek (Ελληνικά)
- **SL** — Slovenian (Slovenščina)
- **RO** — Romanian (Română)

---

## 3. Chatbot Reply Anatomy (Visual Aids & Structured Extras)

Every assistant turn in the chat UI renders **five coordinated layers** backed by a structured `POST /api/chat` response:

### A. Human-Readable Decision Narrative (`reply`)
- Persona-adapted, localized explanation answering the user's Precision Agriculture question directly from live normalized DS2 telemetry.

### B. Embedded Visual Aid #1 — Field / Sensor Geo-Map (`visuals.geo_map`)
- **Stack:** **Leaflet + OpenStreetMap tiles** (`react-leaflet` + `leaflet`) — zero API keys required.
- **Schema-Agnostic Coordinate Resolution:**
  1. **Primary (Auto-Detect):** Normalizer automatically scans flattened DS2 payloads for latitude/longitude column pairs (e.g., `lat`/`lon`, `latitude`/`longitude`, `location.lat`/`location.lng`, `geo.y`/`geo.x`). Each sensor/plot is plotted as a color-coded marker (`good` = emerald, `warning` = amber, `critical` = rose) with a click popup showing its latest readings and anomaly flags.
  2. **Fallback (Region Centroid + Station Cards):** When a DS2 offer has no lat/lon columns, the map pins the dataset's `region_centroid` (`[lat, lon]`) from `backend/config/datasets.json` and renders compact station/zone status cards beneath the map so the visual remains informative for *any* schema.

### C. Embedded Visual Aid #2 — Cross-Plot Comparison Matrix (`visuals.comparison_matrix`)
- Side-by-side visual delta bars comparing **two or more DS2 pilot zones** (or two time windows of the same offer via `fromTime`/`toTime`).
- Highlights shared numeric metrics, percentage/absolute deltas, record volumes, and data quality scores side by side.

### D. Actionable Field Checklist (`action_checklist`)
- Prioritized, urgency-tagged next steps tailored to the active persona:
  - `now` (Immediate action — e.g., inspect anomalous irrigation valve / dry plot)
  - `today` (Same-day operational follow-up — e.g., recalibrate stale sensor)
  - `monitor` (Routine observation — e.g., track soil moisture trend over next 24h)

### E. Suggested Follow-Up Chips & One-Click Export (`follow_up_prompts`, `export_payload`)
- **Suggested Follow-Up Questions:** 2–3 clickable contextual chips rendered below each assistant message to drill deeper (e.g., *"Inspect flagged sensor in Plot A"*, *"Compare against regional water grid"*, *"Check last 7 days"*).
- **One-Click Export:** Download button on every assistant reply exporting the narrative, KPIs, comparison matrix, and action checklist as a clean **Markdown / Print-to-PDF** or **CSV** field report.

*(Full DS2 Connector auditability—endpoints called, latency, pagination totals, data quality badges, and raw Table/JSON previews—remains live in the right-hand **Connector Tool Trace** panel.)*

---

## 4. Proposed `POST /api/chat` Response Extension

The existing `POST /api/chat` contract (`reply`, `language`, `persona`, `mode`, `tool_trace`) will be extended with optional, backwards-compatible structured fields:

```json
{
  "reply": "Soil moisture in Plot A dropped below optimal range while Station S-04 reports an irrigation flow spike...",
  "language": "en",
  "persona": "farmer",
  "mode": "gemini",
  "visuals": {
    "geo_map": {
      "coordinate_source": "detected_columns | region_centroid_fallback",
      "center": [39.639, 22.419],
      "zoom": 9,
      "markers": [
        {
          "id": "sensor-04",
          "label": "Station S-04 — Irrigation Flow Spike",
          "lat": 39.651,
          "lon": 22.432,
          "status": "warning",
          "metrics": { "soil_moisture_pct": 18.4, "irrigation_flow_lpm": 148.5 }
        }
      ],
      "fallback_zones": []
    },
    "comparison_matrix": {
      "title": "Cross-Pilot Comparison",
      "entities": ["pilot_agri_demo", "pilot_water_grid_demo"],
      "rows": [
        {
          "metric": "Data Quality Score",
          "values": { "pilot_agri_demo": 80, "pilot_water_grid_demo": 91 },
          "delta_label": "+11 pts"
        }
      ]
    }
  },
  "action_checklist": [
    {
      "urgency": "now",
      "title": "Inspect irrigation valve at Station S-04",
      "detail": "Flow rate spiked to 148.5 L/min (statistical outlier vs 13.2 L/min average)."
    },
    {
      "urgency": "today",
      "title": "Verify soil moisture sensor battery/wiring",
      "detail": "1 missing soil moisture reading detected in the latest batch."
    }
  ],
  "follow_up_prompts": [
    "Compare pilot_agri_demo with pilot_water_grid_demo",
    "Run a full data quality audit on pilot_agri_demo",
    "Translate this field briefing into Greek (EL)"
  ],
  "tool_trace": []
}
```

---

## 5. DS2 Data & Adaptability Strategy

- **100% Config-Driven Registry (`backend/config/datasets.json`):** No pilot names, crop types, or sensor field names are hardcoded.
- **DS2 Local Catalog Compatibility:**
  - Per-offer `endpoint_url` (or `endpoint_path`) + `auth_token_env` (verbatim `Authorization` header).
  - Bounded pagination (`page`, `pageSize` 100–200) and optional `fromTime`/`toTime` query filters.
  - Optional `region_centroid: [lat, lon]` per dataset entry for Geo-Map fallback when offers omit coordinates.
- **Offline Mock Mode (`USE_MOCK_DATA=true`):** Sample fixtures will include optional `lat`/`lon` fields on one fixture and omit them on another to verify both the auto-detected Geo-Map and the region-centroid fallback out of the box.

---

## 6. Planned Implementation Impact (By Team Role)

| Role | Owned Files | Planned Changes Once Approved |
|---|---|---|
| **Person 1 (Pipes / Data)** | `backend/config/datasets.json`, `backend/connector/client.py`, `backend/connector/normalizer.py`, `backend/fixtures/` | Add `region_centroid`, per-offer `endpoint_url`/`auth_token_env`, pagination/time params, and automatic `lat`/`lon` column detection in `normalizer.py`. |
| **Person 2 (Brain / AI)** | `backend/agent/tools.py`, `backend/agent/orchestrator.py`, `backend/main.py` | **Implemented (`din`):** Precision-Ag persona trio (+ legacy aliases), pagination/time params (`page`, `pageSize`, `fromTime`, `toTime`), pagination totals in `tool_trace`, Gemini timeout/fallback resilience, `GET /api/datasets/{id}/inspect`, and structured `visuals` (`geo_map`, `comparison_matrix`), `action_checklist`, and `follow_up_prompts` in both Gemini and `mock_agent` modes. |
| **Person 3 (Face / UI & Deploy)** | `frontend/package.json`, `frontend/src/components/`, `deploy/iridescence/` | Add `leaflet` + `react-leaflet`; rebrand UI to **Iridescence**; render inline `GeoMapCard`, `ComparisonMatrixCard`, `ActionChecklist`, clickable `FollowUpChips`, and `ExportReportButton` (Markdown/PDF + CSV) inside `ChatPanel.jsx`; package FluxCD `ds2modulebase4` Helm chart (`iridescence` / `iridescencecomponent1`). |
