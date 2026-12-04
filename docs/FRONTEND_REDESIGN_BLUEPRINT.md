# Iridescence — Project Summary & Frontend Redesign Blueprint

> **Purpose:** Clean, layout-agnostic product summary and page specification for redesigning the **Iridescence** frontend around the new brand logo and visual identity.

---

## 1. Project Summary

**Iridescence** is a config-driven, multilingual **Precision Agriculture AI Decision Copilot** built on top of the **DS2 Inter-Data Space Technology (IDT)** Local Catalog.

### Problem Solved
Raw DS2 agricultural and environmental datasets are fragmented across providers, heavily paginated (up to 280,000+ rows), filled with cryptic keys/local units (`stremma`, Greek uppercase crop names, internal DB IDs), and often contain missing or stale sensor readings. **Iridescence** automatically ingests, sanitizes, audits, and translates these feeds into **human-readable, decision-ready insights** with full DS2 provenance and privacy guardrails.

### Live Connected Data Offers (100% Config-Driven via `backend/config/datasets.json`)
| # | Dataset Name | Coverage | Domain | Key Signals |
|---|---|---|---|---|
| 1 | **Greek Soil & Weather Sensor Data** (UTH / Agronit) | 262 fields, 14 prefectures (hourly telemetry) | Agriculture | Soil moisture tension (`WATERMARK`), `SOILTEMP`, `AIRTEMP`, `AIRHUMID`, `RAINMM`, `LEAFWET`, `SOLARRADIATION`, `EVAPOTRANSPIRATION` |
| 2 | **Greek Crop Yield Data** (UTH / Agronit) | 264 fields (2020–2025, 1,584 rows) | Agriculture | Crop types & varieties, field area (`stremma` → hectares/m²), `yieldKg`, `yieldKgPerStremma`, `areaDiscrepancy` |
| 3 | **Greek Irrigation Data** (UTH / Agronit) | 264 fields (2020–2025, 7,260 events) | Water | Seasonal water volumes (`m³`), irrigation efficiency (`%`), `ET₀` totals, season schedules |
| 4 | **Greek Air Quality Data V2** (UTH / Agronit) | 10 stations (2021–2025, 280,560 rows) | Environment | Hourly `PM2.5`, `PM10`, `O₃`, `NO₂` (farm-worker & public health risk) |

> **Hackathon Rule:** The frontend must remain **100% config-driven** — never hardcode dataset names, crop types, field keys, or endpoint URLs. Populate all cards, filters, and starter prompts dynamically from `GET /api/datasets`.

### Personas & Languages
- **3 Personas:**
  - `farmer` *(alias `field_operator`)* — Short, plain-language, jargon-free operational advice (stale-data safe).
  - `agronomist` *(alias `analyst`)* — Full statistical precision (`min`, `max`, `mean`, `median`, `std`), group-by breakdowns, and anomaly audits.
  - `regional_officer` *(alias `city_officer`)* — Basin-level water/environmental risk, farm-worker health advisories, and DS2 agreement accountability.
- **4 Languages:** English (`en`), Greek (`el`), Slovenian (`sl`), Romanian (`ro`).

### Available Backend APIs (FastAPI on Port `8000`)
| Endpoint | Purpose | Key Response Fields |
|---|---|---|
| `GET /api/health` | Live status & capability check | `status`, `use_mock_data`, `llm_configured`, `dataset_count`, `supported_languages`, `supported_personas` |
| `GET /api/datasets` | Dynamic DS2 offer registry | `datasets[]` (`id`, `name`, `region`, `region_centroid`, `domain`, `description`, `agreement_id`), `count` |
| `GET /api/datasets/{id}/inspect` | One-click clean data inspector (no chat needed); supports `page`, `pageSize`, `fromTime`, `toTime` | `record_count`, `columns`, `numeric_stats`, `sample_rows` (sanitized), `quality`, `pagination`, `tool_trace` |
| `POST /api/chat` | Multilingual Precision-Ag AI Copilot | `reply`, `mode`, `persona`, `language`, `visuals.geo_map`, `visuals.comparison_matrix`, `action_checklist`, `follow_up_prompts`, `tool_trace` |

---

## 2. All Pages & Views Needed for the Frontend Redesign

### Global App Shell (Persistent Across All Pages)
- **Brand Identity:** New **Iridescence** logo, brand mark, and custom theme derived from the logo palette.
- **Primary Navigation:** Switch between Copilot, Data Offers, (optional) Regional Map, plus **New Chat** and `localStorage`-persisted **Chat History**.
- **Global Controls:**
  - **Persona Selector** (`Farmer` / `Agronomist` / `Regional Officer`)
  - **Language Selector** (`EN` / `EL` / `SL` / `RO`)
  - **Live Status Indicator** (`GET /api/health` — shows Live DS2 / Gemini connection status + dataset count)
  - **Tool Trace Toggle** (opens the Governance / Audit Drawer for the active thread)

