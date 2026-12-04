# DS2 IDT Hackathon — Rules & Operational Constraints

> Aligned with official organizer documentation extracted from `https://github.com/ds2-eu/HackathonDS2` into `hacka context/`.

## Key Submission & Technical Rules

1. **4-Minute Demo Video (Mandatory):**
   - Must clearly demonstrate the working solution end-to-end within 4 minutes.
   - Follow the beat-by-beat plan in `docs/DEMO_SCRIPT.md`.
2. **DS2 Local Catalog Data Retrieval Best Practices (`hacka context/localcatalog/README.md`):**
   - Acquire endpoints and tokens via **DS2 Portal -> Dash -> Local Catalog -> Consumer -> My Acquired Assets -> Request Access -> Use Saved Agreement -> Transfer with Saved Agreement -> Fetch Data**.
   - Send the offer's token via `Authorization: <AUTHORIZATION_TOKEN>`.
   - **Never retrieve an entire large dataset in a single request.** Use pagination (`page=1&pageSize=100` or `200`) and time-range filters (`fromTime`, `toTime`) wherever supported.
   - Note that the Local Catalog's **Show Data** preview only supports simple flat tables—always verify nested/paginated responses via `curl` or Postman.
3. **Never Commit Secrets or API Keys:**
   - Keep `GEMINI_API_KEY` and all DS2 Local Catalog `<AUTHORIZATION_TOKEN>` values strictly inside local `.env` files (never commit to public repositories).
   - `.gitignore` blocks `.env` and `.env.*` (except `.env.example`). Verify `git status` before every push.
   - If publishing to the DS2 Module Marketplace, share deployment secrets with mentors via email to **Elias** alongside the demo video (do not paste real secrets into public GitHub issues).
4. **CONT Helm Chart & Marketplace Publishing (Bonus — No Debugging Process):**
   - Package the app as a single runnable container (`Dockerfile`, serving both React UI and FastAPI on port `8000`) and test it locally before packaging.
   - Build the Helm chart from `hacka context/chart/hackathonmodule/` (FluxCD `HelmRelease` targeting `./charts/ds2modulebase4`, `version: '1.0.0'`).
   - **Strictly lowercase names only** (`a-z`, `0-9`, `-`) for chart name and `app.name`—uppercase/camelCase breaks Kubernetes namespace creation.
   - Always use an explicit image tag (e.g., `0.0.1`), zip the chart contents, export the container with `docker save -o <image>.tar ...`, and publish as an **on-premise asset** at `https://marketplacefrontend.central.ds2.icelab.cloud/`.
   - **Mandatory GitHub Issue:** Open an issue in `https://github.com/ds2-eu/HackathonDS2` titled `Marketplace Published Agent <name>` with deployment env variables and a screenshot of the asset pending approval—uploads without this issue are not considered.
   - Deployed sandbox URL pattern: `https://${app.name}.hackathon.ds2.icelab.cloud`.
5. **Adaptability Across All Pilot Datasets:**
   - Do not hardcode pilot names, JSON keys, units, or endpoint URLs inside `backend/agent/`, `backend/connector/normalizer.py`, or `frontend/`.
   - Every layer must dynamically adapt to whatever entries exist in `backend/config/datasets.json`.
6. **Getting Mentor Support:**
   - Open a GitHub issue in `https://github.com/ds2-eu/HackathonDS2` with your GitHub username and detailed reproduction context.
