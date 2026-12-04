# DS2 IDT Hackathon — Rules & Operational Constraints

> Concise operational ruleset. Detailed portal, Helm, and Marketplace procedures live in [DS2_CATALOG_AND_PORTAL_GUIDE.md](DS2_CATALOG_AND_PORTAL_GUIDE.md) and `hacka context/`.

1. **4-Minute Demo Video (Mandatory):** Demonstrate end-to-end live flow within 4:00 per [DEMO_SCRIPT.md](DEMO_SCRIPT.md).
2. **Never Commit Secrets:** Keep `GEMINI_API_KEY` and all DS2 `<AUTHORIZATION_TOKEN>` values strictly in gitignored `backend/.env`. Share deployment secrets with mentors privately (email Elias) — never in public GitHub issues.
3. **Bounded DS2 Data Retrieval:** Never pull entire large datasets in a single unpaginated request. Cap `limit`/`pageSize` to `100`–`200` and use time-range filters (`start`/`end` or `fromTime`/`toTime`) where supported. Send offer tokens verbatim via `Authorization: <TOKEN>`.
4. **Zero Hardcoded Schemas:** All dataset IDs, names, endpoints, and centroids must come dynamically from `backend/config/datasets.json`.
5. **CONT Bonus Track Rules (No Debugging Process):**
   - Strictly **lowercase** Kubernetes/Helm names (`iridescence`, `iridescencecomponent1`) and explicit image tags (`"0.0.1"`).
   - Test the single container locally on port `8000` before exporting `.zip` + `.tar` to the DS2 Module Marketplace.
   - Open the mandatory GitHub issue (`Marketplace Published Agent iridescence`) in `ds2-eu/HackathonDS2` with a pending-approval screenshot.
6. **Git Discipline:** Follow [GIT_WORKFLOW.md](GIT_WORKFLOW.md) (feature branches, Conventional Commits, pre-push secret check, never force-push `main`).
