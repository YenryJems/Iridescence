# DS2 IDT Hackathon — Rules & Operational Constraints

## Key Submission & Technical Rules

1. **4-Minute Demo Video (Mandatory):**
   - Must clearly demonstrate the working solution end-to-end within 4 minutes.
   - Follow the beat-by-beat plan in `docs/DEMO_SCRIPT.md`.
2. **CONT Marketplace Packaging (+15 Bonus Points):**
   - Package the application as a single runnable container (`Dockerfile`, serving both React UI and FastAPI on port `8000`) and provide a Helm values descriptor (`deploy/helm-values-template.yaml`) for CONT Kubernetes deployment.
3. **Never Commit Secrets or API Keys:**
   - Keep `GEMINI_API_KEY`, `DS2_CONNECTOR_API_KEY`, and any DS2 credentials strictly inside local `.env` files or Kubernetes `Secret` objects.
   - `.gitignore` blocks `.env` and `.env.*` (except `.env.example`). Verify `git status` before every push.
4. **Use DARC for Dataset Discovery & Metadata:**
   - At kick-off, inspect the DS2 DARC (Data Resource Catalog) to gather authoritative dataset IDs, descriptions, agreement IDs, and Connector endpoint paths, then register them declaratively in `backend/config/datasets.json`.
5. **Adaptability Across All 15 Pilot Datasets:**
   - Do not hardcode pilot names, JSON keys, units, or endpoint URLs inside `backend/agent/`, `backend/connector/normalizer.py`, or `frontend/`.
   - Every layer must dynamically adapt to whatever entries exist in `backend/config/datasets.json`.
