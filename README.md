# Iridescence — Precision Agriculture AI Decision Copilot (DS2 IDT)

**Iridescence** is a multilingual, schema-agnostic Precision Agriculture AI decision copilot built on top of the **DS2 Inter-Data Space Technology (IDT)** Local Catalog. It turns live, fragmented agricultural, irrigation, crop-yield, and environmental sensor offers from European Data Spaces into plain-language guidance, interactive field maps, data-quality audits, and visual analytics — with zero SQL, zero hardcoded schemas, and full connector transparency.

![Iridescence Interactive Field Map](docs/images/field-map.png)

---

## Why Iridescence?

Farmers, agronomists, and regional water officers often face raw IoT payloads with cryptic sensor codes (`WATERMARK`, `ET0`, `SOILTEMP`), missing/offline sentinel readings (`-9999`), inconsistent regional units (`stremma`, `kg/stremma`), and separate data-space endpoints.

**Iridescence** bridges that gap as a **Tier 2 DS2 Agent Module**:
- **Plain-Language Farmer Guidance:** Translates sensor moisture tension, rainfall, yield, and air-quality telemetry into clear, actionable advice (no raw JSON or sensor jargon unless requested), with modern international units (`ha`/`acres`, `tons/ha`, `liters`/`m³`, `O₃`, `NO₂`).
- **Interactive Field Map (`Leaflet` + Esri World Street Map):** Visualizes 560+ Greek agricultural fields with live water-status pins (**Moist / Getting dry / Water now / No recent data**), multi-select **Prefecture** & **Crop** filters, time-window toggles (`Last 24h`, `3 days`, `7 days`), and switchable map layers.
- **Ask Iridescence AI Copilot:** Powered by Gemini function calling (`gemini-3.5-flash-lite` with automatic model & API-key failover) and deterministic offline fallback. Automatically renders **Quick Metrics KPI strips**, **Top Ranked field cards**, **interactive analytics charts**, **Raw vs. Clean data previews**, and **pre-filtered inline Field Maps** right inside the chat.
- **Full Multilingual Support (`EN`, `EL`, `SL`, `RO`):** Switches the entire UI, field map controls, and AI copilot responses across **English**, **Greek (`Ελληνικά`)**, **Slovenian (`Slovenščina`)**, and **Romanian (`Română`)**.
- **Dynamic Data Space Onboarding:** Reads every connected offer dynamically from [`backend/config/datasets.json`](backend/config/datasets.json) and supports adding new DS2 data offers live from the UI via **`+ Add source`** (`POST /api/datasets`) without writing code or committing tokens.
- **Schema-Agnostic Quality & Sentinel Cleaning:** Automatically flattens nested payloads, strips `-9999` offline sentinels, distinguishes live vs. historical datasets, and scores data health before answering.

---

## Screenshots

### 1. Ask Iridescence — Plain-Language Copilot with KPIs & Inline Field Map
![Ask Iridescence Chat Copilot](docs/images/chat-copilot.png)

### 2. Connected Farm & Environmental Data Sources (Live DS2 Local Catalog Offers)
![Connected DS2 Data Sources](docs/images/data-sources.png)

---

## System Architecture (DS2 Tier 2 Module)

```mermaid
flowchart LR
    U["Farmer / Agronomist / Officer\n(EN · EL · SL · RO)"] --> FE["React + Vite + Leaflet SPA\n(Field Map · Chat · Data Sources)"]
    FE -->|"/api/chat · /api/datasets · /api/fields"| BE["FastAPI Backend (:8000)"]
    BE --> AG["Gemini Function-Calling Agent\n(Primary + Fallback Key & Model Failover)"]
    AG --> TOOLS["Dynamic DS2 Tools\n(list · fetch · analyze · compare · quality)"]
    TOOLS --> NORM["Schema-Agnostic Normalizer\n(Flattening · -9999 Cleaning · Quality Score)"]
    NORM --> CONN["Async DS2 Connector Client\n(Bounded Pagination · Verbatim Auth Token)"]
    CONN --> DS2["Live DS2 Local Catalog Offers\n(UTH / Agronit Greek Data Space)"]
```

