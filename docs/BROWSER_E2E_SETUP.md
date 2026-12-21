# Browser E2E Setup

Date: 2026-12-21 (Batch 16C)
Repo: `D:\p`

## Status

- Playwright test-runner infrastructure (`@playwright/test`) is **not** installed as a project dependency.
- Playwright package is installed locally in `node_modules` (observed 1.66.1) and system Chrome is available.
- Real-browser E2E script: `scripts/e2e-browser-smoke.mjs`.
- Batch 16C execution: **PASS** (48/48) against real Expo web export + real Spring Boot backend + real PostgreSQL + real Chrome. No mocked API responses.

## Prerequisites

- Node/npm installed.
- Chrome installed (script uses Playwright `channel: 'chrome'`).
- Real PostgreSQL running and reachable.
- Real backend running against real PostgreSQL.
- Static Expo web export served (or equivalent web URL).

## Run (Batch 16C proven command)

```powershell
# from D:\p
# 1) real Postgres + backend must be running (see backend/.env.example and Batch 16C report)
# 2) serve the built web export
cmd /c "npx --yes serve -s dist-web-b16c -l 4173"

# 3) run the real browser E2E
$env:E2E_WEB_URL='http://localhost:4173'
$env:E2E_API_URL='http://localhost:8080/api/v1'
$env:E2E_OUT_DIR='D:\Temp\opencode\b16c-e2e-final'
$env:PW_CHANNEL='chrome'
node scripts/e2e-browser-smoke.mjs
```

## Script behavior

- Creates a fresh user through the real registration UI for each run.
- Exercises real auth, onboarding gate, dashboard/modules navigation, per-module CRUD (create/reload+re-login persistence/update/delete), Workspace real file upload/download SHA-256 compare/delete, Automation run/history, Activity notification seed/read/unread/dismiss, Assistant real thread + explicit provider-503 handling, profile/settings persistence, theme toggle, logout/protected-route redirect, responsive mobile/tablet checks, and console/network audit.
- Web refresh token is memory-only by design; reload is expected to return to `/welcome`. The script re-authenticates through the real UI after reloads, then verifies backend-persisted data.
- Output: `results.json`, `screenshots/`, and optional trace on failure under `E2E_OUT_DIR`.

## Notes / caveats

- This is a standalone Playwright-core script, not a `@playwright/test` suite.
- The script uses real backend APIs and a real DB; it creates test users/data and may trip real auth throttles on repeated runs against the same DB. For the Batch 16C final pass, local test DB `auth_throttle_counters` was cleared before rerun after an expected real 429 from repeated attempts.
- Assistant 503 is expected when no real AI provider is configured; the test asserts explicit error handling (no fake reply).
