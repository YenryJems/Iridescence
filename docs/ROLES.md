# Team Roles & File Ownership Boundaries

To eliminate merge conflicts during the DS2 IDT Hackathon, each of the 3 team members owns strict directory boundaries. Cross-boundary changes require notifying the owner and updating `docs/ARCHITECTURE.md`.

---

## Person 1 — Pipes / Data Engineer
**Focus:** DS2 Connector integration, DARC metadata mapping, dataset registry, and schema-agnostic normalization.

**Owned Paths:**
- `backend/config/datasets.json`
- `backend/connector/` (`client.py`, `normalizer.py`, `__init__.py`)
- `backend/fixtures/` (`*.json`)

**Kick-off Responsibilities:**
1. Query DARC / DS2 catalog for the 15 real pilot endpoints & agreement IDs.
2. Replace placeholder entries in `backend/config/datasets.json`.
3. Verify live DS2 Connector authentication headers and payload shapes in `backend/connector/client.py`.
4. Confirm `backend/connector/normalizer.py` cleanly flattens all 15 pilot payload structures.

---

## Person 2 — Brain / AI & Backend Engineer
**Focus:** FastAPI server, Gemini function-calling orchestrator, multilingual/persona prompting, and tool tracing.

**Owned Paths:**
- `backend/agent/` (`tools.py`, `orchestrator.py`, `__init__.py`)
- `backend/main.py`
- `backend/config/settings.py`
- `backend/requirements.txt` & `backend/.env.example`

**Kick-off Responsibilities:**
1. Configure `GEMINI_API_KEY` and `DS2_CONNECTOR_BASE_URL` in `backend/.env`.
2. Tune tool descriptions in `backend/agent/tools.py` for multi-pilot comparison queries.
3. Refine persona & multilingual system prompts (`en`, `el`, `sl`, `ro`) in `backend/agent/orchestrator.py`.

---

## Person 3 — Face / UI, DevOps & Demo Video
**Focus:** React dashboard, live Tool Trace panel, CONT Docker/Helm packaging, and the 4-minute demo video.

**Owned Paths:**
- `frontend/` (all React, Vite, Tailwind files)
- `Dockerfile`, `docker-compose.yml`, `deploy/`
- `docs/DEMO_SCRIPT.md`

**Kick-off Responsibilities:**
1. Verify `frontend/` dynamically renders all 15 datasets from `GET /api/datasets` with zero UI code edits.
2. Polish visual presentation of data quality badges and JSON/Table previews in `ToolTracePanel.jsx`.
3. Build multi-stage Docker image and update `deploy/helm-values-template.yaml` for CONT deployment (+15 bonus pts).
4. Record and edit the 4-minute demo video following `docs/DEMO_SCRIPT.md`.
