# DS2 EcoPulse — 4-Minute Demo Video Script

**Target Duration:** 4:00 (240 seconds)  
**Presenter(s):** 3-person team (Pipes / Brain / Face)

---

## Beat 1: The Problem & Vision (0:00 – 0:45)
- **Visual:** Slide or live dashboard landing screen showing DS2 EcoPulse with multiple registered DS2 pilots loaded dynamically from the registry.
- **Narration:**
  - DS2 brings together 15 diverse data pilots across Europe—agriculture, urban air quality, water grids, energy, and more—each exposed through DS2 Connectors with different JSON schemas and technical metadata.
  - Non-technical stakeholders like farmers, municipal water engineers, and city officers cannot write API queries or parse nested JSON payloads.
  - **DS2 EcoPulse** sits on top of the DS2 IDT sandbox and translates live DS2 Connector streams into clear, trustworthy, multilingual insights—with zero hardcoded schemas.

## Beat 2: Live Connector Flow & Tool Trace UI (0:45 – 1:45)
- **Visual:** Select **Field Operator** persona and **English (EN)**. Click a dynamically generated quick-prompt chip for one pilot dataset.
- **Narration:**
  - Watch the right-hand **Connector Tool Trace** panel: EcoPulse resolves the dataset's `endpoint_path` and `agreement_id` from `datasets.json`, calls the DS2 Connector, and runs our schema-agnostic normalizer.
  - Point out the **Data Quality Badge** (score out of 100, missing values, stale timestamps, statistical outliers) and toggle between the **Table** and **JSON** preview.
  - Highlight how the Gemini AI response explains the numbers in plain operational language without exposing raw JSON complexity.

## Beat 3: Cross-Pilot Comparison (1:45 – 2:35)
- **Visual:** Switch persona to **Analyst** (or **City Officer**) and click or type a cross-pilot comparison prompt (e.g., comparing two or more registered pilots).
- **Narration:**
  - EcoPulse invokes `compare_datasets`, fetching multiple DS2 Connector endpoints concurrently and comparing shared metrics, record counts, and data health side by side.
  - Emphasize that if we add 5 more pilots to `datasets.json`, cross-pilot comparisons work immediately with zero code changes.

## Beat 4: Multilingual Accessibility Toggle (2:35 – 3:15)
- **Visual:** Switch the language dropdown to **EL (Greek)**, **SL (Slovenian)**, or **RO (Romanian)** and ask a follow-up question.
- **Narration:**
  - Because DS2 pilots operate across Greece, Slovenia, Romania, and beyond, local operators can ask questions and receive actionable insights in their native language—while the Tool Trace keeps full auditability of which DS2 agreements and endpoints were accessed.

## Beat 5: CONT Packaging & Kick-off Readiness (3:15 – 4:00)
- **Visual:** Briefly show `backend/config/datasets.json`, `Dockerfile` (multi-stage build serving React + FastAPI on port 8000), and `deploy/helm-values-template.yaml`.
- **Narration:**
  - Show how updating `datasets.json` swaps in new DARC pilot endpoints in seconds.
  - Highlight the single-container CONT packaging (`Dockerfile` + Helm values template) ready for deployment in the DS2 Marketplace.
  - **Closing:** "DS2 EcoPulse—turning sovereign inter-dataspace telemetry into human decisions, in any schema, in any language."
