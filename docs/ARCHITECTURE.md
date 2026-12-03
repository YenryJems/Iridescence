# DS2 EcoPulse — System Architecture & API Contract

## Overview
**DS2 EcoPulse** is a config-driven AI insights layer over the DS2 Inter-Data Space Technology (IDT) sandbox. Zero dataset schemas, field names, or endpoint URLs are hardcoded in the core agent or frontend—everything reads dynamically from `backend/config/datasets.json`.

## Data Flow

```mermaid
flowchart LR
    U[Non-Technical User<br/>Farmer / City Officer / Analyst] --> FE[React + Vite + Tailwind UI]
    FE -->|GET /api/datasets<br/>POST /api/chat| API[FastAPI Backend]
    API --> ORCH[Gemini Orchestrator<br/>Function Calling + Persona + Language]
    ORCH --> REG[(datasets.json<br/>Declarative Registry)]
    ORCH --> TOOLS[Agent Tools<br/>list / fetch / compare / quality]
    TOOLS --> CONN[DS2 Connector Client<br/>httpx Async + Mock Fallback]
    CONN -->|USE_MOCK_DATA=false| DS2[Live DS2 Connector APIs]
    CONN -->|USE_MOCK_DATA=true| FIX[(backend/fixtures/*.json)]
    DS2 --> NORM[Schema-Agnostic Normalizer<br/>Pandas Flattening + Stats + Quality]
    FIX --> NORM
    NORM --> TOOLS
    TOOLS -->|tool_trace + summary| ORCH
    ORCH -->|reply + tool_trace| FE
```

---

## API Contracts

### 1. `GET /api/health`
Returns service health, active execution mode, and registry count.

**Response (`200 OK`):**
```json
{
  "status": "ok",
  "service": "DS2 EcoPulse",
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
        "score": 82,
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
