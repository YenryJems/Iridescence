# Iridescence — UI Context & Frontend Architecture

> **Scope:** Frontend implementation (`frontend/`) for the **Iridescence** Precision Agriculture Decision Workspace over DS2 Local Catalog Data Offers.  
> **Related Docs:** [Project_Context.md](Project_Context.md) · [ARCHITECTURE.md](ARCHITECTURE.md) · [DS2_HACKATHON_RULES.md](DS2_HACKATHON_RULES.md)

---

## 1. Visual System — Minimalist Daylight Precision Ag

The interface uses a clean, daylight-readable Gemini-inspired layout with a **white + forest-emerald** palette:

| Token / Role | Value | Usage |
|---|---|---|
| Page Canvas | `#FFFFFF` | Main chat & farm workspace with subtle `.iridescence-ambient-glow` on the welcome hero |
| Flush Sidebar Surface | `#F4F7F5` | Collapsible left navigation rail, mobile drawer, and soft suggestion hovers |
| User Message Bubble | `#EBF4EE` | Soft-sage right-aligned user prompt pills |
| Hairline Border | `#E3EAE5` / `#DCE5DE` | Whisper-quiet `1px` borders across panels, composer pill, and cards |
| Primary Forest Green | `#14532D` / `#15803D` | Primary CTAs (`Send`, `BrandLogo` mark, active highlights) |
| Chlorophyll Emerald | `#16A34A` | Live status indicator, focus rings, ambient radial glow |
| Soft Active Tint | `#E3F1E8` / `#E8F5EC` | Active sidebar nav pill, selected source button, follow-up hovers |
| Ink Hierarchy | `#0F1F16` / `#42584B` / `#5B7063` | Primary, secondary, and muted metadata text |
| Semantic Status | Emerald / Amber `#B45309` / Rose `#BE123C` | Strictly reserved for field health pills, Geo-Map markers, and checklist urgency (`now`, `today`, `monitor`) |

- **Typography:** `Figtree` (UI & editorial replies) and `JetBrains Mono` (`tabular-nums` for audit traces, endpoints, and JSON).

---

## 2. Screen Architecture (Chat-First + Progressive Disclosure)

1. **Ask Iridescence — Chat-First Landing & Editorial Thread** (`ChatWorkspace.jsx`)
   - **Welcome State:** Centered `BrandLogo` mark, localized greeting (`How can I help on the farm today?`), single pill-shaped composer (text + voice mic + send), and 3–4 plain-language suggestion rows generated dynamically from connected DS2 sources (`buildDynamicFarmSuggestions` in `utils/i18n.js`).
   - **Active Thread:** Borderless editorial assistant replies on `#FFFFFF` displaying formatted narrative (`formatMarkdownLite.jsx`), inline charts (`InlineChartCard.jsx`), interactive maps (`GeoMapCard.jsx`), comparison matrices (`ComparisonMatrixCard.jsx`), interactive checklists (`ActionChecklist.jsx`), and clickable follow-up chips.
   - **Quiet Audit Footer:** Each reply provides a ghost **Export** menu (`ExportReportMenu.jsx`) and an optional **View sources (N)** button that opens the slide-over audit drawer on demand (never auto-opened).
2. **My Farm — Simplified Map & Field Status View** (`FieldOverviewView.jsx`)
   - Performs a single bounded inspection scan on app load (`GET /api/datasets/{id}/inspect?page=1&pageSize=25` for up to 4 offers) and caches results across view switches, with an explicit **Refresh** button.
   - Displays a full-width interactive **Field map** (`GeoMapCard.jsx`) and a 2-column **Field status** grid with plain status pills (`Looks good`, `Needs check`, `Needs attention`) and one-click **Ask about this** buttons.
3. **On-Demand DS2 Data Sources & Audit Tools** (`DataOffersView.jsx` + `ToolTracePanel.jsx`)
   - **Data sources (`N`) Modal:** Opened from the quiet sidebar footer button; preserves searchable, domain-filterable DS2 Local Catalog offer cards, multi-select comparison, and the Direct Dataset Inspector modal (`Table | JSON`, pagination, `fromTime`/`toTime` filters).
   - **Sources & Data Audit Drawer (`ToolTracePanel.jsx`):** Opened on demand from **View sources** under an assistant reply; surfaces `RawVsCleanCard.jsx`, DS2 endpoint metadata, latency, data quality scores/flags, and normalized `Table | JSON` previews.

