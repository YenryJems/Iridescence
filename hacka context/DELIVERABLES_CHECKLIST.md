# Iridescence — Master Deliverables Checklists

Use this checklist to track every Core and Bonus deliverable required by the **DS2 Hackathon** (`ds2-eu/HackathonDS2`).

---

## Track A — Core: Agent Module Alignment (`DS2Skellyton`)

- [x] **Per-offer URL & raw `Authorization` header support** in `backend/connector/client.py` (do not force `Bearer ` prefix; allow per-dataset `endpoint_url` and `auth_token_env`).
- [x] **Pagination & time-range query params** (`page`, `pageSize`, `fromTime`, `toTime` + `limit`/`offset` mapping for Agronit) supported in `backend/connector/client.py`, `backend/config/datasets.json`, and `backend/agent/tools.py`.
- [x] **Pagination metadata surfaced** (`page`, `pageSize`, `total`, `nextOffset`) in `tool_trace` summary when returned by a paginated DS2 offer.
- [x] **Live Gemini API configured** (`GEMINI_API_KEY` + `GEMINI_FALLBACK_API_KEY` set in gitignored `backend/.env`; `gemini-3.5-flash-lite` → `gemini-3.5-flash` failover + deterministic fallback verified).
- [x] **Mock-mode fallback still works** (`USE_MOCK_DATA=true`) as an offline safety net during demo recording.
- [x] **Zero hardcoded pilot names/schemas** in `backend/agent/`, `backend/connector/normalizer.py`, and `frontend/src/`.

---

## Track B — Core: DS2 Local Catalog Data Retrieval

- [x] Logged into **DS2 Portal** with hackathon-day credentials.
- [x] Opened **Dash -> Local Catalog -> Consumer -> My Acquired Assets**.
- [x] For each selected Data Offer (`Greek Soil & Weather`, `Greek Crop Yield`, `Greek Irrigation`, `Greek Air Quality V2`):
  - [x] Clicked **Data Offer -> Request Access**.
  - [x] Selected **Use Saved Agreement -> Transfer with Saved Agreement -> Fetch Data** (negotiated & saved new agreements where needed).
  - [x] Copied **Endpoint URL** and **Authorization Token** from **API Access Details**.
  - [x] Verified all 4 endpoints live (`HTTP 200 OK`) with verbatim `Authorization: <TOKEN>` and bounded pagination (`limit=100` / `page=1`).
  - [x] Confirmed all 4 payload structures (`data[]`+`meta` and top-level JSON array) normalize cleanly in `normalizer.py`.
- [x] Stored all Authorization Tokens in local `backend/.env` only (never committed to git).
- [x] Registered all 4 real pilot offers in `backend/config/datasets.json` with `"is_placeholder": false`.
- [x] Followed DS2 data retrieval best practices:
  - [x] No full-table downloads of large offers (capped `limit` at `100` / `page=1`).
  - [x] Supported `fromTime`/`toTime` (`start`/`end`) filters where supported.
  - [x] Avoided unnecessary repeated polling.

---

## Track C — Core: End-to-End Functional Verification

- [x] `GET /api/health` returns `200 OK` with `use_mock_data: false`, `llm_configured: true`, and accurate `dataset_count` (`4`).
- [x] `GET /api/datasets` returns all 4 real registered DS2 pilot offers.
- [x] Frontend (`iridescence-frontend`) builds cleanly with Leaflet and serves at `GET /` (`200 OK`), dynamically rendering registered pilots.
- [x] **Single-pilot query** returns accurate plain-language summary + KPI cards + inline Field Map + populated `tool_trace` (endpoint, latency, quality score/flags, Table & JSON preview).
- [x] **Cross-pilot comparison query** fetches 2+ live DS2 offers and compares metrics/health side-by-side.
- [x] **Data quality audit** detects missing values, `-9999` sentinels, stale timestamps, or outliers on live data.
- [x] **Multilingual toggle** verified across UI, Field Map, and AI replies in **EN**, **EL**, **SL**, and **RO**.
- [x] **Dynamic dataset onboarding** (`POST /api/datasets` + `+ Add source` UI form) verified without storing tokens in `datasets.json`.

---

## Track D — Bonus: CONT Helm Chart (`ds2modulebase4`)

> ⚠️ **Important (from organizer guide):** Strictly lowercase names only (no camelCase/PascalCase). No debugging process is provided for this bonus step — test the container locally first!

- [x] Created `.dockerignore` (blocks `backend/.env`, `backend/.venv`, `frontend/node_modules`, `.git`, `deploy/` from Docker images).
- [ ] Single-container Docker image builds and runs cleanly on port `8000`:
  - [ ] `docker build -t iridescencecomponent1:0.0.1 .`
  - [ ] `docker run --rm -p 8000:8000 --env-file backend/.env iridescencecomponent1:0.0.1`
  - [ ] Verified UI at `http://localhost:8000/` and API at `http://localhost:8000/api/health`.
- [x] Created Helm chart folder `deploy/iridescence/` from `hacka context/chart/hackathonmodule/`.
- [x] Replaced every occurrence of `hackathonmodule` with lowercase `iridescence`:
  - [x] `deploy/iridescence/Chart.yaml` (`name: iridescence`, `annotations.category: "Hackathon"`, `annotations.frontendUrlPrefix: "iridescencecomponent1"`).
  - [x] `deploy/iridescence/templates/_helpers.tpl`.
  - [x] Renamed template to `deploy/iridescence/templates/iridescencecomponent1.yaml`.
  - [x] `deploy/iridescence/values.yaml` (`iridescencecomponent1.config` populated with non-secret defaults).
