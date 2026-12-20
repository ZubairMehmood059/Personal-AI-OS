# Browser E2E Setup

Date: 2026-12-20
Repo: `D:\p`

## Status

- Playwright test-runner infrastructure (`@playwright/test`) is **not installed** in package.json.
- Playwright CLI package is available via npx cache (1.66.1) and Chrome is installed locally.
- A standalone real-browser smoke script was added: `scripts/e2e-browser-smoke.mjs`.
- Automated browser execution in this session: **BLOCKED/NOT FULLY EXECUTED** (module resolution/runtime constraints in-session; no @playwright/test project setup). No fabricated results.

## Prerequisites

- Node/npm installed.
- Chrome/Chromium installed (or Playwright browsers installed).
- Real backend running against real PostgreSQL.
- Expo web build served (static) or Expo web dev server running.

## Setup (recommended)

```bash
npm install -D @playwright/test
npx playwright install chromium
```

Add script to package.json (manual, when approved):
```json
"test:e2e": "playwright test"
```

## Running the provided smoke script (real backend required)

```bash
# 1. Start real PostgreSQL + backend (real DB)
# 2. Serve web build, e.g. npx serve -s dist-web-check-final -l 4173
# 3. Run smoke script with Playwright package available
npx --yes --package=playwright@1.66.1 node scripts/e2e-browser-smoke.mjs
```

Env vars:
- `E2E_WEB_URL` (default `http://127.0.0.1:4173`)
- `E2E_API_URL` (default `http://127.0.0.1:8080/api/v1`)
- `E2E_OUT_DIR` (default `D:/Temp/opencode/b16-e2e`)
- `PW_CHANNEL` (default `chrome`)

## Coverage (current smoke script)

- Home load
- Registration attempt
- Login attempt
- Dashboard/main app visibility
- Navigation clicks: Finance/Study/Career/Productivity/Workspace/Automation/Settings
- Screenshots + console/page errors captured to output dir

## Gaps / next steps

- Convert smoke script to `@playwright/test` specs with fixtures.
- Add isolated test-user setup/teardown via real API.
- Cover full required scenarios: AI Assistant, CRUD persistence after refresh, Activity History, Global Search, Profile/Settings edits, theme switching, logout/session expiration, error/loading/empty states, responsive layout.
- Run in CI with real backend + disposable PostgreSQL.