---

## Connected Live DS2 Data Offers

All 4 offers are live **UTH / Agronit** Greek Precision Agriculture & Environmental datasets acquired through the DS2 Local Catalog (`backend/config/datasets.json`), queried with bounded pagination (`limit=100` / `page=1`) and per-offer `Authorization` tokens stored strictly in gitignored environment variables:

| Dataset ID | Offer Name | Domain | Pagination | Scope |
|---|---|---|---|---|
| `agronit_greek_soil_weather` | Greek Soil & Weather Sensor Data (UTH / Agronit) | `agriculture` | `limit_offset` (`limit=100`) | Hourly soil & weather telemetry across 14 Greek prefectures |
| `agronit_greek_crop_yield` | Greek Crop Yield Data (UTH / Agronit) | `agriculture` | `limit_offset` (`limit=100`) | Annual crop yield records across 264 fields (2020–2025) |
| `agronit_greek_irrigation` | Greek Irrigation Data (UTH / Agronit) | `water` | `limit_offset` (`limit=100`) | Seasonal irrigation planning & 7,260 dated events (2020–2025) |
| `agronit_greek_air_quality` | Greek Air Quality Data V2 (UTH / Agronit) | `environment` | `page_size` (`page=1`) | Hourly PM10, PM2.5, O₃, NO₂ across 10 Greek stations (280k+ rows) |

> **Dynamic Onboarding:** Click **Data Sources → `+ Add source`** (or call `POST /api/datasets`) to connect any additional DS2 Local Catalog offer on the fly. Authorization tokens are kept strictly in process memory (`os.environ`) and never persisted to `datasets.json` or Git.

---

## Quickstart (Local Development)

### Prerequisites
- Python `3.11+`
- Node.js `20+`
- A Gemini API key (optional — deterministic fallback mode works without one) and DS2 Local Catalog offer tokens (optional — set `USE_MOCK_DATA=true` for offline demo mode)

### 1. Configure Environment
```bash
cp backend/.env.example backend/.env
```
Edit `backend/.env` and set your keys (`GEMINI_API_KEY`, optional `GEMINI_FALLBACK_API_KEY`, and the four `DS2_TOKEN_GREEK_*` offer tokens). For offline demo mode without tokens, set `USE_MOCK_DATA=true`.

### 2. Start the FastAPI Backend
From the repository root:
```bash
python -m venv backend/.venv
# Windows PowerShell:
backend\.venv\Scripts\Activate.ps1
# Linux / macOS:
# source backend/.venv/bin/activate

pip install -r backend/requirements.txt
uvicorn backend.main:app --reload --port 8000
```