---

### Page 1 — Copilot Home & Decision Workspace (`/`) *(Primary Hero Page)*
- **Welcome / Empty State:**
  - Brand hero showcasing the new **Iridescence** logo and concise value proposition.
  - Dynamic **Connected DS2 Offers** strip (populated from `GET /api/datasets`).
  - **3–4 Clickable Starter Prompts** covering simple farmer questions, technical breakdowns, quality audits, and cross-dataset comparisons.
- **Active Decision Thread:**
  Each AI response renders as a coordinated decision card (not plain text):
  1. **Formatted Narrative (`reply`):** Bottom Line + crisp KPI bullets + Markdown tables (plain Unicode units, no raw LaTeX).
  2. **Field & Station Geo-Map (`visuals.geo_map`):** Interactive Leaflet + OpenStreetMap map plotting detected `lat`/`lon` markers or `region_centroid` fallback cards, color-coded by health (`good` / `warning` / `critical`).
  3. **Cross-Dataset Comparison Matrix (`visuals.comparison_matrix`):** Side-by-side table/bars comparing Quality Score, Records Analyzed, and shared numeric metrics with deltas.
  4. **Interactive Action Checklist (`action_checklist`):** Prioritized tasks with urgency badges (`now`, `today`, `monitor`) and check-off state.
  5. **Localized Follow-Up Chips (`follow_up_prompts`):** 2–3 clickable next questions in the active language using human-readable dataset names.
  6. **Export & Provenance Footer:** One-click export (**Markdown**, **CSV**, **Print/PDF**) + clickable **Tool Trace (`N` calls)** audit button.

---

### Page 2 — DS2 Data Offers Catalog (`/offers`)
- Search bar + dynamic domain filter pills (`All`, `Agriculture`, `Water`, `Environment`, etc. derived from `GET /api/datasets`).
- Responsive card grid displaying each offer's name, region, domain, description, and live status.
- **Multi-Select Comparison Bar:** Select 2–4 offers and click **Compare Selected in Copilot** to launch a multi-dataset comparison in Page 1.
- **Per-Card Quick Actions:**
  - **Inspect Clean Data** → opens Page 3 (`GET /api/datasets/{id}/inspect`)
  - **Summarize** → sends a summarize prompt to Copilot
  - **Quality Audit** → sends a full data-health audit prompt to Copilot

---

### Page 3 — Clean Dataset Inspector (`/offers/:id` or Detail Modal)
- Powered directly by `GET /api/datasets/{id}/inspect` (lets users explore cleaned, sanitized data without typing a chat prompt).
- **Components:**
  - **Data Quality Health Card:** Score (`0–100`), status badge (`Healthy` / `Warning` / `Critical`), and exact missing, stale, and outlier flags.
  - **Numeric Stats Summary:** Compact KPI cards (`min`, `max`, `mean`, `median`, `std`) for numeric columns.
  - **Clean Table | Sanitized JSON Toggle:** Displays sanitized `sample_rows` (tokens, secrets, internal DB IDs, and PII automatically stripped/masked by backend).
  - **Pagination & Time Filter Controls:** `page`, `pageSize`, `fromTime`, `toTime` inputs + coverage badge (e.g., *"Showing 100 of 37,724 records"*).

---

### Page 4 — Data Provenance & Tool Trace Drawer *(Slide-Over Panel)*
- Accessible from any AI message or top control bar to prove **DS2 data governance and auditability**:
  - Lists every backend tool executed (`analyze_dataset`, `compare_datasets`, `check_data_quality`, `fetch_dataset`).
  - Displays execution latency (`ms`), `live` vs `mock` badge, DS2 Agreement ID, pagination totals, quality flags, and a **Table | JSON** preview.
  - Strictly excludes secrets, tokens, and internal DB credentials.

---

### Page 5 *(Optional Bonus)* — Regional Field & Station Map (`/map`)
- Full-screen interactive Leaflet + OpenStreetMap view plotting all connected DS2 datasets/regions color-coded by health score.
- Clicking any pin opens a quick popover with dataset metadata and a one-click **"Ask Iridescence about this region"** action.

---

## 3. Redesign Checklist (Logo-Driven)
- [ ] Extract primary, accent, surface, and ink colors from the new **Iridescence** logo while preserving clear semantic colors (Emerald = Healthy, Amber = Warning, Rose = Critical).
- [ ] Preserve daylight readability and crisp `tabular-nums` alignment for telemetry tables and metrics.
- [ ] Keep zero hardcoded dataset names or schemas so the UI adapts automatically to any `datasets.json` update.
- [ ] Ensure responsive layout works cleanly on desktop (for the 4-minute demo video) and mobile/tablet (for field operators).
