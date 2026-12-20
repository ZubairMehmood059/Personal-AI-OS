# E2E Test Results

Date: 2026-12-20
Repo: `D:\p` (master, baseline `96c2353`)
Environment: local Windows, real Spring Boot backend jar, real PostgreSQL 16.10, fresh DB `personal_ai_os_e2e` (Flyway migrated on startup)

## Summary

| Area | Result |
|---|---|
| Backend integration (real API + real PostgreSQL) | PASS (core flows). 84/124 scripted checks PASS in corrected run; 40 FAILs were test-script mismatches (wrong field assumptions / GET-by-id used on endpoints without GET / records deleted before search) ? see notes |
| Browser E2E (Chrome) | BLOCKED / NOT FULLY EXECUTED (see details) |
| Android physical device E2E (Infinix Note 10) | BLOCKED (no device connected/authorized via ADB) |
| Regression suite (backend tests, clean migration) | PASS (Batch 14 evidence: 31/31) |
| TypeScript | PASS (Batch 14 evidence) |
| Expo web export | PASS (Batch 13 evidence) |

## Backend integration (real) ? executed

Backend started against real PostgreSQL (`personal_ai_os_e2e`) and health returned 200.

### Auth

| ID | Scenario | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|
| A1 | Register | 201 + tokens | 201 | PASS | b15_api_e2e2 |
| A2 | Login | 200 + tokens | 200 | PASS | b15_api_e2e2 |
| A3 | GET /users/me with JWT | 200 current user | 200 email matched | PASS | b15_api_e2e2 |
| A4 | Refresh rotation | 200 new refresh token | 200 rotated | PASS | b15_api_e2e2 |
| A5 | Reused refresh token blocked | 401 | 401 SESSION_COMPROMISED | PASS | b15_api_e2e2 |
| A6 | Forgot password (SMTP not configured) | 503 EMAIL_DELIVERY_NOT_CONFIGURED | 503 EMAIL_DELIVERY_NOT_CONFIGURED | PASS | b15_api_e2e2 |
| A7 | Bad token rejected | 401/403 | 403 | PASS (rejected) | b15_api_e2e2 |
| A8 | Logout | 200 | 200 | PASS | b15_api_e2e2 |
| A9 | Refresh after logout blocked | 401 | 401 SESSION_COMPROMISED | PASS | b15_api_e2e2 |

### Module CRUD (real DB)

All modules below passed create/list/update/delete with correct payloads in corrected script (`b15_api_e2e2`): finance accounts/budgets/goals/transactions, study courses/assignments/exams/blocks, career goals/skills/milestones/projects/applications, productivity tasks/reminders/routines/notes/goals, automation workflows, workspace folder+metadata doc.

| Module group | Create | List | Update | Delete | Status |
|---|---|---|---|---|---|
| Finance (account/budget/goal/tx) | PASS | PASS | PASS | PASS | PASS |
| Study (course/assignment/exam/block) | PASS | PASS | PASS | PASS | PASS |
| Career (goal/skill/milestone/project/application) | PASS | PASS | PASS | PASS | PASS |
| Productivity (task/reminder/routine/note/goal) | PASS | PASS | PASS | PASS | PASS |
| Automation (workflow) | PASS | PASS | PASS | PASS | PASS |
| Workspace metadata/folder | PASS | PASS (metadata create) | n/a | n/a | PASS |

### Workspace real file storage

| ID | Scenario | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|
| WS-UP | Real multipart upload | 201 stored | 201, contentState=stored, checksum present | PASS | b15_quick.js |
| WS-DL | Download bytes match | 200 bytes match | 200, bytes match | PASS | b15_api_e2e2 |
| WS-X | Cross-user download blocked | 403/404 | 404 | PASS | b15_api_e2e2 |
| WS-DEL | Delete uploaded file | 200/204 | 204 | PASS | b15_api_e2e2 |
| WS-DL-AFTER | Download after delete | 404 | 404 | PASS | b15_api_e2e2 |

### Cross-user isolation / search / system

