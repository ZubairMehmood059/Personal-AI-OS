# Release Blockers

Date: 2026-12-20
Repo: `D:\p` (master, baseline `96c2353`)

## Blockers

| ID | Severity | Blocker | Status | Evidence |
|---|---|---|---|---|
| RB1 | High | Real external SMTP provider not configured/verified | OPEN/BLOCKED | No credentials/provider; forgot-password correctly returns 503 when unconfigured |
| RB2 | High | Production deployment/TLS/secret manager/backup runbook not executed on real infra | OPEN | Docs/scripts added only; no infra authorization/deploy |
| RB3 | Medium | S3-compatible storage not live-verified | BLOCKED | No credentials/bucket |
| RB4 | Medium | Browser E2E only partially executed | PARTIAL | Real Chrome Playwright smoke executed against real backend/PostgreSQL (10 PASS / 7 FAIL script-selector issues, 17 checks). Core load/register/login/dashboard + 5 module navigations passed. Full UI CRUD/assistant/search/activity/theme/logout/session-expiration/responsive coverage still incomplete. |
| RB5 | Medium | Android physical device E2E not executed (Infinix Note 10) | BLOCKED | No device connected via ADB; existing APK artifacts predate current HEAD; fresh build not completed in-session |
| RB6 | Medium | Per-module automated integration coverage still limited (beyond scripted API E2E) | OPEN | No dedicated per-module integration suites for all modules |
| RB7 | Low | Unsupported method on some resources returned 500 instead of 405 | FIXED (Batch 16) | Handler + regression test (`BackendApiIntegrationTest#methodNotAllowedAndUnknownResourceReturnProperStatus`) PASS |

## Passed in Batch 15

- Real backend started against real PostgreSQL 16.10 (fresh DB, Flyway migrated).
- Real API E2E: auth, CRUD for finance/study/career/productivity/automation/workspace metadata, real workspace upload/download/delete, cross-user isolation, search/dashboard/activity/notifications.
- Existing regression evidence: backend 31/31 PASS, TS PASS, web export PASS.

## Release recommendation

**NO-GO** for production/release until RB1-RB6 are resolved or explicitly accepted with staged rollout controls.
