# Iridescence — Precision Agriculture AI Copilot (DS2 IDT)

**Iridescence** is a config-driven, multilingual Precision Agriculture AI insights dashboard built over the **DS2 Inter-Data Space Technology (IDT)** sandbox. Farmers, agronomists, and regional water officers can query cross-domain agricultural and environmental telemetry, inspect visual aids, verify data quality, and audit live DS2 Connector tool traces without writing code or SQL.

Everything—from agent tool routing to UI dataset cards and quick-prompt chips—reads dynamically from [`backend/config/datasets.json`](backend/config/datasets.json), allowing seamless onboarding of all 15 DS2 pilot datasets at hackathon kick-off with zero code changes.

---

## Project Directory Tree

```text
DS2Skellyton/
├── backend/
│   ├── .env.example                 # Environment variable template
│   ├── main.py                      # FastAPI entrypoint (/api/* + static SPA serving)
│   ├── requirements.txt             # Python dependencies
│   ├── agent/
│   │   ├── __init__.py
│   │   ├── orchestrator.py          # Gemini function-calling + persona/language loop
│   │   └── tools.py                 # Dynamic DS2 tools (list/fetch/compare/quality)
│   ├── config/
│   │   ├── datasets.json            # Declarative DS2 pilot dataset registry
│   │   └── settings.py              # Pydantic settings loader
│   ├── connector/
│   │   ├── __init__.py
│   │   ├── client.py                # Async DS2 Connector client + mock fixture fallback
│   │   └── normalizer.py            # Schema-agnostic flattening, stats & quality scoring
│   └── fixtures/                    # Mock JSON payloads for local testing
├── deploy/
│   └── helm-values-template.yaml    # CONT Kubernetes Helm deployment descriptor
├── docs/
│   ├── ARCHITECTURE.md              # System architecture & API contracts
│   ├── DEMO_SCRIPT.md               # 4-minute demo video beat-by-beat script
│   ├── DS2_HACKATHON_RULES.md       # Hackathon rules & operational constraints
│   └── ROLES.md                     # Team ownership boundaries
├── frontend/
│   ├── index.html                   # HTML shell
│   ├── package.json                 # React 18, Vite 5, Tailwind CSS 3, lucide-react
│   ├── postcss.config.js            # PostCSS configuration
│   ├── tailwind.config.js           # Tailwind CSS configuration
│   ├── vite.config.js               # Vite dev server with /api proxy to :8000
│   └── src/
│       ├── App.jsx                  # Main 2-column Iridescence dashboard state & layout
│       ├── api.js                   # Typed fetch helpers (/api/health, /api/datasets, /api/chat)
│       ├── index.css                # Tailwind entrypoint & scrollbar styles
│       ├── main.jsx                 # React root mount
│       └── components/
│           ├── ChatPanel.jsx        # Dynamic dataset bar, quick-prompts & chat thread
│           ├── Header.jsx           # Status pills, persona selector & language switcher
│           └── ToolTracePanel.jsx   # Connector endpoint trace, quality badge & Table/JSON preview
├── Dockerfile                       # Multi-stage CONT container (Node build -> FastAPI runtime)
├── docker-compose.yml               # Local single-command compose stack
└── README.md
```

---

## 3-Step Quickstart (Mock Mode)

Run locally with `USE_MOCK_DATA=true`—no DS2 VPN or API keys required.

### Step 1: Start the FastAPI Backend
```bash
cd backend
python -m venv .venv
# Linux/macOS: source .venv/bin/activate
# Windows PowerShell: .venv\Scripts\Activate.ps1
pip install -r requirements.txt
cp .env.example .env
# Ensure USE_MOCK_DATA=true in backend/.env
uvicorn backend.main:app --reload --port 8000
```
*(Run `uvicorn` from the repository root so `backend.main:app` resolves cleanly.)*

### Step 2: Start the React + Vite Frontend
In a second terminal:
```bash
cd frontend
npm install
npm run dev
```
The Vite dev server starts on `http://localhost:5173` and automatically proxies `/api/*` requests to `http://127.0.0.1:8000`.

### Step 3: Verify in Your Browser
Open `http://localhost:5173`, switch between **Persona** (`Field Operator`, `City Officer`, `Analyst`) and **Language** (`EN`, `EL`, `SL`, `RO`), click any dynamically generated quick-prompt chip, and inspect the live **DS2 Connector Tool Trace** on the right panel.

---

### Single-Command Docker Option (CONT Container Preview)
To build and run the full production container (serving both the compiled React SPA and FastAPI API on port `8000`):
```bash
docker compose up --build
```
Then open `http://localhost:8000` (health check available at `http://localhost:8000/api/health`).

---

## Kick-Off Checklist (Swapping in the 15 Real DS2 Pilot Datasets)

When live DS2 sandbox credentials and DARC metadata become available at hackathon kick-off:

- [ ] **1. Inspect DARC Catalog:** Query the DS2 Data Resource Catalog (DARC) for the 15 real pilot dataset IDs, human-readable names, domains, regions, `agreement_id` URNs, and Connector `endpoint_path` values.
- [ ] **2. Update `backend/config/datasets.json`:** Replace the 3 placeholder entries with the 15 real DS2 pilot objects (setting `"is_placeholder": false`). No frontend or agent code edits are needed—the UI and Gemini tools adapt automatically.
- [ ] **3. Configure `backend/.env`:**
  - Set `USE_MOCK_DATA=false`
  - Set `DS2_CONNECTOR_BASE_URL` to the live DS2 Connector gateway URL
  - Set `DS2_CONNECTOR_API_KEY` (never commit `.env` to git)
  - Set `GEMINI_API_KEY` and `GEMINI_MODEL` (e.g., `gemini-4-hydrogen`)
- [ ] **4. Verify Connector Payloads:** Test `GET /api/datasets` and run a sample query on each pilot to confirm `backend/connector/normalizer.py` flattens nested fields and scores data quality cleanly.
- [ ] **5. Deploy to CONT (Optional +15 Bonus Points):** Build the multi-stage Docker image from `Dockerfile`, push it to the CONT registry, create the `ecopulse-secrets` Kubernetes `Secret`, and deploy using `deploy/helm-values-template.yaml`.
