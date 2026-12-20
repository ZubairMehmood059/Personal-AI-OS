# E2E Test Plan

Date: 2026-12-20
Repo: `D:\p` (master, baseline `96c2353`)
Tester: automated agent run (real local backend + real PostgreSQL)

## Environment

- OS: Windows
- Java: OpenJDK 21.0.10 (Android Studio JBR)
- Maven: 3.9.12
- Node: v24.12.0 / npm 11.21.2
- PostgreSQL: 16.10 binaries (`D:\Temp\opencode\pg16fast\pgsql`)
- Chrome: installed (`C:\Program Files\Google\Chrome\Application\chrome.exe`)
- ADB: `D:\Android\Sdk\platform-tools\adb.exe` (no device connected)
- Playwright package: npx cached 1.66.1 (browser binaries/module resolution not fully usable in-session)

## Scope

1. Real backend + real PostgreSQL integration (API-level E2E) for auth and all modules.
2. Browser E2E (Chrome) against Expo web build + real backend.
3. Android physical device E2E (Infinix Note 10) if connected/authorized.
4. Regression: backend tests, clean migration, TS check, web export.

## Test accounts/data

- Isolated test users created during run (`e2e_*@example.test`, `browser_*@example.test`).
- Dedicated DB: `personal_ai_os_e2e` (created fresh, Flyway migrated by backend startup).
- No production credentials used.

## Planned cases (high level)

- AUTH: register, login, /users/me, refresh rotation, refresh reuse rejection, invalid login, bad token, forgot-password (SMTP unconfigured => explicit 503), logout, refresh after logout.
- MODULE CRUD: finance (accounts/budgets/goals/transactions), study (courses/assignments/exams/blocks), career (goals/skills/milestones/projects/applications), productivity (tasks/reminders/routines/notes/goals), automation (workflows), workspace folders/metadata docs.
- Workspace files: real multipart upload, download bytes match, cross-user download blocked, delete, download-after-delete 404.
- Cross-user isolation: update/delete blocked for other user's resources.
- Search/dashboard/activity/notifications: real responses.
- Browser: app load, registration/login flow, dashboard visible, navigation to modules.
- Android: ADB device, install, login, navigation, CRUD, file upload/download/open, restart/session, network recovery, logcat.

## Execution rules

- No fake API/backend responses.
- No fabricated results/screenshots.
- Unexecuted tests marked BLOCKED/NOT TESTED.
