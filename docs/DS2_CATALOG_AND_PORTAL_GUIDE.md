# DS2 Local Catalog & Global Portal — Deep Technical & Data Integration Guide

This document provides an end-to-end technical breakdown of the live **DS2 Hackathon** web platforms explored during kick-off:
1. **DS2 Local Catalog:** `https://localcatalogfrontend.hackathon.ds2.icelab.cloud/`
2. **DS2 Global Portal:** `https://portal.ds2.icelab.cloud/dashboard`
3. **DS2 Local Catalog Validator API (Backend):** `https://localcatalogbackend.hackathon.ds2.icelab.cloud/validator-api`

Its goal is to give the **Iridescence** team (Person 1, Person 2, and Person 3) a complete mental model of the web architecture, authentication, exact API endpoints, payload envelopes, and data-cleaning requirements for all **15 acquired pilot datasets**.

---

## 1. High-Level Architecture (How Data Flows in DS2)

The hackathon environment runs **Eclipse Dataspace Components (EDC)** (`dataspace-protocol-http`, `HttpData-PULL` / `HttpProxy`) behind a FastAPI middleware called the **Validator API**.

```mermaid
flowchart LR
    UI["Local Catalog Frontend\n(localcatalogfrontend.hackathon.ds2.icelab.cloud)"]
    KC["Keycloak OIDC SSO\n(keycloak.ds2.icelab.cloud)"]
    VAPI["Local Catalog Validator API\n(localcatalogbackend.hackathon.ds2.icelab.cloud/validator-api)"]
    CP["Provider EDC Control Planes\n(Cluj RO / MOMS SI / UTH GR)"]
    DP["Provider EDC Data Planes\n(ds2dataplane.*/api/public)"]
    APP["Iridescence Backend\n(FastAPI + Gemini Agent)"]

    UI -- "1. OIDC Login" --> KC
    UI -- "2. REST calls (user: ds2hackathon)" --> VAPI
    APP -- "A. Proxy fetch (transfer_id + host)\nreturns response_data + auth_token + public_api" --> VAPI
    VAPI -- "EDC Contract / Transfer / EDR" --> CP
    APP -- "B. Direct paginated/filtered query\nAuthorization: <auth_token>" --> DP
    DP -- "Raw Pilot Telemetry JSON" --> APP
```

### Key Identity Metadata (`ds2hackathon` Tenant)
| Field | Value |
|---|---|
| **Organization / Username** | `ds2hackathon` (`@Ds2hackathon`) |
| **Domain** | `hackathon.ds2.icelab.cloud` |
| **Consumer Control Plane DSP** | `https://ds2controlplane.hackathon.ds2.icelab.cloud/api/dsp` |
| **Consumer Participant DID** | `did:web:ds2identityhub.hackathon.ds2.icelab.cloud:ds2hackathon` |
| **Validator API Base URL** | `https://localcatalogbackend.hackathon.ds2.icelab.cloud/validator-api` |
| **Live Swagger UI (OAS 3.1)** | `https://localcatalogbackend.hackathon.ds2.icelab.cloud/validator-api/docs` |
| **OpenAPI JSON Spec** | `https://localcatalogbackend.hackathon.ds2.icelab.cloud/validator-api/openapi.json` |
| **Hackathon Org GitHub** | `https://github.com/ds2-eu/ds2hackathon` |

---

## 2. Website 1: DS2 Local Catalog (`localcatalogfrontend.hackathon.ds2.icelab.cloud`)

The Local Catalog is where the hackathon tenant discovers provider catalogs, negotiates/stores EDC contracts, and tests data transfers.

