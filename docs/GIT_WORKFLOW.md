# Git & GitHub Workflow — Professional Team Practices

This guide defines the standard Git and GitHub workflow for the **Iridescence** 3-person team (`https://github.com/YenryJems/Iridescence.git`) to prevent merge conflicts, protect `main`, and ensure zero secrets are ever leaked.

---

## 1. Repository & Remote Setup

Ensure your local `origin` points to the current repository URL:

```bash
git remote -v
# If still pointing to the old URL, update it:
git remote set-url origin https://github.com/YenryJems/Iridescence.git
```

---

## 2. Branching Strategy (Never Develop Directly on `main`)

`main` must always remain **runnable and demo-ready**. Do all work on short-lived branches created from the latest `main`:

```bash
git checkout main
git pull --rebase origin main
git checkout -b feat/data-local-catalog-auth
```

### Branch Naming Convention
Use lowercase kebab-case with a clear prefix matching your role in [ROLES.md](ROLES.md):

| Prefix | Purpose | Example |
|---|---|---|
| `feat/` | New feature or capability | `feat/ui-leaflet-geo-map` |
| `fix/` | Bug fix | `fix/normalizer-empty-items` |
| `docs/` | Documentation updates | `docs/update-demo-script` |
| `refactor/` | Code cleanup with no behavior change | `refactor/orchestrator-i18n` |
| `chore/` | Tooling, Docker, Helm, dependencies | `chore/helm-ds2modulebase4` |

---

## 3. Conventional Commit Messages

Write clear, imperative commit messages using [Conventional Commits](https://www.conventionalcommits.org/):

```text
<type>(<scope>): <concise summary>
```

**Good examples:**
- `feat(connector): support per-offer endpoint_url and pagination params`
- `feat(ui): render inline Leaflet geo-map and comparison matrix in chat`
- `fix(agent): prevent generic keyword overlap during quality intent routing`
- `docs(workflow): add GitHub branching and pre-push checklist`

**Avoid:** `wip`, `update`, `fix stuff`, `final2`.

---

## 4. Pre-Push Safety & Secret Hygiene Checklist

Before **every** commit and push, run:

```bash
git status
git diff --staged
```

Verify all 4 checks pass:
1. **Zero Secrets Staged:** Confirm `.env`, `backend/.env`, `GEMINI_API_KEY`, and DS2 Local Catalog `Authorization` tokens are **never** staged.
2. **Zero Local/Build Artifacts Staged:** Confirm `/agent/`, `backend/.venv/`, `frontend/node_modules/`, `frontend/dist/`, and `__pycache__/` are excluded.
3. **File Ownership Respected:** Confirm you only modified files in your role's directory (see [ROLES.md](ROLES.md)), or coordinated with the owner first.
4. **Local Verification Passed:**
   - Backend: `GET /api/health`, `GET /api/datasets`, and `POST /api/chat` return `200 OK`.
   - Frontend: `npm run build` succeeds with zero errors.

---

## 5. Pushing & Opening a Pull Request

1. **Sync with latest `main` before pushing** (keeps history clean and resolves conflicts locally):
   ```bash
   git fetch origin
   git rebase origin/main
   ```
2. **Push your feature branch:**
   ```bash
   git push -u origin <your-branch-name>
   ```
3. **Open a Pull Request on GitHub:**
   - Write a short summary of **what changed** and **how you tested it** (include a screenshot for UI changes).
   - Request review from **1 teammate** (takes 2 minutes and catches broken contracts early).
   - Merge using **Squash and merge** so `main` stays linear and easy to revert if needed.
4. **Delete the merged branch** (on GitHub and locally):
   ```bash
   git checkout main
   git pull --rebase origin main
   git branch -d <your-branch-name>
   ```

---

## 6. Rules for Safe History & Emergencies

- **Never run `git push --force` on `main`.**
- If you must update an already-pushed **personal feature branch** after a rebase, use `--force-with-lease` (never bare `--force`):
  ```bash
  git push --force-with-lease origin <your-branch-name>
  ```
- **If a secret or token is accidentally pushed:**
  1. **Immediately revoke/rotate** the leaked key or token first (assume it is compromised the moment it hits GitHub).
  2. Notify the team, remove it from history, and move it into local `.env`.
