# Browser E2E Setup

Date: 2026-12-22 (Batch 16E update)
Repo: `D:\p`

## Status

- Real-browser Playwright suite executed: **PASS (48/48: smoke 10/10, comprehensive 38/38)** in Batch 16E against `http://localhost:4173` (Expo static export), `http://localhost:8080/api/v1` (real Spring Boot backend) and real PostgreSQL (`personal_ai_os_e2e`) using installed Chrome (Playwright `channel: 'chrome'`). Latest evidence: `D:\Temp\opencode\b16e-e2e\results.json` / `D:\Temp\opencode\b16e_e2e.log`.
- `@playwright/test` is not a project dependency; the `playwright` library is present in local `node_modules` (1.66.1) and is used by the standalone script `scripts/e2e-browser-smoke.mjs`.
- No mocked API responses are used.

## Prerequisites

- Node/npm installed, Chrome installed.
- Real PostgreSQL 16 running with schema migrated (Flyway V1-V5) by the backend.
- Real Spring Boot backend running on port 8080 with `DB_URL/DB_USERNAME/DB_PASSWORD/JWT_SECRET/ALLOWED_ORIGINS` set.
- Expo web export served on port 4173 (`dist-web-b16c`).

## Run (proven Batch 16E commands)

```powershell
# 1) real PostgreSQL + backend (env-driven; see README.md)
# 2) serve the built web export
cd D:\p
cmd /c "npx --yes serve -s dist-web-b16c -l 4173"
# open http://localhost:4173/welcome

# 3) run the real browser E2E (web/backend already running)
$env:E2E_WEB_URL='http://localhost:4173'
$env:E2E_API_URL='http://localhost:8080/api/v1'
$env:E2E_OUT_DIR='D:\Temp\opencode\b16e-e2e'
$env:PW_CHANNEL='chrome'
node scripts/e2e-browser-smoke.mjs
```

## Script behavior

- Creates a fresh user through the real registration UI for each run.
- Exercising real auth/onboarding/dashboard/modules navigation, per-module CRUD (create -> reload + re-login persistence -> update -> delete), Workspace real file upload/download SHA-256 compare/delete, Automation run/history, Activity notification seed/read/unread/dismiss, Assistant real thread + explicit provider-503 handling, profile/settings persistence, theme toggle, logout/protected-route redirect, responsive mobile/tablet checks, and console/network audit.
- Web refresh token is memory-only by design; reload is expected to return to `/welcome`. The script re-authenticates via the real UI after reloads, then verifies backend-persisted data.
- Output: `results.json`, `screenshots/`, and optional trace on failure under `E2E_OUT_DIR`.

## Notes / caveats

- Standalone Playwright-core script, not a `@playwright/test` suite.
- Creates test users/data; repeated runs against the same DB may hit the real auth rate limit. Use a fresh test DB or clear local `auth_throttle_counters`/`auth_login_guards` between runs; do not weaken production throttle settings.
- Assistant 503 is expected when no real AI provider is configured; the test asserts explicit error handling (no fake reply).
- Public web deployment is NOT TESTED; only local preview `http://localhost:4173` is verified.
