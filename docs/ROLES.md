# Team Roles & File Ownership Boundaries

To eliminate merge conflicts during the DS2 IDT Hackathon, each of the 3 team members owns strict directory boundaries. Cross-boundary changes require notifying the owner and updating `docs/ARCHITECTURE.md`. See `hacka context/PROJECT_PLAN.md` and `hacka context/DELIVERABLES_CHECKLIST.md` for the full execution plan and checklists.

---

## Person 1 — Pipes / Data Engineer `James Henry Godinez`
**Focus:** DS2 Local Catalog data retrieval, per-offer API credentials, pagination/filtering, dataset registry, and schema-agnostic normalization.

**Owned Paths:**
- `backend/config/datasets.json`
- `backend/connector/` (`client.py`, `normalizer.py`, `__init__.py`)
- `backend/fixtures/` (`*.json`)

**Kick-off Responsibilities:**
1. Log into **DS2 Portal -> Dash -> Local Catalog -> Consumer -> My Acquired Assets**, trigger **Request Access -> Use Saved Agreement -> Transfer with Saved Agreement -> Fetch Data** for each target Data Offer, and collect its **Endpoint URL** and **Authorization Token** from **API Access Details**.
2. Test each offer with `curl -X GET "<ENDPOINT_URL>?page=1&pageSize=100" -H "Authorization: <TOKEN>"` to inspect payload shapes and supported query params (`page`, `pageSize`, `fromTime`, `toTime`).
3. Update `backend/connector/client.py` to support per-offer `endpoint_url`, raw `Authorization` header tokens (stored via env var references in `backend/.env`), and safe pagination/time-range query parameters (never pulling full 200k+ row datasets in one request).
4. Replace placeholder entries in `backend/config/datasets.json` (`"is_placeholder": false`) and confirm `backend/connector/normalizer.py` cleanly flattens all live offer payloads (including paginated `items` envelopes).

---

## Person 2 — Brain / AI & Backend Engineer `Jon Vincent Din`
**Focus:** FastAPI server, Gemini function-calling orchestrator, multilingual/persona prompting, and tool tracing.

**Owned Paths:**
- `backend/agent/` (`tools.py`, `orchestrator.py`, `__init__.py`)
- `backend/main.py`
- `backend/config/settings.py`
- `backend/requirements.txt` & `backend/.env.example`

**Kick-off Responsibilities:**
1. Configure `GEMINI_API_KEY`, `USE_MOCK_DATA=false`, and per-offer DS2 tokens in local `backend/.env` (never commit secrets).
2. Expose optional `page`, `pageSize`, `fromTime`, and `toTime` parameters in `backend/agent/tools.py` and surface pagination totals (`page`, `pageSize`, `total`) in `tool_trace` when returned by DS2 endpoints.
3. Tune tool descriptions and system prompts in `backend/agent/orchestrator.py` for multi-pilot comparisons, data quality audits, personas (`field_operator`, `city_officer`, `analyst`), and languages (`en`, `el`, `sl`, `ro`).

---

## Person 3 — Face / UI, DevOps & Demo Video `Zyril Ryle Restauro`
**Focus:** React dashboard, live Tool Trace panel, FluxCD CONT Helm chart + Marketplace publishing (Bonus), and the 4-minute demo video.

**Owned Paths:**
- `frontend/` (all React, Vite, Tailwind files)
- `Dockerfile`, `docker-compose.yml`, `deploy/`
- `docs/DEMO_SCRIPT.md`

**Kick-off Responsibilities:**
1. Verify `frontend/` dynamically renders all real DS2 offers from `GET /api/datasets` with zero UI code edits.
2. Polish data quality badges, pagination indicators, and Table/JSON previews in `ToolTracePanel.jsx`.
3. Build and locally verify the single-container Docker image (`docker build -t iridescencecomponent1:0.0.1 .` on port `8000`) and export `.tar` via `docker save`.
4. Create the lowercase-only FluxCD `HelmRelease` chart (`deploy/iridescence/` from `hacka context/chart/hackathonmodule/` using `ds2modulebase4`), zip the chart contents, publish as an **on-premise asset** on `https://marketplacefrontend.central.ds2.icelab.cloud/`, and open the required GitHub issue (`Marketplace Published Agent iridescence`) in `ds2-eu/HackathonDS2` with a pending-approval screenshot.
5. Record and edit the 4-minute demo video following `docs/DEMO_SCRIPT.md`.
