# Iridescence — UI Context & Frontend Architecture

> **Scope:** Frontend implementation (`frontend/`) for the **Iridescence** Precision Agriculture Decision Workspace over DS2 Local Catalog Data Offers.  
> **Related Docs:** [Project_Context.md](Project_Context.md) · [ARCHITECTURE.md](ARCHITECTURE.md) · [DS2_HACKATHON_RULES.md](DS2_HACKATHON_RULES.md)

---

## 1. Visual System — Crisp Agronomic Utility

The interface is designed for daylight readability and high-density telemetry scanning using a **white + green** palette:

| Token / Role | Value | Usage |
|---|---|---|
| Page Canvas | `#F3F6F3` | Mist-white background separating floating white panels |
| Floating Surface | `#FFFFFF` | Sidebar, Top Control Strip, Chat Workspace, Tool Trace Inspector, Offer cards |
| Inset / Hover Surface | `#F7FAF7` / `#EEF4EF` | Subtle table headers, preview cards, hover states |
| Hairline Border | `#DCE5DE` | `1px` crisp borders across all floating containers and cards |
| Primary Forest Green | `#14532D` / `#15803D` | User bubbles, primary CTAs (`New Chat`, `Send`, `Summarize`) |
| Chlorophyll Emerald | `#16A34A` | Live status indicator, focus rings, active selection |
| Soft Active Tint | `#E8F5EC` (border `#C6E7D0`) | Active sidebar nav pill, selected trace button, delta pills |
| Ink Hierarchy | `#0F1F16` / `#42584B` / `#5B7063` | Primary, secondary, and muted metadata text |
| Semantic Status | Emerald / Amber `#B45309` / Rose `#BE123C` | Strictly reserved for Data Quality scores, Geo-Map markers, and checklist urgency (`now`, `today`, `monitor`) |

- **Typography:** `Figtree` (UI & headings) and `JetBrains Mono` (`tabular-nums` for telemetry, endpoints, and JSON).

---

## 2. Screen Architecture (3 Main Views)

1. **Field Overview — Map-First Landing Command** (`FieldOverviewView.jsx`)
   - Default landing view tailored for farmers, agronomists, and regional officers, localized dynamically across **EN**, **EL**, **SL**, and **RO** (`utils/i18n.js`).
   - Performs a single bounded inspection scan on load (`GET /api/datasets/{id}/inspect?page=1&pageSize=25` for up to 4 offers) and caches results across tab switches (never re-polling DS2 automatically), with an explicit **Refresh Field Data** button.
   - Displays a unified **Field & Station Geo-Map** (`GeoMapCard.jsx` via `buildOverviewGeoMap`), side-by-side **Priority Field Alerts** with one-click chat drill-down, a scannable **Connected Field Sources** ledger (health score, auto-detected top numeric readings, **Ask**, and **Inspect**), and an inline quick-ask bar.
2. **Ask Iridescence — Decision Thread & Welcome State** (`ChatWorkspace.jsx` + `ToolTracePanel.jsx`)
   - Empty state surfaces farmer-friendly dynamic quick prompts and connected DS2 offer cards.
   - Active threads render each assistant response as a coordinated decision card:
     - **Narrative** (`formatMarkdownLite.jsx`)
     - **Field & Station Geo-Map** (`GeoMapCard.jsx` using Leaflet + OpenStreetMap tiles; auto-detects `lat`/`lon` columns or falls back to `region_centroid` + zone cards)
     - **Cross-Offer Comparison Matrix** (`ComparisonMatrixCard.jsx`)
     - **Field Action Checklist** (`ActionChecklist.jsx` with interactive check-off state)
     - **Export & Audit Footer** (`ExportReportMenu.jsx` for Markdown, CSV, and Print/PDF + clickable `N tool calls` inspector button)
     - **Follow-Up Prompt Chips**
   - **Context-Aware Floating Right Panel (`ToolTracePanel.jsx`):** Automatically opens beside the thread when a response includes `tool_trace` entries (and can be toggled anytime from `TopControlStrip.jsx`). Displays endpoint URLs, latency, pagination metadata, Data Quality scores/flags, and a **Table | JSON** toggle.
3. **DS2 Data Offers Catalog & Direct Inspector** (`DataOffersView.jsx`)
   - Searchable, domain-filterable grid populated dynamically from `GET /api/datasets`.
   - Supports multi-select comparison (`Compare N Selected in Iridescence`), one-click **Summarize** / **Quality** actions, and a **Direct Dataset Inspector** modal powered by `GET /api/datasets/{id}/inspect` (Table/JSON toggle, `page`/`pageSize` pagination, `fromTime`/`toTime` filters, and live Data Quality flags).

