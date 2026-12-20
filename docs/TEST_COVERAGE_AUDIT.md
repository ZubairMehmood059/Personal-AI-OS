# Test Coverage Audit

Date: 2026-12-20
Repo: `D:\p` (HEAD `f8c08fb`)

## Executed in this audit

| Test / check | Command | Result |
|---|---|---|
| Backend full suite (real PostgreSQL) | `mvn "-Dmaven.repo.local=D:\Temp\opencode\m2repo" test` (DB=`personal_ai_os_test`) | PASS ? 22 tests, 0 failures, 0 errors |
| Clean Flyway migration + full suite (fresh DB) | same, DB=`personal_ai_os_audit_clean` | PASS ? 22 tests, 0 failures, 0 errors |
| TypeScript | `npx tsc --noEmit` | PASS |
| Expo web export | `npx expo export --platform web --output-dir dist-web-b12-audit` | PASS |
| Browser interactive E2E | N/A (no harness/tool executed) | NOT TESTED / BLOCKED |
| Android physical-device E2E | N/A (no device/emulator) | NOT TESTED / BLOCKED |

Logs: `D:\Temp\opencode\b12_maven_full.log`, `D:\Temp\opencode\b12_maven_clean.log`.

## Existing automated tests (backend)

Located under `backend/src/test/java/com/personalaios` (7 test classes, 22 tests total):

- `AuthControllerTest` ? auth controller slice/behavior (mocked web slice style; not full DB integration).
- `BackendApiIntegrationTest` ? broad integration coverage (real PostgreSQL): auth/profile/settings, workspace metadata+search, global search, dashboard summary, activity/notifications, cross-user isolation for key flows.
- `JwtServiceTest` ? JWT generation/parsing.
- `WorkspaceFileStorageIntegrationTest` ? real multipart upload/download/delete, binary integrity/hash, validation, IDOR/auth, duplicate names, metadata-only legacy safety.
- `WorkspaceStorageFailureIntegrationTest` ? controlled storage-provider failure cleanup/rollback.
- `storage/LocalFileStorageTest` ? local storage key/path safety and basic IO behavior.
- `ArchitectureSmokeTest` ? architecture/smoke guard.

## Coverage strengths

- Real PostgreSQL used by integration tests (no H2).
- Clean migration V1-V4 verified on a fresh database.
- Auth, workspace file storage, search, activity/notifications, dashboard, and ownership isolation have meaningful integration evidence.
- Storage failure/cleanup path has an explicit test.

## Coverage gaps (important)

| Area | Current coverage | Gap / risk | Recommendation |
|---|---|---|---|
| Finance module CRUD | Indirect/limited | No dedicated integration tests for accounts/budgets/goals/transactions ownership + validation | Add CRUD + IDOR + invalid payload tests |
| Study module CRUD | Indirect/limited | Courses/assignments/exams/blocks not explicitly covered | Add CRUD + ownership tests |
| Career module CRUD | Indirect/limited | Goals/skills/milestones/projects/applications not explicitly covered | Add CRUD + ownership tests |
| Productivity module CRUD | Indirect/limited | Tasks/reminders/routines/notes/goals not explicitly covered | Add CRUD + ownership + kind-scope tests |
| Automation module | Indirect/limited | Workflow create/update/delete/run not explicitly covered | Add CRUD + run behavior + ownership tests |
| Assistant module | Limited | Thread/message endpoints, AI-not-configured behavior, ownership not fully covered | Add integration tests with AI provider stub/failure path |
| Auth edge cases | Partial | No tests for refresh reuse revocation, reset-password session revocation, rate limiting (absent), verify-email delivery flow | Add security-focused integration tests |
| User settings/profile | Partial | Some coverage in integration test; edge validation not exhaustive | Add validation/partial update tests |
| File storage S3 adapter | None live | Only local verified; S3 code untested against real provider | Add contract test with MinIO/S3 mock + one real pre-prod run |
| Mobile UI logic | None automated | No Jest/RTL tests; TS/export only | Add unit tests for API client/upload state/store logic |
| Browser E2E | None | Real browser interactions unverified | Add Playwright smoke (login, CRUD, upload/download/delete) |
| Android E2E | None | Real device file picker/upload/download/auth unverified | Run physical-device checklist |

## Real-environment / device coverage

- PostgreSQL: REAL (local PostgreSQL 16.10 test instance).
- Clean migration: REAL (fresh DB).
- Local file storage: REAL (integration + prior live packaged-jar checks).
- S3 object storage: NOT LIVE-VERIFIED.
- Browser: NOT TESTED.
- Android physical device: NOT TESTED/BLOCKED.

## Overall assessment

Coverage is **moderate for core audited flows** (auth/storage/search/activity) but **insufficient for full production confidence** across all modules and real client/device E2E.