### 2.1 UI & Navigation Structure
- **Top Banner:** Displays `"Local Catalog — Discover & govern your data assets"`, active user (`@Ds2hackathon`), and a **Dashbutton** switcher linking to Global DS2 modules.
- **Left Sidebar (`NAVIGATION`):**
  1. **Dashboard:**
     - **DLM Store Status:** `Online`
     - **Counters:** Data Assets (`0` provider assets), Policies (`0`), Offers (`0`), Contracts (`50 active`)
     - Displays the tenant's **Connector Endpoint** and **Participant DID**.
  2. **Data Sources:**
     - Built-in **DLM Store** (local document store supporting `Upload JSON`) + `Add connection` for external MongoDB/PostgreSQL sources.
  3. **Provider View** *(expandable — for publishing your own assets)*:
     - `Provider Assets` (filterable by `All`, `Store`, `Connector`)
     - `Provider Policies`
     - `Provider Offers`
     - `Global Catalogs` (publish targets: `ICE Catalog`, `ICE GCAT`, `DMK`, `GCAT`)
  4. **Consumer View** *(expandable — where our 15 hackathon datasets live)*:
     - **Catalog Subscription:** Form to subscribe to external provider catalogs via DSP URL + Participant DID + Catalog Name. Currently subscribed to `UTH` (Greece) and `moms.municipality` (Slovenia).
     - **Provider Catalog View ("Available Data Products"):** Search bar (`Search by name, description, or id`), `Advanced Filters`, paginated cards (`Page 1 of 3`), price (`0 EUR`), access badge (`Access Granted` / `Access Restricted`), `Details`, and `Acquire Data Offer`.
     - **My Acquired Assets ("Acquired Data Offers"):** Lists all **15 acquired pilot datasets** with ODRL permission summaries, `Details`, `Data Offers`, and `Delete asset`.

### 2.2 Manual UI Data Retrieval Flow (Multi-Step Modal)
In the web UI, inspecting raw data for any acquired asset requires 5 clicks:
1. Open **Consumer View → My Acquired Assets**
2. Click **Data Offers** on a dataset card
3. Click **Request Access → Use saved agreement**
4. Click **Transfer** (uses the saved `transferProcessID`)
5. Click **Fetch Data (Test)** → reveals **API Access Details** (`public_api` Endpoint URL + `auth_token` JWT) and a raw **Show Data** JSON preview.

### 2.3 Authentication Behavior & Known UI Gotcha
- **Frontend Login:** Protected by **Keycloak OIDC SSO** (`https://keycloak.ds2.icelab.cloud/realms/ds2`).
- **Known Race Condition:** On first load immediately after the OIDC redirect, the frontend can fire `POST /validator-api/login` with an empty body `{}` (returning **HTTP 422**), leaving `userId=undefined` and making Consumer views appear empty. **Fix:** Simply reload the browser page once — `POST /validator-api/login` succeeds (`200 OK`) with `{"username": "ds2hackathon"}` and loads all acquired assets.
- **Backend Validator API Auth:** All observed calls to `https://localcatalogbackend.hackathon.ds2.icelab.cloud/validator-api/*` succeeded **without** `Authorization` or `Cookie` headers (user scoping is passed in the URL path or request body, e.g., `ds2hackathon`).

---

## 3. Website 2: DS2 Global Portal (`portal.ds2.icelab.cloud/dashboard`)

The Global Portal is the central hub for the `ds2hackathon` organization, module navigation, documentation, and directory discovery.

### 3.1 Sidebar Navigation & Views
- **DASHBOARD → Overview (`/dashboard`):** Launchpad with quick links to the 6 Global Modules and a guided tour.
- **PROFILE → Edit Profile (`/profile`):** Account settings for `@Ds2hackathon`.
- **ORGANIZATION → Users (`/users`) & Configuration (`/configuration`):** Org metadata (`ds2hackathon`, `hackathon.ds2.icelab.cloud`, `https://github.com/ds2-eu/ds2hackathon`), DID info, and org visibility.
- **DS2 → Directory (`/directory`):** Searchable directory of 26 registered organizations (`GET https://portal-api.ds2.icelab.cloud/organization/discover`).
- **DS2 → Dataspaces:** Links to IDM (`https://idm.ds2.icelab.cloud/idm`).
- **DS2 → Catalogs (`/catalog`):** Lists 4 registered global catalogs/marketplaces:
  - `DMK` (`idta`) — `https://lab.onesaitplatform.com/ds2/catalog/ingest/dataset`
  - `GCAT` (`ds2`) — `https://dataops.collab-cloud.eu:8443/api`
  - `ICE Catalog` (`idtb`) — `http://host.docker.internal:3000/api`
  - `ICE GCAT` (`idta`) — `https://globalcatalogbackend.idta.ds2.icelab.cloud/api`
