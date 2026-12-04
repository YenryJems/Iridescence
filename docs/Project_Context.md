# Iridescence — Project Context: Precision Agriculture Decision Copilot

> **Status:** Core platform complete & live-connected across all 4 Greek DS2 Local Catalog offers (`USE_MOCK_DATA=false`). `backend/agent/` modularized, `-9999` sentinel & historical staleness fixes applied, and 14-prefecture Leaflet Geo-Map enabled.  
> **Hackathon Track:** DS2 IDT Hackathon (`ds2-eu/HackathonDS2`) — Adaptable AI Agent Module over DS2 Local Catalog Data Offers.

---

## 1. Product Vision
**Iridescence** is a multilingual **Precision Agriculture Decision Copilot** over the **DS2 Inter-Data Space Technology (IDT)** sandbox. It translates live, heterogeneous DS2 Local Catalog data offers into plain-language agricultural decisions backed by **inline visual aids**, **actionable field checklists**, and **full Connector auditability**.

### Core Decisions Supported
1. **Irrigation & Water Optimization:** Detect soil moisture tension (`WATERMARK`), evapotranspiration (`EVAPOTRANSPIRATION`), and seasonal irrigation allocation gaps.
2. **Crop & Soil Stress Diagnostics:** Track `SOILTEMP`, `AIRTEMP`, `AIRHUMID`, `LEAFWET`, and `SOLARRADIATION` alongside historical crop yields (`kg/stremma`).
3. **Anomaly & Sensor Health Alerts:** Clean `-9999` sentinels, flag missing/outlier readings, and distinguish live telemetry freshness from historical 2020–2025 archives.
4. **Cross-Domain Environmental Context:** Correlate farm telemetry with regional Greek air quality (`PM10`, `PM2.5`, `O3`, `NO2`).

---

## 2. Live Registered DS2 Offers (`backend/config/datasets.json`)
All 4 offers are provided by **`UTH` / Agronit** via the DS2 Data Plane (tokens stored strictly in gitignored `backend/.env`):

| Registry ID | Offer Name | Type | Coverage |
|---|---|---|---|
| `agronit_greek_soil_weather` | Greek Soil & Weather Sensor Data | `live` | 262 fields, 14 Greek prefectures (18 metrics, `limit`/`offset`) |
| `agronit_greek_crop_yield` | Greek Crop Yield Data | `historical` | 264 fields, 2020–2025 (crop, varieties, `yieldKgPerStremma`) |
| `agronit_greek_irrigation` | Greek Irrigation Data | `historical` | 264 fields, 2020–2025 (1,584 seasons / 7,260 events, `m3`, `efficiency`) |
| `agronit_greek_air_quality` | Greek Air Quality Data V2 | `historical` | 10 Greek stations, 2021–2025 (`PM10`, `PM2.5`, `O3`, `NO2`, `page`) |

*(Soil & Weather, Crop Yield, and Irrigation share `fieldId` / `fieldUuid` across the same Greek plots.)*

---

## 3. Personas, Languages & 5-Layer Reply UX
- **Personas:** `farmer` (*Farmer / Field Operator*), `agronomist` (*Agronomist / Coop Advisor*), `regional_officer` (*Regional Policy / Water Officer*) — with legacy aliases (`field_operator`, `analyst`, `city_officer`) supported.
- **Languages:** **EN** (English), **EL** (Ελληνικά), **SL** (Slovenščina), **RO** (Română).
- **Every Assistant Reply Includes:**
  1. **Localized Narrative (`reply`):** Plain-language decision guidance adapted to persona & language.
  2. **Field / Sensor Geo-Map (`visuals.geo_map`):** Leaflet + OpenStreetMap (zero API keys) plotting auto-detected `lat`/`lon`, **14 Greek prefecture centroids** from `meta.sources`, or `region_centroid` fallback cards.
  3. **Cross-Plot Comparison Matrix (`visuals.comparison_matrix`):** Side-by-side delta bars comparing 2+ DS2 offers.
  4. **Actionable Field Checklist (`action_checklist`):** Urgency-tagged (`now` / `today` / `monitor`) next steps.
  5. **Follow-Up Chips (`follow_up_prompts`) & One-Click Export:** Contextual drill-down chips + Markdown/PDF/CSV field report export, paired with the live **Connector Tool Trace** panel.

---

## 4. Authoritative Documentation Map (Zero Duplication)
- **System Architecture & API Contracts:** [ARCHITECTURE.md](ARCHITECTURE.md)
- **UI Design & Layout Spec:** [UI_context.md](UI_context.md)
- **DS2 Local Catalog & Portal Walkthrough:** [DS2_CATALOG_AND_PORTAL_GUIDE.md](DS2_CATALOG_AND_PORTAL_GUIDE.md)
- **Team Roles & File Ownership:** [ROLES.md](ROLES.md)
- **Hackathon Rules & Constraints:** [DS2_HACKATHON_RULES.md](DS2_HACKATHON_RULES.md)
- **Git & PR Workflow:** [GIT_WORKFLOW.md](GIT_WORKFLOW.md)
- **4-Minute Demo Script:** [DEMO_SCRIPT.md](DEMO_SCRIPT.md)
- **Master Hackathon Plan & Checklist:** [hacka context/PROJECT_PLAN.md](../hacka%20context/PROJECT_PLAN.md) & [hacka context/DELIVERABLES_CHECKLIST.md](../hacka%20context/DELIVERABLES_CHECKLIST.md)
