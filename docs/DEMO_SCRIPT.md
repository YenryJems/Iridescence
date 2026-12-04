# Iridescence — 4-Minute Demo Video Script

**Target Duration:** 4:00 (240 seconds)  
**Presenter(s):** 3-person team (Pipes / Brain / Face)

---

## Beat 1: The Problem & Vision (0:00 – 0:45)
- **Visual:** Live Iridescence dashboard landing screen showing real DS2 Local Catalog data offers loaded dynamically from `datasets.json`.
- **Narration:**
  - DS2 connects diverse European data offers—agriculture, urban air quality, water grids, energy, and more—accessible through the **DS2 Local Catalog** with different nested or paginated JSON schemas (often 200,000+ records per offer).
  - Non-technical stakeholders like farmers, municipal water engineers, and city officers cannot run `curl` commands with authorization tokens or parse paginated JSON envelopes.
  - **Iridescence** sits on top of the DS2 IDT sandbox and translates live DS2 data offers into clear, trustworthy, multilingual insights—with zero hardcoded schemas.

## Beat 2: Live Local Catalog Connector Flow & Tool Trace UI (0:45 – 1:45)
- **Visual:** Select **Field Operator** persona and **English (EN)**. Click a dynamically generated quick-prompt chip for one live DS2 Data Offer.
- **Narration:**
  - Watch the right-hand **Connector Tool Trace** panel: Iridescence resolves the offer's endpoint and saved agreement metadata from `datasets.json`, fetches a bounded page (`pageSize=100`) using the Local Catalog API token, and runs our schema-agnostic normalizer.
  - Point out the **Data Quality Badge** (score out of 100, missing values, stale timestamps, statistical outliers) and toggle between the **Table** and **JSON** preview.
  - Highlight how Gemini explains the numbers in plain operational language without exposing raw JSON complexity.

## Beat 3: Cross-Pilot Comparison (1:45 – 2:35)
- **Visual:** Switch persona to **Analyst** (or **City Officer**) and click or type a cross-pilot comparison prompt comparing two or more registered DS2 offers.
- **Narration:**
  - Iridescence invokes `compare_datasets`, fetching multiple DS2 endpoints concurrently and comparing shared numeric metrics, record volumes, and data health side by side.
  - Emphasize that onboarding additional DS2 Local Catalog offers only requires adding entries to `datasets.json`—zero agent or UI code changes.

## Beat 4: Multilingual Accessibility Toggle (2:35 – 3:15)
- **Visual:** Switch the language dropdown to **EL (Greek)**, **SL (Slovenian)**, or **RO (Romanian)** and ask a follow-up question.
- **Narration:**
  - Because DS2 pilots operate across Greece, Slovenia, Romania, and beyond, local operators can ask questions and receive actionable insights in their native language—while the Tool Trace preserves full auditability of which DS2 endpoints and agreements were queried.

## Beat 5: CONT Packaging, Marketplace & Sandbox Deployment (3:15 – 4:00)
- **Visual:** Briefly show `backend/config/datasets.json`, `Dockerfile` (single-container React + FastAPI on port `8000`), the FluxCD `HelmRelease` chart (`ds2modulebase4`), and (if deployed) the live DS2 Marketplace listing / sandbox URL (`https://iridescencecomponent1.hackathon.ds2.icelab.cloud`).
- **Narration:**
  - Show how updating `datasets.json` swaps in new DS2 Local Catalog offers in seconds.
  - Highlight our single-container CONT packaging using the official `ds2modulebase4` FluxCD Helm chart, published as an on-premise asset to the **DS2 Module Marketplace**.
  - **Closing:** "Iridescence—turning sovereign inter-dataspace telemetry into human decisions, in any schema, in any language."
