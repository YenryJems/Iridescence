# Team Roles & File Ownership Boundaries

Each team member owns strict directory boundaries to eliminate merge conflicts. See [ARCHITECTURE.md](ARCHITECTURE.md) for contracts and [GIT_WORKFLOW.md](GIT_WORKFLOW.md) for PR practices.

| Role | Owned Paths | Primary Focus |
|---|---|---|
| **Person 1 — Pipes / Data** | `backend/config/datasets.json`, `backend/connector/` (`client.py`, `normalizer.py`), `backend/fixtures/` | DS2 Local Catalog offer acquisition, per-offer auth/pagination, `-9999` sentinel cleaning, historical-aware quality scoring, prefecture extraction. |
| **Person 2 — Brain / AI** | `backend/agent/` (`orchestrator.py`, `prompts.py`, `i18n.py`, `visuals.py`, `mock_router.py`, `tools.py`, `tool_helpers.py`, `tool_schemas.py`), `backend/main.py`, `backend/config/settings.py`, `backend/requirements.txt`, `backend/.env.example` | FastAPI routes, Gemini function calling (`gemini-4-hydrogen`, 20s timeout + fallback), Precision-Ag structured visuals/checklist, multilingual/persona prompting. |
| **Person 3 — Face / UI & Deploy** | `frontend/`, `Dockerfile`, `docker-compose.yml`, `deploy/`, `docs/DEMO_SCRIPT.md`, `docs/UI_context.md` | Iridescence React + Leaflet dashboard, Tool Trace panel, single-container Docker + FluxCD `ds2modulebase4` Helm chart (`deploy/iridescence/`), Marketplace upload, and 4-min demo video. |
