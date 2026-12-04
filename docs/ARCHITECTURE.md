# Iridescence — System Architecture & API Contract

## Overview
**Iridescence** is a config-driven AI insights layer over the DS2 Inter-Data Space Technology (IDT) sandbox. Zero dataset schemas, field names, or endpoint URLs are hardcoded in the core agent or frontend—everything reads dynamically from `backend/config/datasets.json`.

## Data Flow

```mermaid
flowchart LR
    U[Non-Technical User<br/>Farmer / City Officer / Analyst] --> FE[React + Vite + Tailwind UI]
    FE -->|GET /api/datasets<br/>POST /api/chat| API[FastAPI Backend]
    API --> ORCH[Gemini Orchestrator<br/>Function Calling + Persona + Language]
    ORCH --> REG[(datasets.json<br/>Declarative Registry)]
    ORCH --> TOOLS[Agent Tools<br/>list / fetch / compare / quality]
    TOOLS --> CONN[DS2 Connector Client<br/>httpx Async + Mock Fallback]
    CONN -->|USE_MOCK_DATA=false<br/>Authorization + page/time params| DS2[DS2 Local Catalog<br/>Per-Offer Data Endpoints]
    CONN -->|USE_MOCK_DATA=true| FIX[(backend/fixtures/*.json)]
    DS2 --> NORM[Schema-Agnostic Normalizer<br/>Pandas Flattening + Stats + Quality]
    FIX --> NORM
    NORM --> TOOLS
    TOOLS -->|tool_trace + summary| ORCH
    ORCH -->|reply + tool_trace| FE
```

---

## DS2 Local Catalog Integration Model
Per the official `ds2-eu/HackathonDS2` guide (`hacka context/localcatalog/README.md`):
1. **Access Acquisition:** Operators acquire Data Offers via **DS2 Portal -> Dash -> Local Catalog -> Consumer -> My Acquired Assets -> Request Access -> Use Saved Agreement -> Transfer with Saved Agreement -> Fetch Data**.
2. **Per-Offer Credentials:** Each Data Offer provides its own **Endpoint URL** (`<ENDPOINT_URL>`) and **Authorization Token** (`<AUTHORIZATION_TOKEN>`), passed verbatim via `Authorization: <AUTHORIZATION_TOKEN>` (without forcing an extra `Bearer ` prefix).
3. **Pagination & Time-Range Filtering:** Large DS2 offers (e.g., 245,000+ rows) return paginated envelopes such as `{ "page": 1, "pageSize": 100, "total": 245767, "items": [...] }` and may support optional query parameters:
   - `page` (e.g., `1`)
   - `pageSize` (recommended `100`–`200`; never request an entire large dataset in one call)
   - `fromTime` / `toTime` (ISO-8601 UTC timestamps, e.g., `2019-01-01T00:00:00Z`)
4. **Schema-Agnostic Normalization:** `backend/connector/normalizer.py` automatically extracts records from top-level arrays, paginated `items` envelopes, or nested objects (`records`, `data.items`, etc.) and flattens nested JSON fields via `pandas.json_normalize`.

---

## CONT Deployment Architecture (Bonus Track)
Per `hacka context/chart/README.md` and `hacka context/marketplace/README.md`:
- **Single-Container Packaging:** Multi-stage `Dockerfile` builds `frontend/dist` and serves both the React SPA and FastAPI API from one container on port `8000`.
- **FluxCD `HelmRelease` (`ds2modulebase4`):** Packaged as a lowercase-only Helm chart (`iridescence` / component `iridescencecomponent1`) referencing `./charts/ds2modulebase4` (`version: '1.0.0'`, `sourceRef: ds2charts` in namespace `ds2`) with `app.port: 8000`, `service.port: 8080`, and `app.env: true`.
- **Sandbox Ingress URL:** `https://${app.name}.hackathon.ds2.icelab.cloud` (e.g., `https://iridescencecomponent1.hackathon.ds2.icelab.cloud`).

---

## API Contracts

### 1. `GET /api/health`
Returns service health, active execution mode, and registry count.

**Response (`200 OK`):**
```json
{
  "status": "ok",
  "service": "Iridescence",
  "use_mock_data": true,
  "llm_configured": false,
  "dataset_count": 3,
  "supported_languages": ["en", "el", "sl", "ro"],
  "supported_personas": ["field_operator", "city_officer", "analyst"]
}
```

### 2. `GET /api/datasets`
Returns all datasets currently registered in `backend/config/datasets.json`. The UI uses this exclusively to populate selectors and quick-prompt chips.

**Response (`200 OK`):**
```json
{
  "datasets": [
    {
      "id": "pilot_agri_demo",
      "name": "Example Pilot A — Smart Irrigation Telemetry",
      "region": "Thessaly, GR (Placeholder)",
      "domain": "agriculture",
      "endpoint_path": "/api/v1/connector/data/pilot-agri-demo",
      "agreement_id": "urn:ds2:agreement:placeholder-agri-001",
      "mock_fixture_file": "pilot_agri_demo.json",
      "description": "Placeholder agricultural sensor stream...",
      "is_placeholder": true
    }
  ],
  "count": 3,
  "use_mock_data": true
}
```
> **Live DS2 Offer Fields (Optional Extensions):** Each entry may also include `endpoint_url` (full Local Catalog URL), `auth_token_env` (env var name storing that offer's token), and `default_query_params` (e.g., `{"page": 1, "pageSize": 100}`).

### 3. `POST /api/chat`
Processes a natural-language question, executes dynamic DS2 Connector tools, runs schema-agnostic normalization & quality checks, and returns both the human-readable insight and full `tool_trace`.

**Request:**
```json
{
  "message": "Check data quality and summarize pilot_agri_demo",
  "language": "en",
  "persona": "field_operator",
  "history": [
    { "role": "user", "content": "..." },
    { "role": "assistant", "content": "..." }
  ]
}
```
- `language`: `"en"` | `"el"` | `"sl"` | `"ro"` (defaults to `"en"`).
- `persona`: `"field_operator"` | `"city_officer"` | `"analyst"` (defaults to `"field_operator"`).
- `history`: optional array of prior chat turns.

**Response (`200 OK`):**
```json
{
  "reply": "Human-readable insight tailored to persona and language...",
  "language": "en",
  "persona": "field_operator",
  "mode": "gemini",
  "tool_trace": [
    {
      "tool": "fetch_dataset",
      "dataset_id": "pilot_agri_demo",
      "dataset_name": "Example Pilot A — Smart Irrigation Telemetry",
      "endpoint": "/api/v1/connector/data/pilot-agri-demo",
      "status": "ok",
      "latency_ms": 4.2,
      "source_mode": "mock",
      "quality": {
        "score": 80,
        "status": "warning",
        "record_count": 8,
        "missing_count": 1,
        "stale_count": 0,
        "outlier_count": 1,
        "flags": [
          "1 missing value(s) detected in column readings.soil_moisture_pct",
          "1 statistical outlier(s) detected in column readings.irrigation_flow_lpm"
        ]
      },
      "summary": {
        "record_count": 8,
        "columns": ["timestamp", "sensor_id", "readings.soil_moisture_pct"],
        "numeric_stats": {
          "readings.soil_moisture_pct": {
            "count": 7,
            "min": 18.4,
            "max": 42.1,
            "mean": 29.8,
            "median": 30.2,
            "std": 8.1
          }
        },
        "sample_rows": []
      }
    }
  ]
}
```