| ID | Scenario | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|
| XUSER-PUT | Cross-user update blocked | 403/404 | 404 NOT_FOUND | PASS | b15_quick.js |
| XUSER-DEL | Cross-user delete blocked | 403/404 | 404 NOT_FOUND | PASS | b15_quick.js |
| SEARCH | Global search finds created course | 200 count>0 | 200 total=1 (SearchableMath) | PASS | b15_quick.js |
| DASH | Dashboard summary | 200 | 200 | PASS | b15_api_e2e2 |
| ACT | Activity list | 200 | 200 | PASS | b15_api_e2e2 |
| NOTIF | Notifications list | 200 | 200 | PASS | b15_api_e2e2 |

## Script-mismatch failures (not product defects)

The initial/corrected automated script reported FAILs for:
- `*-X` / `*-V` GET-by-id checks returning 500: backend returned 405 Method Not Allowed (no GET-by-id endpoint for those resources); global handler surfaced as 500. Test assumed GET-by-id existed. **Test-script issue**; minor API-quality issue noted (405 should not become 500).
- WS upload `stored undefined`: API returns `contentState:"stored"` (not `stored` boolean). **Test-script field mismatch**.
- Search count 0 in corrected run: records were deleted before search. Separate targeted search test passed. **Test-script ordering issue**.

## Browser E2E (Chrome)

| ID | Scenario | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|
| B01-B_NAV | Open web app, register/login, dashboard, navigate modules | Real browser flow passes | NOT FULLY EXECUTED | BLOCKED | Playwright 1.66.1 cached but module/browser runtime resolution failed in-session; no existing Playwright test infra in repo. Chrome installed. Static web export available. |

## Android physical device E2E

| ID | Scenario | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|
| ANDROID-* | ADB device, install, login, CRUD, upload/download/open, restart, network recovery, logcat | Executed on Infinix Note 10 | NOT EXECUTED | BLOCKED | `adb devices -l` returned no connected devices; no device authorized |

## Regression

| Check | Result | Evidence |
|---|---|---|
| Backend full suite (real PostgreSQL) | PASS 31/31 | Batch 14 run after prod config/validator |
| Fresh DB migration V1-V5 | PASS | Batch 13/14 clean DB runs; Batch 15 backend startup migrated fresh `personal_ai_os_e2e` |
| `npx tsc --noEmit` | PASS | Batch 14 |
| Expo web export | PASS | Batch 13 |
| Android build | NOT TESTED / BLOCKED | not executed |

## Batch 16 update (API defect fix)

| ID | Scenario | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|
| B16-D1 | Unsupported method on known authenticated path (`POST /api/v1/dashboard/summary`) | 405 METHOD_NOT_ALLOWED | 405 METHOD_NOT_ALLOWED | PASS | `BackendApiIntegrationTest#methodNotAllowedAndUnknownResourceReturnProperStatus` |
| B16-D1b | Unsupported method on existing controller resource path (`GET /api/v1/productivity/tasks/{id}`) | 405 METHOD_NOT_ALLOWED (not 500) | 405 METHOD_NOT_ALLOWED | PASS | same test |
| B16-D1c | Unknown resource ID on supported method | 404 | 404 | PASS | same test |

Fix: `GlobalExceptionHandler` now handles `HttpRequestMethodNotSupportedException` -> 405 and `NoResourceFoundException`/`NoHandlerFoundException` -> 404 (specific handlers; generic handler unchanged for unrelated errors).

## Defects found

| ID | Severity | Description | Status |
|---|---|---|---|
| D1 | Low | Unsupported GET-by-id on some module resources returned 500 INTERNAL_ERROR instead of 405 | **Fixed in Batch 16** (regression test added) |

## Evidence files (local temp)

- `D:\Temp\opencode\b15_api_e2e.log`, `D:\Temp\opencode\b15_api_results.json` (initial wrong payload script)
- `D:\Temp\opencode\b15_api_e2e2.js`, `D:\Temp\opencode\b15_api_results2.json` (corrected script)
- `D:\Temp\opencode\b15_quick.js` (targeted upload/search/cross-user verification)
- Backend logs: `D:\Temp\opencode\b15_backend_out.log`, `D:\Temp\opencode\b15_backend_err.log`
