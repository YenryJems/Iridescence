# Iridescence — System Architecture & API Contracts

> For product scope see [Project_Context.md](Project_Context.md). For step-by-step DS2 Local Catalog portal access see [DS2_CATALOG_AND_PORTAL_GUIDE.md](DS2_CATALOG_AND_PORTAL_GUIDE.md).

## 1. Data Flow

```mermaid
flowchart LR
    U[Farmer / Agronomist / Officer] --> FE[Iridescence React + Leaflet UI]
    FE -->|GET /api/datasets<br/>POST /api/chat| API[FastAPI backend/main.py]
    API --> ORCH[IridescenceOrchestrator<br/>Gemini 20s Timeout + Mock Fallback]
    ORCH --> REG[(backend/config/datasets.json)]
    ORCH --> TOOLS[backend/agent/tools.py<br/>list / fetch / compare / quality]
    TOOLS --> CONN[backend/connector/client.py<br/>Per-Offer Auth + Pagination]
    CONN -->|USE_MOCK_DATA=false| DS2[DS2 Data Plane APIs]
    CONN -->|USE_MOCK_DATA=true| FIX[(backend/fixtures/*.json)]
    DS2 --> NORM[backend/connector/normalizer.py<br/>Sentinel Clean + Stats + Quality]
    FIX --> NORM
    NORM --> TOOLS
    TOOLS --> VIS[backend/agent/visuals.py<br/>Geo-Map + Matrix + Checklist]
    VIS --> FE
```

---

## 2. Modular `backend/` Structure

```text
backend/
├── main.py                      # Thin FastAPI routes + SPA static serving
├── config/
│   ├── datasets.json            # Declarative DS2 offer registry (zero hardcoding)
│   └── settings.py              # .env loader + dynamic load_datasets()
├── connector/
│   ├── client.py                # Async httpx client: per-offer URL, verbatim Authorization, limit/offset & page/pageSize
│   └── normalizer.py            # Schema-agnostic Pandas flattening, -9999 sentinel cleaning, historical-aware quality scoring
├── agent/
│   ├── orchestrator.py          # Thin Gemini loop (20s timeout guard) + fallback coordinator
│   ├── prompts.py               # Dynamic system instruction builder
│   ├── i18n.py                  # EN/EL/SL/RO templates, personas & keyword tables
│   ├── visuals.py               # 14-prefecture Geo-Map, Comparison Matrix, Action Checklist, Follow-Up Chips
│   ├── mock_router.py           # Deterministic offline/fallback intent router
│   ├── tools.py                 # Tool executors (list, fetch, quality, compare)
│   ├── tool_helpers.py          # Query param builder, pagination extractor, fetch+normalize helper
│   └── tool_schemas.py          # Dynamic Gemini FunctionDeclaration builder
└── fixtures/                    # Offline mock JSON fixtures
```

---

## 3. API Contracts

### `GET /api/health`
Returns service health (`"service": "Iridescence"`), `use_mock_data`, `llm_configured`, `dataset_count`, `supported_languages`, and `supported_personas`.

### `GET /api/datasets`
Returns `{ "datasets": [...], "count": N, "use_mock_data": bool }` directly from `backend/config/datasets.json`. Optional live-offer fields per entry: `dataset_type` (`"live" | "historical"`), `endpoint_url`, `auth_token_env`, `pagination_style` (`"limit_offset" | "page_size"`), `default_query_params`, and `region_centroid`.

### `GET /api/datasets/{dataset_id}/inspect`
Direct dataset inspection endpoint supporting optional query params (`page`, `pageSize`, `fromTime`, `toTime`), returning normalized stats, quality score/flags, pagination metadata, and sample rows.

### `POST /api/chat`
- **Request:** `{ "message": str, "language": "en|el|sl|ro", "persona": "farmer|agronomist|regional_officer", "history": [...] }`
- **Response:**
  ```json
  {
    "reply": "...",
    "language": "en",
    "persona": "farmer",
    "mode": "gemini | mock_agent",
    "visuals": {
      "geo_map": { "coordinate_source": "prefecture_centroids", "center": [39.6, 22.4], "zoom": 7, "markers": [], "fallback_zones": [] },
      "comparison_matrix": { "title": "Cross-Pilot Comparison", "entities": [], "rows": [] }
    },
    "action_checklist": [{ "urgency": "now|today|monitor", "title": "...", "detail": "..." }],
    "follow_up_prompts": ["..."],
    "tool_trace": [{ "tool": "...", "dataset_id": "...", "endpoint": "...", "status": "ok", "latency_ms": 0, "pagination": {}, "quality": {}, "summary": {} }]
  }
  ```

---

## 4. CONT Deployment Architecture (Bonus Track)
- **Single Container:** Multi-stage `Dockerfile` builds `frontend/dist` and serves React + FastAPI on port `8000`.
- **FluxCD `HelmRelease` (`ds2modulebase4`):** Lowercase-only identifiers (`iridescence` / `iridescencecomponent1`, `app.port: 8000`, `service.port: 8080`, `image.tag: "0.0.1"`). See `hacka context/chart/README.md`.
- **Sandbox Ingress:** `https://iridescencecomponent1.hackathon.ds2.icelab.cloud`.
