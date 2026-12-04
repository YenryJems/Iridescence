# Iridescence — Hackathon Project Plan

> **Source Context:** Extracted from [ds2-eu/HackathonDS2](https://github.com/ds2-eu/HackathonDS2.git) into `hacka context/`.  
> **Target Codebase:** `DS2Skellyton` (**Iridescence** — FastAPI + Gemini + React + single-container Docker).

---

## 1. Official Hackathon Missions (From `HackathonDS2`)

| # | Mission | Required / Bonus | Official Guide |
|---|---------|------------------|----------------|
| 1 | **Develop Your Agent Module** | Core | `hacka context/README.md` |
| 2 | **Retrieve the Data** (via DS2 Local Catalog & API Access Details) | Core | `hacka context/localcatalog/README.md` |
| 3 | **Create Helm Chart for Agent Module** (FluxCD `HelmRelease` + `ds2modulebase4`) | Bonus | `hacka context/chart/README.md` |
| 4 | **Publish Agent Module to DS2 Module Marketplace** (`.zip` chart + `.tar` image + GitHub Issue) | Bonus | `hacka context/marketplace/README.md` |
| 5 | **Test Running in DS2 Hackathon Sandbox** (deployed by mentors) | Bonus | `hacka context/README.md` |

---

## 2. Critical Gap Analysis: Current Skeleton vs. Official DS2 Specs

Inspecting `hacka context/` revealed **4 concrete adjustments** needed in `DS2Skellyton` so live integration works on the first try:

### Gap 1: Per-Offer Endpoint URL & Raw `Authorization` Header
- **Official DS2 Behavior (`localcatalog/README.md`):** Each acquired Data Offer in the Local Catalog generates its own **full `<ENDPOINT_URL>`** and its own **`<AUTHORIZATION_TOKEN>`**, sent as:
  ```http
  Authorization: <AUTHORIZATION_TOKEN>
  ```
- **Current Skeleton (`backend/connector/client.py`):** Assumes a single shared `DS2_CONNECTOR_BASE_URL` + `endpoint_path`, a single global `DS2_CONNECTOR_API_KEY`, and always prepends `Bearer `.
- **Required Fix (Person 1 — Pipes/Data):**
  - Allow each dataset entry in `backend/config/datasets.json` to specify either a full `endpoint_url` (takes precedence) or `endpoint_path`, plus an optional `auth_token_env` (name of the env var holding that offer's token, e.g., `DS2_TOKEN_OFFER_1`).
  - Send `Authorization: <token>` verbatim without forcibly prepending `Bearer ` (preserve `Bearer ` only if the token already starts with it or if configured).

### Gap 2: Pagination & Time-Range Query Parameters
- **Official DS2 Behavior (`localcatalog/README.md`):** Real offers can hold **245,000+ rows** and return paginated envelopes (`{ "page": 1, "pageSize": 100, "total": ..., "items": [...] }`). Organizers explicitly state: **"Do not attempt to retrieve an entire large dataset in a single request."** Supported optional query params: `page`, `pageSize`, `fromTime`, `toTime`.
- **Current Skeleton:** `normalizer.py` already extracts `items` cleanly, but `client.py` does not attach query parameters yet.
- **Required Fix (Person 1 — Pipes/Data):**
  - Add optional `default_query_params` per dataset in `datasets.json` (e.g., `{"page": 1, "pageSize": 100}`) and allow `tools.py` / `client.py` to pass `page`, `pageSize`, `fromTime`, `toTime` safely.
  - Surface pagination metadata (`page`, `pageSize`, `total`) in `tool_trace` so users know they are inspecting a slice of a larger dataset.

### Gap 3: CONT Helm Chart Uses FluxCD `HelmRelease` (`ds2modulebase4`)
- **Official DS2 Behavior (`chart/README.md`):** The platform uses **FluxCD `HelmRelease`** (`apiVersion: helm.toolkit.fluxcd.io/v2`) referencing `chart: ./charts/ds2modulebase4` (`version: '1.0.0'`, `sourceRef: ds2charts` in namespace `ds2`), with **strictly lowercase names** (no camelCase/PascalCase because `app.name` creates the Kubernetes namespace).
- **Current Skeleton:** `deploy/helm-values-template.yaml` is only a generic placeholder values file.
- **Required Fix (Person 3 — UI/Deploy):**
  - Copy `hacka context/chart/hackathonmodule/` into `deploy/iridescence/` (all lowercase!).
  - Rename `hackathonmodule` -> `iridescence`, template file -> `deploy/iridescence/templates/iridescencecomponent1.yaml`.
  - Set `app.name: iridescencecomponent1`, `app.port: 8000` (matching our FastAPI + React single container), `app.env: true`, `service.port: 8080`, `image.name: iridescencecomponent1`, `image.tag: "0.0.1"`.
  - Update `Chart.yaml` (`name: iridescence`, `annotations.category: "Hackathon"`, `annotations.frontendUrlPrefix: "iridescencecomponent1"`).
  - Put deployment env vars under `iridescencecomponent1.config` in `deploy/iridescence/values.yaml`.
  - Exposed sandbox URL will be: **`https://iridescencecomponent1.hackathon.ds2.icelab.cloud`**.

### Gap 4: Marketplace Packaging & Mandatory GitHub Issue
- **Official DS2 Behavior (`marketplace/README.md`):**
  - Bonus points require: (1) zipped chart contents, (2) Docker image exported via `docker save -o iridescence.tar ...`, (3) publishing as an **on-premise asset** at `https://marketplacefrontend.central.ds2.icelab.cloud/`, AND (4) opening a **GitHub issue** in `https://github.com/ds2-eu/HackathonDS2` titled `Marketplace Published Agent iridescence` with env parameters + Marketplace pending-approval screenshot.
  - **Note on Secrets (`chart/README.md`):** Never commit real keys to public GitHub repos; share deployment secrets with mentors via email to **Elias** alongside the demo video (or per organizer instructions).

---

## 3. Phased Execution Plan (3-Person Team)

### Phase 1 — Kick-Off Data Acquisition & Registry Wiring (Hours 0–2)
- **Owner:** Person 1 (Pipes / Data)
- **Actions:**
  1. Log into **DS2 Portal** -> **Dash** -> **Local Catalog** -> **Consumer** -> **My Acquired Assets**.
  2. For each target pilot Data Offer: click **Data Offer** -> **Request Access** -> **Use Saved Agreement** -> **Transfer with Saved Agreement** -> **Fetch Data**.
  3. Record each offer's `<ENDPOINT_URL>` and `<AUTHORIZATION_TOKEN>` (store tokens in local `backend/.env`, never in git).
  4. Test each endpoint with `curl -X GET "<ENDPOINT_URL>?page=1&pageSize=100" -H "Authorization: <TOKEN>"` to verify payload shape and supported query params (`page`, `pageSize`, `fromTime`, `toTime`).
  5. Upgrade `backend/connector/client.py` for per-offer `endpoint_url`, raw `Authorization` header, and `query_params`.
  6. Update `backend/config/datasets.json` with all real pilot offers (`is_placeholder: false`).

### Phase 2 — Agent Polish & Live Data Verification (Hours 2–5)
- **Owner:** Person 2 (Brain / AI)
- **Actions:**
  1. Add `GEMINI_API_KEY` and `USE_MOCK_DATA=false` to `backend/.env`.
  2. Pass optional time-range / pagination parameters (`fromTime`, `toTime`, `pageSize`) through `backend/agent/tools.py` so users can ask e.g. *"Show air quality from Jan 1–7"*.
  3. Verify `backend/connector/normalizer.py` cleanly flattens and scores every real pilot payload (nested JSON, paginated `items`, null fields, timestamps).
  4. Test single-pilot summary, cross-pilot comparison, data quality audit, and all 4 languages (`EN`, `EL`, `SL`, `RO`) + 3 personas (`field_operator`, `city_officer`, `analyst`) against live DS2 endpoints.

### Phase 3 — UI Polish & End-to-End Rehearsal (Hours 5–7)
- **Owner:** Person 3 (Face / UI & Deploy)
- **Actions:**
  1. Verify `frontend/` dynamically loads all real pilot offers from `GET /api/datasets` with zero hardcoded names.
  2. Confirm `ToolTracePanel.jsx` displays real DS2 endpoint URLs, latency, quality scores/flags, pagination totals (if present), and Table/JSON previews cleanly.
  3. Run full single-container Docker test locally:
     ```bash
     docker build -t iridescencecomponent1:0.0.1 .
     docker run -p 8000:8000 --env-file backend/.env iridescencecomponent1:0.0.1
     ```
  4. Verify `http://localhost:8000/` serves the full UI + live API smoothly.

### Phase 4 — Bonus: CONT Helm Chart & Marketplace Publishing (Hours 7–9)
- **Owner:** Person 3 (Deploy) + Person 2 (Env Vars)
- **Actions:**
  1. Generate `deploy/iridescence/` from `hacka context/chart/hackathonmodule/` using lowercase-only naming (`iridescence` / `iridescencecomponent1`, `app.port: 8000`).
  2. Package chart `.zip` (zip contents of `deploy/iridescence/`).
  3. Export image `.tar`: `docker save -o iridescencecomponent1.tar iridescencecomponent1:0.0.1`.
  4. Log into `https://marketplacefrontend.central.ds2.icelab.cloud/` and publish `iridescence` as an **on-premise asset**.
  5. Take a screenshot of the asset in pending-approval state.
  6. Open GitHub issue in `ds2-eu/HackathonDS2` titled `Marketplace Published Agent iridescence` with non-secret env vars + pending-approval screenshot; email secrets to Elias if required.
  7. Once mentors deploy it, verify live sandbox URL: `https://iridescencecomponent1.hackathon.ds2.icelab.cloud`.

### Phase 5 — 4-Minute Demo Video & Final Submission (Hours 9–11)
- **Owner:** All 3 Team Members (Lead: Person 3)
- **Actions:**
  1. Record 4-minute demo video following `docs/DEMO_SCRIPT.md`:
     - Problem & Iridescence vision (0:00–0:45)
     - Live DS2 Local Catalog data retrieval + Tool Trace & Quality Badges (0:45–1:45)
     - Cross-pilot comparison across real DS2 offers (1:45–2:35)
     - Multilingual toggle (`EN` -> `EL`/`SL`/`RO`) + Persona switch (2:35–3:15)
     - Config-driven `datasets.json` + CONT Helm Chart / Marketplace / Sandbox URL (3:15–4:00)
  2. Verify repo hygiene (zero tokens/keys committed) and submit demo video + repo link + Marketplace issue.

---

## 4. Quick Reference — Official DS2 Links & Rules

- **Organizer Repo (Issues / Support):** `https://github.com/ds2-eu/HackathonDS2`
- **DS2 Module Marketplace:** `https://marketplacefrontend.central.ds2.icelab.cloud/`
- **On-Premise Asset Guide:** `https://ds2-eu.github.io/documentation/modules/PORTAL/#13a-creating-an-on-premise-asset`
- **DS2 CONT Docs:** `https://ds2-eu.github.io/documentation/modules/CONT/`
- **Sandbox Ingress Pattern:** `https://${app.name}.hackathon.ds2.icelab.cloud`
- **Naming Rule:** Strictly lowercase (`a-z`, `0-9`, `-`) for chart name and `app.name` — NO uppercase letters.