- [x] Verified `HelmRelease` values in `deploy/iridescence/templates/iridescencecomponent1.yaml`:
  - [x] `apiVersion: helm.toolkit.fluxcd.io/v2` / `kind: HelmRelease`
  - [x] `spec.chart.spec.chart: ./charts/ds2modulebase4` (`version: '1.0.0'`, `sourceRef: ds2charts` in `ds2`)
  - [x] `app.name: iridescencecomponent1` (lowercase only)
  - [x] `app.port: 8000`
  - [x] `app.env: true`
  - [x] `image.name: iridescencecomponent1`
  - [x] `image.tag: "0.0.1"` (always tagged, never `:latest`)
  - [x] `service.port: 8080`
  - [x] `module.name: {{ .Release.Name }}`
  - [x] `{{- toYaml .Values.iridescencecomponent1 | nindent 4 }}`

---

## Track E — Bonus: DS2 Module Marketplace Publishing

- [x] Zipped the contents of the chart folder (`deploy/iridescence/*` -> `deploy/iridescence-chart.zip`).
- [ ] Exported Docker image as `.tar`: `docker save -o iridescencecomponent1.tar iridescencecomponent1:0.0.1`.
- [ ] Logged into DS2 Module Marketplace (`https://marketplacefrontend.central.ds2.icelab.cloud/`).
- [ ] Published `iridescence` as an **on-premise asset** (per DS2 Portal docs).
- [ ] Captured **screenshot/snapshot** of the agent in the Marketplace pending approval.
- [ ] Opened **GitHub Issue** in `https://github.com/ds2-eu/HackathonDS2` *(required to be considered!)*:
  - [ ] Title: `Marketplace Published Agent iridescence`
  - [ ] Included GitHub username and deployment env parameters list.
  - [ ] Attached Marketplace pending-approval screenshot.
- [ ] Shared secret API keys (`GEMINI_API_KEY` + DS2 offer tokens) securely with mentors (via email to **Elias** alongside the demo video, NOT in the public GitHub issue).

---

## Track F — Bonus: DS2 Hackathon Sandbox Verification

- [ ] Requested deployment from DS2 Hackathon mentors/support after Marketplace upload + GitHub issue.
- [ ] Tested live deployed sandbox URL: `https://iridescencecomponent1.hackathon.ds2.icelab.cloud`.
- [ ] Verified `/api/health`, `/api/datasets`, and live `/api/chat` in the deployed sandbox.

---

## Track G — Core: 4-Minute Demo Video & Final Security Gate

- [ ] **4-Minute Demo Video** recorded and edited (<= 4:00) covering:
  - [ ] Problem statement & Iridescence value for non-technical users.
  - [ ] Live DS2 Local Catalog data retrieval + Tool Trace + Data Quality badges.
  - [ ] Cross-pilot comparison across real DS2 offers.
  - [ ] Multilingual toggle (`EN` / `EL` / `SL` / `RO`) and Persona switching.
  - [ ] Config-driven adaptability (`datasets.json`) + CONT Helm Chart / Marketplace / Sandbox.
- [ ] **Final Security & Git Hygiene Gate:**
  - [ ] Confirmed `git status` contains zero `.env` files, zero Authorization Tokens, and zero `GEMINI_API_KEY` values.
  - [ ] Confirmed `hacka context/` and `agent/` are handled as desired before pushing.
  - [ ] Submitted final demo video, repository link, and Marketplace issue before deadline.

---

## Track H — Nice-to-Have / Stretch Improvements

- [x] **Live Data Intelligence (`normalizer.py` + `datasets.json`):** Clean `-9999` sentinel values to `None` before stats/outliers and distinguish `live` vs `historical` (`2020–2025`) staleness scoring.
- [x] **Non-Destructive Statistical Imputation (`normalizer.py` + `tools.py`):** Pure Pandas/NumPy availability-aware masking + bounded time interpolation (`limit=3`) + correlated Ridge regression + stratified group median with 95% uncertainty bands surfaced in `imputation`.
- [x] **Multi-Pin Greek Geo-Map (`visuals.py`):** Map the 14 Greek agricultural prefectures from `meta.sources` to distinct Leaflet map markers.
- [x] **Live Gemini Reliability (`orchestrator.py` + `backend/.env`):** Switch to `gemini-4-hydrogen` with a 20s per-round timeout guard and automatic fallback to `mock_agent`.
- [x] **Backend Modularization & Docs Deduplication:** Split `backend/agent/orchestrator.py` and `tools.py` into focused modules inside `backend/agent/` and remove redundant blocks across `docs/`.
- [ ] **Cross-Dataset Field-Level Join Tool:** Correlate Soil & Weather, Crop Yield, and Irrigation by shared `fieldId` / `fieldUuid` (e.g., `O1.2`) in a single Precision-Ag plot briefing.
- [ ] **CONT Bonus Packaging (Tracks D–F):** Build `deploy/iridescence/` FluxCD `ds2modulebase4` Helm chart, export `.zip` + `docker save` `.tar`, and publish to DS2 Module Marketplace.