---

## 3. Flush Shell & Navigation

- **`FloatingSidebar.jsx`:** Flush collapsible left sidebar on desktop (`260px` expanded / `64px` icon rail) and slide-over drawer on mobile. Holds `BrandLogo` (inline SVG mark), **New chat** pill, **My Farm** navigation (with amber alert dot when issues exist), `localStorage`-persisted **Recent** chats (`iridescence_sessions_v1`), and the quiet **Data sources (`N`)** + refresh footer.
- **Minimal Top Strip (`App.jsx`):** Replaces the legacy boxed header bar with a clean top row containing only the mobile drawer button, view title when on **My Farm**, and a floating **Language** selector (`EN`, `EL`, `SL`, `RO`).

---

## 4. Backend Contract Compatibility & Adaptive General Persona

- **Zero Hardcoded Pilot Data:** All offers, dynamic suggestions, map markers, and derived visuals come from `GET /api/datasets` and `POST /api/chat`.
- **Adaptive `general` Persona:** The frontend omits the persona selector and sends `persona: "general"` to `POST /api/chat` (`backend/main.py`, `backend/agent/orchestrator.py`), delivering plain, jargon-free guidance by default while preserving backwards compatibility with legacy persona keys (`farmer`, `field_operator`, `agronomist`, `analyst`, `regional_officer`, `city_officer`).
- **UI Preview Mode (`utils/previewFallback.js`):** When the FastAPI backend is offline, the subtle banner offers **Preview UI with Sample Data** using generic synthetic offers (`sample_offer_a`, `sample_offer_b`, `sample_offer_c`).

---

## 5. Component & Utility Map

| File | Responsibility |
|---|---|
| `frontend/src/App.jsx` | Flush app shell, chat-first routing, cached bounded inspection, `localStorage` session persistence, on-demand Sources modal & Audit drawer |
| `frontend/src/components/BrandLogo.jsx` | Inline SVG leaf-drop brand mark |
| `frontend/src/components/FloatingSidebar.jsx` | Flush collapsible sidebar (`New chat`, `My Farm`, `Recent`, `Data sources` footer) |
| `frontend/src/components/ChatWorkspace.jsx` | Centered Gemini-style welcome hero, pill composer with voice input, borderless editorial thread |
| `frontend/src/components/FieldOverviewView.jsx` | Simplified `My Farm` full-width map and `Field status` cards |
| `frontend/src/components/GeoMapCard.jsx` | Leaflet + OpenStreetMap marker & centroid fallback map |
| `frontend/src/components/ComparisonMatrixCard.jsx` | Cross-offer comparison table and proportional delta bars |
| `frontend/src/components/InlineChartCard.jsx` | Inline chart visualizations for numeric breakdowns |
| `frontend/src/components/ActionChecklist.jsx` | Urgency-tagged interactive field checklist |
| `frontend/src/components/ExportReportMenu.jsx` | Ghost Markdown, CSV, and Print/PDF export menu |
| `frontend/src/components/RawVsCleanCard.jsx` | Clean View vs. Raw DS2 JSON preview (rendered inside the audit drawer) |
| `frontend/src/components/ToolTracePanel.jsx` | On-demand `Sources & Data Audit` slide-over drawer |
| `frontend/src/components/DataOffersView.jsx` | On-demand DS2 Data Sources modal, multi-offer compare, and Direct Dataset Inspector |
| `frontend/src/utils/i18n.js` | EN / EL / SL / RO UI strings, `LANGUAGE_OPTIONS`, and `buildDynamicFarmSuggestions` |
| `frontend/src/utils/deriveReplyExtras.js` | Structured visuals, `buildOverviewGeoMap`, and schema-agnostic `tool_trace` fallback enrichment |
| `frontend/src/utils/exportReport.js` | Client-side Markdown, CSV, and print-to-PDF generators |
| `frontend/src/utils/formatMarkdownLite.jsx` | XSS-safe Markdown formatter for assistant replies |
| `frontend/src/utils/previewFallback.js` | Generic synthetic preview data (chat & inspect) for backend-offline UI testing |