- **DS2 → Documentation (`/resource-view`):** Embeds the full DS2 Software Documentation (`https://ds2-eu.github.io/documentation/`) covering Tiers 0–3 (`DS2 Connector`, `LCAT`, `DARC`, `DVM`, `DINS`, `CUR`, `DDT`, `GCAT`, `IDM`, `PCR`).
- **DS2 → Developer (`/developer`):** Shows Organization ID (`ds2hackathon`) and an organization API key.

### 3.2 Complete Module Directory (Global vs. Local Hackathon)
**Local Modules installed on `hackathon.ds2.icelab.cloud`** *(from `GET https://containerisationbackend.hackathon.ds2.icelab.cloud/developer/charts/installed`)*:
| Module | URL | Relevance to Iridescence |
|---|---|---|
| **Local Catalog (`localcatalog`)** | `https://localcatalogfrontend.hackathon.ds2.icelab.cloud/` | Source of all 15 pilot offers, transfer IDs, and EDR tokens (Person 1 & 2). |
| **DARC Assistant (`darc`)** | `https://darcfrontend.hackathon.ds2.icelab.cloud/` | DS2's RAG assistant over 1,731 DS2 docs with shell command extraction. |
| **Containerisation (`containerisation`)** | `https://containerisationfrontend.hackathon.ds2.icelab.cloud/` | Local module deployment manager (relevant to Person 3's CONT deployment). |
| **DLM Store (`dlmstore`)** | `https://dlmstorefrontend.hackathon.ds2.icelab.cloud/` | Local document storage service. |
| **Credential Manager (`credentialmanager`)** | `https://credentialmanagerui.hackathon.ds2.icelab.cloud/` | LIDM / verifiable credentials UI. |
| **DS2 Connector (`ds2connector`)** | *(headless EDC connector)* | Underlying control/data plane connector. |

**Global Modules (6):**
- **Marketplace:** `https://marketplacefrontend.central.ds2.icelab.cloud/` *(used by Person 3 to publish the bonus on-premise Helm chart)*
- **Chat:** `http://20.123.86.93:5173/`
- **PCR:** `https://ds2-pcr.lab.atc.gr/`
- **GCAT:** `https://dataops.collab-cloud.eu:8443/ui/`
- **Orchestration:** `https://orchestration-test.icelab.cloud/`
- **IDM:** `https://idm.ds2.icelab.cloud/idm`

**Portal Backend APIs Observed:**
- `https://portal-api.ds2.icelab.cloud/developer/dashbuttons/config`
- `https://portal-api.ds2.icelab.cloud/organization/discover?page=1&limit=10&search=`
- `https://portal-api.ds2.icelab.cloud/organization/catalog`
- `https://portal-api.ds2.icelab.cloud/resource`
- `https://containerisationbackend.hackathon.ds2.icelab.cloud/developer/charts/installed`

---

## 4. How to Connect & Request Data Programmatically

There are **two programmatic ways** to fetch live pilot data. Using **Flow A** to bootstrap/refresh tokens and **Flow B** for paginated/filtered queries is the most resilient pattern.

### 4.1 Validator API Endpoint Reference
Base URL: `https://localcatalogbackend.hackathon.ds2.icelab.cloud/validator-api`

| Purpose | Method & Path | Payload / Notes |
|---|---|---|
| **List all 15 acquired offers + saved transfer IDs** | `POST /repository/find/prop/ds2hackathon?includeContent=true&pageNumber=1&pageSize=100&sortBy=_id` | Body: `{"objectType":{"name":"DS2DataOfferPackage","level":1}}`. Returns `contentData.id`, `contentData.endpoint`, `contentData.did`, and `metadata.contract[]` (`contractID`, `transferProcessID`). |
| **Fetch data via proxy & get EDR token** | `GET /contract/data/{transfer_id}/{provider_host}` | Returns `{"response_data": ..., "auth_token": "<EDC EDR JWT>", "public_api": "https://<provider-dataplane>/api/public"}`. |
| **Discover provider catalog assets** | `POST /assets` | Body: `{"consumer_did":"...","endpoint":"https://<provider>/api/dsp","did":"did:web:...","catalog_name":"..."}`. Returns DCAT/ODRL JSON-LD asset list. |
| **Negotiate new contract** | `POST /contract` | Starts EDC contract negotiation. |
| **Initiate new transfer** | `POST /contract/transfer` | Starts EDC `HttpData-PULL` transfer. |
| **Combined negotiate + transfer** | `POST /contract/full` | Single-step contract + transfer flow. |
| **List all contract negotiations** | `GET /contractnegotiations` | Lists all 50 active negotiations. |
| **Connector & user metadata** | `GET /connectorInfo`, `GET /users/ds2hackathon/endpoints`, `GET /users/ds2hackathon/catalogs` | Returns connector DID, subscribed provider DSP endpoints, and catalog metadata. |
| **User session init** | `POST /login` | Body: `{"username": "ds2hackathon"}`. |

### 4.2 Flow A — Fetch via Validator Proxy (Zero Auth Header Required)
Because all 15 offers already have saved `transferProcessID`s, you can fetch data (and obtain a fresh `auth_token` + `public_api`) with a single `GET` call:

```bash
curl -X GET \
  "https://localcatalogbackend.hackathon.ds2.icelab.cloud/validator-api/contract/data/b405f32e-f61f-4664-825a-17ba699115b2/ds2controlplane.ds2b.murska-sobota.si"
```

**Response Structure:**
```json
{
  "response_data": { "...": "raw pilot payload (shape varies per provider)" },
  "auth_token": "<EDC_EDR_JWT_TOKEN>",
  "public_api": "https://ds2dataplane.ds2b.murska-sobota.si/api/public"
}
```

### 4.3 Flow B — Direct Provider Data Plane Query (Pagination & Filtering)
Once you have `public_api` and `auth_token` (either from Flow A or copied from the UI's **API Access Details** into `backend/.env`), query the provider Data Plane directly so you can pass query parameters (`page`, `pageSize`, `fromTime`, `toTime`, `id`, `startYear`, `endYear`):

```bash
# Example: MOMS Traffic Count v2 (paginated — NEVER pull all 712k rows at once!)
curl -X GET \
  "https://ds2dataplane.ds2b.murska-sobota.si/api/public?page=1&pageSize=100" \
  -H "Authorization: <TOKEN_FROM_ENV>"
```

```python
# Minimal Python (httpx) example
import os, httpx

endpoint_url = os.environ["DS2_OFFER_MOMS_TRAFFIC_URL"]
token = os.environ["DS2_OFFER_MOMS_TRAFFIC_TOKEN"]

async def fetch_offer(page: int = 1, page_size: int = 100):
    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.get(
            endpoint_url,
            params={"page": page, "pageSize": page_size},
            headers={"Authorization": token},
        )
        resp.raise_for_status()
        return resp.json()
```

> **Security Rule (see [GIT_WORKFLOW.md](GIT_WORKFLOW.md)):** Never commit real `auth_token` JWTs or `GEMINI_API_KEY` values to Git. Store them strictly in local `backend/.env` and reference env var names in `backend/config/datasets.json`.

---

## 5. Deep Dive: All 15 Acquired Pilot Datasets & Data Messiness

### 5.1 Provider Control Planes & DIDs
| Provider | Region | Control Plane DSP Endpoint | Participant DID |
|---|---|---|---|
| **Transilvania IT (`radutamas`)** | Cluj-Napoca, Romania | `https://ds2controlplane.idt.transilvaniait.ro/api/dsp` | `did:web:ds2identityhub.idt.transilvaniait.ro:radutamas` |
| **MOMS (`moms.municipality`)** | Murska Sobota, Slovenia | `https://ds2controlplane.ds2b.murska-sobota.si/api/dsp` | `did:web:ds2identityhub.ds2b.murska-sobota.si:moms.municipality` |
| **UTH / Agronit (`UTH`)** | Greece | `https://ds2controlplane.idt.digiagro.ds2.agronit.gr/api/dsp` | `did:web:ds2identityhub.idt.digiagro.ds2.agronit.gr:UTH` |

### 5.2 Complete Catalog of All 15 Acquired Datasets
| # | Provider | Dataset Name | Catalog Asset ID / Notes | Domain |
|---|---|---|---|---|
| 1 | Cluj (RO) | `CTP Cluj Live Vehicle Positions` | `ctp-cluj-live-vehicle-positions` | Mobility / Transit |
| 2 | Cluj (RO) | `Cluj Parking` | `cluj-parking` | Mobility / Parking |
| 3 | Cluj (RO) | `ClujBike Stations` | `clujbike-stations` | Mobility / Bike-share |
| 4 | Cluj (RO) | `Cluj Airquality History` | *(Cluj air quality historical feed)* | Environment / Air |
| 5 | MOMS (SI) | `MOMS Traffic count v2` | `moms-traffic-count-v2` | Mobility / Traffic |
| 6 | MOMS (SI) | `MOMS Air quality measurements v2` | `moms-air-quality-measurements-v2` *(watch for legacy typo `moms-air-qualkity-measurements`)* | Environment / Air |
| 7 | MOMS (SI) | `MOMS Get Geo` | `moms-get-geo` *(requires `?id=<entity_id>` querystring to return GeoJSON)* | Geospatial |
| 8 | MOMS (SI) | `MOMS Bike hire docking stations` | `bike-hire-docking-stations` | Mobility / Bike-share |
| 9 | MOMS (SI) | `MOMS Streets` | *(Murska Sobota street directory)* | Geospatial / City |
| 10 | MOMS (SI) | `MOMS City Districts` | *(Murska Sobota districts)* | Geospatial / City |
| 11 | MOMS (SI) | `MOMS Settlements` | `moms-settlements` | Geospatial / City |
| 12 | UTH (GR) | `Greek Crop Yield Data` | `agronit-greek-crop-yield-data` | Agriculture |
| 13 | UTH (GR) | `Greek Irrigation Data` | `agronit-greek-irrigation-data` | Agriculture / Water |
| 14 | UTH (GR) | `Greek Soil and Weather Sensor Data` | `agronit-greek-soil-weather-sensor-data` | Agriculture / Weather |
| 15 | UTH (GR) | `Greek Air Quality Data V2` | *(Greek air quality telemetry)* | Environment / Air |

### 5.3 Verified Raw Payload Shapes & What Makes Each Provider "Messy"

#### Provider A — Cluj / Transilvania IT (`CTP Cluj Live Vehicle Positions`)
- **Sample Transfer ID:** `f8a8a3dc-9ace-4b70-9849-66c3462a3bcf` (`ds2controlplane.idt.transilvaniait.ro`)
- **Envelope:** Raw JSON array directly under `response_data` (~106 KB):
  ```json
  {
    "response_data": [
      {
        "id": 6,
        "label": "850",
        "latitude": 46.7852483,
        "longitude": 23.4547716,
        "timestamp": "2026-12-04T10:15:33.000Z",
        "speed": 24,
        "route_id": 70,
        "trip_id": "70_0",
        "vehicle_type": 3,
        "bike_accessible": "BIKE_INACCESSIBLE",
        "wheelchair_accessible": "WHEELCHAIR_ACCESSIBLE"
      }
    ]
  }
  ```
- **Data Messiness to Clean/Explain:**
  - Many vehicles have `route_id: null` / `trip_id: null` and `speed: 0` (idle/depot vehicles mixed with active fleet).
  - Stale timestamps (hours old) mixed with live pings.
  - Opaque GTFS integer `vehicle_type: 3` (bus) and raw coordinates with no human-readable route or street names.

#### Provider B — MOMS / Murska Sobota (`MOMS Traffic count v2`)
- **Sample Transfer ID:** `b405f32e-f61f-4664-825a-17ba699115b2` (`ds2controlplane.ds2b.murska-sobota.si`)
- **Envelope:** Paginated object under `response_data.items`:
  ```json
  {
    "response_data": {
      "page": 1,
      "pageSize": 100,
      "total": 712063,
      "items": [
        { "time": "2019-01-01T00:00:00Z", "entity_id": 5429, "count": 23.0 }
      ]
    },
    "auth_token": "<JWT>",
    "public_api": "https://ds2dataplane.ds2b.murska-sobota.si/api/public"
  }
  ```
- **Data Messiness to Clean/Explain:**
  - **Massive dataset (`712,063` rows)** paginated at `100/page` starting from `2019-01-01` — pulling without pagination/time filters will fail or return 2019 historical data instead of recent readings.
  - Sensors are identified only by opaque numeric `entity_id`s (`5429`–`5438`) with no names or coordinates unless joined against `MOMS Get Geo` (`?id=5429`).
  - Some catalog IDs contain typos (e.g., `moms-air-qualkity-measurements`).

#### Provider C — UTH / Agronit Greece (`Greek Crop Yield Data`)
- **Sample Transfer ID:** `77ec9414-a4cc-4b17-90e1-32d62bef0245` (`ds2controlplane.idt.digiagro.ds2.agronit.gr`)
- **Envelope:** Array wrapped under `response_data.data`:
  ```json
  {
    "response_data": {
      "data": [
        {
          "datasetVersion": "field-yields-v1",
          "fieldId": "5eda5e3463972c362fbc4e36",
          "year": 2020,
          "fieldUuid": "O1.2",
          "dbProject": "orali_db",
          "crop": "ΜΗΛΑ",
          "normalizedCrop": "apple",
          "varieties": ["RED CHIEF"],
          "product": "apple_fruit",
          "areaStremma": 33.645774,
          "areaSource": "polygon",
          "polygonAreaStremma": 33.645774,
          "areaDiscrepancy": false,
          "yieldKgPerStremma": 2310.26,
          "yieldKg": 77730.49
        }
      ]
    }
  }
  ```
- **Data Messiness to Clean/Explain:**
  - **Greek uppercase crop names** (`ΜΗΛΑ`, `ΡΟΔΑΚΙΝΑ`, `ΚΕΡΑΣΙΑ`) alongside `normalizedCrop`.
  - **Local Greek area units (`stremma`):** `1 stremma = 1,000 m² = 0.1 hectare` — confusing to non-Greek users unless converted/explained.
  - **Internal DB noise:** MongoDB ObjectIds (`fieldId`), internal project tags (`orali_db`, `kronos_db`), and schema version strings (`field-yields-v1`).

---

## 6. Integration Action Items for Iridescence

| Role | Concrete Engineering Takeaway from This Exploration |
|---|---|
| **Person 1 — Pipes (`connector/`, `datasets.json`)** | Support all **3 payload envelopes** (`response_data` list, `response_data.items` + pagination metadata `{page, pageSize, total}`, and `response_data.data`), per-offer `endpoint_url` + raw `Authorization` header tokens from env vars, and safe query params (`page`, `pageSize`, `fromTime`, `toTime`). |
| **Person 2 — Brain (`agent/`, `main.py`, `settings.py`)** | Expose optional `page`, `pageSize`, `fromTime`, `toTime` parameters in `backend/agent/tools.py`; surface pagination totals in `tool_trace`; instruct Gemini in `backend/agent/orchestrator.py` to translate cryptic codes/units (`stremma`, `vehicle_type`, `entity_id`, Greek crop names, MongoDB IDs) into clean human-readable insights and support cross-pilot comparisons (e.g., Air Quality across Cluj, Murska Sobota, and Greece). |
| **Person 3 — Face (`frontend/`, `deploy/`)** | Render pagination totals (`Showing 100 of 712,063 records`) alongside data quality badges and table previews in `ToolTracePanel.jsx`; use `containerisationfrontend.hackathon.ds2.icelab.cloud` and `marketplacefrontend.central.ds2.icelab.cloud` for the CONT Helm bonus submission. |

---

## 7. Complete DS2 Software Documentation Reference (`portal.ds2.icelab.cloud/resource-view`)

`https://portal.ds2.icelab.cloud/resource-view` embeds the official **DS2 Software Documentation** (`https://ds2-eu.github.io/documentation/`), totaling **28 unique pages** (635 indexed sections) across Overview/Guides and 25 DS2 Modules.

> **Important Note on Hackathon Rules & UI:** Full-site inspection confirmed there are **no hackathon-specific rubrics or mandatory raw-error UI layouts** in `/resource-view`. Ecosystem docs (especially `LCAT`) explicitly emphasize **high-level participant-friendly cockpits rather than raw connector internals** — supporting plain-language farm UX over raw JSON/column error cards.

### 7.1 Overview & Developer Guides (3 Pages)
| # | Page | Path | Summary |
|---|---|---|---|
| 1 | **DS2 Software Documentation Home** | `/` | Introduces the 4-Tier DS2 Reference Architecture (Tiers 0–3). |
| 2 | **DS2 Quick Start Guide** | `/quickstartguide/` | Org registration on Portal, GitHub repo + PAT setup, installing `IDT` (`minids2`), installing `CONT` (Flux GitOps), and deploying modules via Containerisation UI. |
| 3 | **DS2 Connector Guide** | `/guides/ds2connector/` | EDC/DS2 Connector lifecycle scripts — Provider (`create_asset`, `create_policy`, `create_contract`) and Consumer (`fetch_catalog`, `negotiate_contract`, `get_contract` -> `FINALIZED` -> Pull/Push transfer). |

### 7.2 Tier 0 — Support Orientated (Cross-Cutting)
| # | Module | Repo | What It Does |
|---|---|---|---|
| 4 | **CLM** (Culture & Language) | `ds2-eu/CLM-module` | Multilingual NLP for **Greek, Slovenian, and Romanian** (tokenization, POS, NER, morphology, lexicons) feeding chatbots and catalogs. |
| 5 | **MCL** (Multi-Cloud) | `ds2-eu/mcl_module` | High-throughput & streaming multi-cloud data transfers with intelligent caching and `SEC`-secured data-plane extensions. |
| 6 | **SEC** (Edge-to-Cloud Security) | `ds2-eu/sec_module` | E2EE, OAuth 2.0 / OIDC (Keycloak) authentication, encryption in transit/at rest, privacy/anonymisation, and SIEM monitoring. |

### 7.3 Tier 1 — Marketplace & Deployment Orientated
| # | Module | Repo | What It Does |
|---|---|---|---|
| 7 | **CONT** (Containerisation) | `ds2-eu/containerisation` | Packages Dockerized modules using custom Helm descriptors layered on DS2 base Helm templates (`ds2modulebase4`) for IDT Kubernetes deployment via UI or Flux GitOps. |
| 8 | **DMK** (Data Marketplace) | `ds2-eu/dmk_module` | Marketplace for datasets, APIs, and algorithms (stores metadata & purchase records; integrates with `CAT`/`LCAT`, `PAE`, `DRM`). |
| 9 | **IDT** (IDT Broker) | `ds2-eu/idt` | Core participant Kubernetes runtime (Rancher, ingress, TLS, storage) hosting the IDSA/Gaia-X **DS2 Connector**, DLM Store, and `CONT`. |
| 10 | **PORTAL** (Global Portal) | `ds2-eu/portal` | Central DS2 web portal for org/developer registration, module marketplace, documentation, and the **Dash Button** cross-module switcher. |

### 7.4 Tier 2 — In-Data Space Enablement *(Where Iridescence Lives)*
| # | Module | Repo | What It Does |
|---|---|---|---|
| 11 | **CUR** (Data Curation) | `ds2-eu/cur` | LLM-to-SQL curation across disparate relational schemas using RAG and pre-return result evaluation. |
| 12 | **DARC** (Discovery, Assessment, Recommend, Configure) | `ds2-eu/DARC` | Conversational AI agent guiding participants through DS2 capabilities, recommending modules, and auto-configuring pipelines via APIs. |
| 13 | **DDT** (Data Detection & Transformation) | `ds2-eu/ddt` | Real-time streaming data-quality rule evaluation and Python/Apama AI transformation over MQTT/HTTP sensor feeds. |
| 14 | **DINS** (Data Inspector) | `ds2-eu/dins_module` | Real-time data validation with threshold checks (Onesait Dataflow) that record issues and trigger actions (e.g., asking `DSHARE` to block sharing). |
| 15 | **DSHARE** (Data Share Controller) | `ds2-eu/datashare` | Monitors active one-shot or long-running transfers and lets participants limit or block ongoing data exchanges. |
| 16 | **DVM** (Data Visualisation Module) | `ds2-eu/dvm` | Interactive dashboards, KPIs, time series, and outlier/trend visualization ingesting streams from `E2C` or `DDT`. |
| 17 | **E2C** (Edge-to-Cloud Connector) | `ds2-eu/e2c` | Secure MQTT edge connector (`thin-edge.io`) bridging on-prem IoT sensors to cloud platforms with SSL/TLS and quality-loss monitoring. |
| 18 | **MDT** (Model Development Toolkit) | `ds2-eu/mdt_module` | CRISP-DM IDE for multi-format data profiling, ML/anomaly model training, REST-container packaging, and runtime monitoring. |
| 19 | **ORC** (Orchestration) | `ds2-eu/orchestration` | Visual workflow designer chaining in-dataspace, inter-dataspace, and 3rd-party services with clean error/exit points. |
| 20 | **RET** (Data Retrieval Module) | `ds2-eu/ret` | LLM-assisted REST retrieval: reads provider OpenAPI specs from the Catalogue, guides non-technical users on parameters, executes calls, and applies schema/unit transformations. |

### 7.5 Tier 3 — Inter-Data Space Enablement
| # | Module | Repo | What It Does |
|---|---|---|---|
| 21 | **CAT / GCAT** (Global Catalogue) | `ds2-eu/cat` | Federated data catalogue for publishing, validating, and discovering Data Products across dataspaces. |
| 22 | **DRM** (Data Rights Management) | `ds2-eu/drm` | Hyperledger Fabric blockchain clearing-house notarizing and auditing cross-dataspace asset transactions. |
| 23 | **IDM** (Identity Manager) | `ds2-eu/identity` | Participant/module trust framework using Verifiable Credentials (VCs), EDC IdentityHub, Omejdn DAPS, and Wallet UI. |
| 24 | **PAE** (Policy Agreement & Enforcement) | `ds2-eu/pae_module` | Evaluates and enforces Access Control and Usage Control policies at the connector control plane with audit logging. |
| 25 | **PCR** (Policy Creation) | `ds2-eu/pcr` | ODRL/DPV/DS2 JSON-LD policy authoring and negotiation UI (embedded via iframe inside `LCAT`). |
| 26 | **SDS** (Sovereignty Decision Support) | `Spyderisk` | ISO 27005 risk and data-sovereignty assessment tool allowing risk comparison without exposing internal system details. |

### 7.6 Additional Local Edge Modules (Sidebar)
| # | Module | Repo | What It Does |
|---|---|---|---|
| 27 | **LCAT** (Local Catalog) | `ds2-eu/localcatalog` | Participant-facing local catalogue cockpit: **Provider Hub** (assets, `PCR` policies, offers, publishing) and **Consumer Hub** (`My Acquired Assets`, `Catalog Subscription`, `Provider Catalog View`). |
| 28 | **LIDM** (Credential Manager) | `ds2-eu/credentialmanager` | Edge control plane alongside the EDC connector managing local IdentityHub DIDs, VC wallets, and credential issuance. |

### 7.7 Architectural Positioning of Iridescence
**Iridescence** operates as a **Tier 2 Precision Agriculture Copilot** over **LCAT**, uniting DS2's core principles into one accessible workspace:
- **RET-aligned** smart parameter retrieval (`page`, `pageSize`, `fromTime`, `toTime`) & unit/schema translation (`stremma` -> hectares, raw sensor codes -> plain farm language),
- **CLM-aligned** multilingual support (`EN`, `EL`, `SL`, `RO`),
- **DINS / DDT-aligned** data-quality awareness & privacy sanitization,
- **DVM-aligned** visual clarity (Geo-Map, inline bar charts, comparison matrix), packaged via **CONT** (`HelmRelease`).