---

## 3. Floating Shell & Navigation

- **`FloatingSidebar.jsx`:** Detached floating sidebar on desktop (collapsible between `264px` expanded and `68px` icon rail) and slide-over drawer on mobile. Holds the shared `BrandLogo` (automatically renders `frontend/public/logo.png` when present, falling back cleanly to the SVG leaf-drop mark), **New Chat** button, localized view navigation (**Field Overview** with live alert badge, **Ask Iridescence**, **DS2 Data Offers** with live count), `localStorage`-persisted **Recent Sessions** (`iridescence_sessions_v1`), and live DS2 sandbox status.
- **`TopControlStrip.jsx`:** Floating top control bar containing the mobile menu button, localized active view title, **Live DS2 / Mock Mode / UI Preview** status pill, **Persona** selector, **Language** selector (`EN`, `EL`, `SL`, `RO`), and **Tool Trace** toggle.

---

## 4. Backend Contract Compatibility & Offline Preview

- **Zero Hardcoded Pilot Data:** No pilot names, crop types, sensor field names, or endpoint URLs are hardcoded in `frontend/src/`. All offers, filters, quick prompts, and derived visuals come from `GET /api/datasets` and `POST /api/chat`.
- **Persona Mapping:** The UI displays Precision-Ag labels while sending backend-compatible keys to `POST /api/chat` (`backend/main.py`):
  - `field_operator` → *Farmer / Field Operator*
  - `analyst` → *Agronomist / Coop Advisor*
  - `city_officer` → *Regional Policy / Water Officer*
- **Structured Visuals + Tool-Trace Fallback (`utils/deriveReplyExtras.js`):** Renders backend `visuals.geo_map`, `visuals.comparison_matrix`, `action_checklist`, and `follow_up_prompts` when present, and derives schema-agnostic fallbacks from `tool_trace` and `datasets` when omitted.
- **UI Preview Mode (`utils/previewFallback.js`):** When the FastAPI backend is offline, the connection warning banner offers a **Preview UI with Sample Data** button using generic synthetic offers (`sample_offer_a`, `sample_offer_b`, `sample_offer_c`). Clicking **Retry** or refreshing restores live `/api/*` requests.

---

## 5. Component & Utility Map

| File | Responsibility |
|---|---|
| `frontend/src/App.jsx` | Shell state, cached bounded overview inspection, `localStorage` session persistence, API bootstrap, preview fallback toggle |
| `frontend/src/components/BrandLogo.jsx` | Shared brand mark loading `/logo.png` with inline SVG fallback |
| `frontend/src/components/FieldOverviewView.jsx` | Map-first farmer landing dashboard (unified Geo-Map, priority alerts, sources ledger, quick-ask bar) |
| `frontend/src/components/FloatingSidebar.jsx` | Collapsible floating sidebar, localized nav, alert badge, session list, DS2 health status |
| `frontend/src/components/TopControlStrip.jsx` | Localized view heading, Live/Mock/Preview pill, Persona/Language selectors, Tool Trace toggle |
| `frontend/src/components/ChatWorkspace.jsx` | Welcome screen, active decision thread, composer |
| `frontend/src/components/GeoMapCard.jsx` | Leaflet + OpenStreetMap marker & centroid fallback map |
| `frontend/src/components/ComparisonMatrixCard.jsx` | Cross-offer comparison table and proportional delta bars |
| `frontend/src/components/ActionChecklist.jsx` | Urgency-tagged interactive field checklist |
| `frontend/src/components/ExportReportMenu.jsx` | Markdown, CSV, and Print/PDF export menu |
| `frontend/src/components/ToolTracePanel.jsx` | Floating DS2 Connector audit panel (Quality, Pagination, Table/JSON) |
| `frontend/src/components/DataOffersView.jsx` | Searchable DS2 Data Offers catalog, multi-offer comparison, and Direct Dataset Inspector modal |
| `frontend/src/utils/i18n.js` | EN / EL / SL / RO UI chrome strings and persona-tailored overview prompt builders |
| `frontend/src/utils/deriveReplyExtras.js` | Structured visuals, `buildOverviewGeoMap`, and schema-agnostic `tool_trace` fallback enrichment |
| `frontend/src/utils/exportReport.js` | Client-side Markdown, CSV, and print-to-PDF generators |
| `frontend/src/utils/formatMarkdownLite.jsx` | XSS-safe Markdown formatter for assistant replies |
| `frontend/src/utils/previewFallback.js` | Generic synthetic preview data (chat & inspect) for backend-offline UI testing |