### 3. Start the React + Vite Frontend
In a second terminal:
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` (Vite automatically proxies `/api/*` to `http://127.0.0.1:8000`).

---

## Single-Container Docker & DS2 CONT Bonus Deployment

Iridescence packages both the compiled React SPA and FastAPI backend into a single container listening on port `8000` (`.dockerignore` guarantees `.env`, `.venv`, and `node_modules` are never baked into the image).

### Build & Test Locally on Port 8000
```bash
docker build -t iridescencecomponent1:0.0.1 .
docker run --rm -p 8000:8000 --env-file backend/.env iridescencecomponent1:0.0.1
```
Verify:
- UI: `http://localhost:8000`
- Health check: `http://localhost:8000/api/health`

### Export Artifacts for DS2 Module Marketplace (CONT Bonus)
1. **Export Docker image archive:**
   ```bash
   docker save -o iridescencecomponent1.tar iridescencecomponent1:0.0.1
   ```
2. **FluxCD Helm Chart (`ds2modulebase4` v1.0.0):**
   - Source chart: [`deploy/iridescence/`](deploy/iridescence/) (`Chart.yaml`, `values.yaml`, `templates/_helpers.tpl`, `templates/iridescencecomponent1.yaml`)
   - Ready-to-upload zip archive: [`deploy/iridescence-chart.zip`](deploy/iridescence-chart.zip) (contents zipped at root, strictly lowercase names, `app.port: 8000`, `app.env: true`, `image.name: iridescencecomponent1`, `image.tag: "0.0.1"`).
3. **Publish & Request Sandbox Deployment:**
   - Upload `deploy/iridescence-chart.zip` and `iridescencecomponent1.tar` as an on-premise asset on the DS2 Module Marketplace.
   - Open the required issue `Marketplace Published Agent iridescence` in `ds2-eu/HackathonDS2` with the pending-approval screenshot.
   - Share secret environment variables (`GEMINI_API_KEY`, `GEMINI_FALLBACK_API_KEY`, `DS2_TOKEN_GREEK_*`) privately with DS2 mentors (never in Git or public issues).
   - Deployed sandbox URL: `https://iridescencecomponent1.hackathon.ds2.icelab.cloud`

---

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Service status, live/mock mode, Gemini availability, dataset count |
| `GET` | `/api/datasets` | List all dynamically registered DS2 datasets |
| `POST` | `/api/datasets` | Register a new DS2 data offer dynamically (token kept in memory only) |
| `GET` | `/api/datasets/{id}/inspect` | Paginated live/mock records, schema summary, and data quality report |
| `GET` | `/api/fields` | Live aggregated Greek field markers, water status, crops, and prefectures |
| `POST` | `/api/chat` | Conversational AI copilot with tool trace, KPIs, charts, and inline map presets |

---

## Project Structure

```text
Iridescence/
├── backend/
│   ├── main.py                      # FastAPI app (/api/* + compiled SPA serving)
│   ├── .env.example                 # Secret-free environment variable template
│   ├── agent/
│   │   ├── orchestrator.py          # Gemini function calling, failover & visual builders
│   │   └── tools.py                 # Dynamic DS2 tools (list, fetch, analyze, compare, quality)
│   ├── config/
│   │   ├── datasets.json            # Live 4 UTH/Agronit DS2 Local Catalog registry
│   │   └── settings.py              # Environment & multi-key Gemini configuration
│   └── connector/
│       ├── client.py                # Async DS2 client (bounded pagination & per-offer tokens)
│       └── normalizer.py            # Schema-agnostic flattening, sentinel cleaning & quality score
├── frontend/
│   └── src/
│       ├── App.jsx                  # Main layout, modals & dynamic dataset state
│       └── components/              # FarmFilterMap, ChatWorkspace, DataOffersView, InlineChartCard,
│                                    # QuickMetricsStrip, RankedFieldsCard, RawVsCleanCard, etc.
├── deploy/
│   ├── iridescence/                 # FluxCD HelmRelease chart (ds2modulebase4 v1.0.0)
│   └── iridescence-chart.zip        # Ready-to-upload DS2 Marketplace chart archive
├── docs/
│   ├── images/                      # Live application screenshots
│   ├── ARCHITECTURE.md              # System architecture & contracts
│   ├── DEMO_SCRIPT.md               # 4-minute hackathon demo script
│   └── DS2_CATALOG_AND_PORTAL_GUIDE.md
├── Dockerfile                       # Multi-stage Node + Python single-container build (:8000)
├── .dockerignore                    # Blocks .env, .venv, node_modules from container builds
└── docker-compose.yml               # Local Docker Compose preview
```

---

## Team

- **James Henry Godinez** — *Pipes / Data* (DS2 Local Catalog offer acquisition, connector pagination, sentinel cleaning, quality scoring)
- **Jon Vincent Din** — *Brain / AI & Backend* (FastAPI API, Gemini function-calling orchestrator, multi-key failover, visual builders, multilingual prompting)
- **Zyril Ryle Restauro** — *Face / UI & DevOps* (Iridescence React + Leaflet dashboard, interactive Field Map, Docker & CONT Helm deployment)
