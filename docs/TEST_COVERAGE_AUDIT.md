# Test Coverage Audit

Date: 2026-12-20
Repo: `D:\p` (HEAD after Batch 13 auth/security remediation; audit-doc baseline commit `7b10390`)

## Executed in this audit/remediation run

| Test / check | Command / context | Result |
|---|---|---|
| Backend full suite (real PostgreSQL, existing test DB) | `mvn test` (real PostgreSQL, `personal_ai_os_test`) | PASS - 31 tests, 0 failures, 0 errors |
| Clean Flyway migration + full suite (fresh DB) | `mvn test` (real PostgreSQL, fresh DB `personal_ai_os_b13_clean`, Flyway V1-V5) | PASS - 31 tests, 0 failures, 0 errors |
| Targeted auth security integration tests | `AuthSecurityIntegrationTest` + `AuthSmtpDeliveryIntegrationTest` (real PostgreSQL) | PASS |
| TypeScript | `npx tsc --noEmit` | PASS |
| Expo web export | `npx expo export --platform web --output-dir dist-web-b13` | PASS |
| Browser interactive E2E | N/A (no browser automation/manual run) | NOT TESTED / BLOCKED |
| Android physical-device E2E | N/A (no device/emulator) | NOT TESTED / BLOCKED |
| Android build | Not executed (no confirmed Android build pipeline/SDK run in this session) | NOT TESTED / BLOCKED |
| Real SMTP provider delivery (external provider) | Only local loopback SMTP sink used in automated test | PARTIALLY TESTED / BLOCKED for real provider |

Logs: `D:\Temp\opencode\b13_auth_tests2.log`, `D:\Temp\opencode\b13_full2.log`, `D:\Temp\opencode\b13_clean.log`.

## Automated test inventory (backend, 9 classes / 31 tests)

- `AuthControllerTest` - controller slice behavior (mocked web slice).
- `BackendApiIntegrationTest` - broad real-PostgreSQL integration: auth/profile/settings, workspace metadata+search, global search, dashboard summary, activity/notifications, cross-user isolation; updated for refresh-family reuse compromise behavior and disabled Google sign-in.
- `AuthSecurityIntegrationTest` - DB-backed rate limiting/lockout, refresh reuse => family revocation, concurrent refresh safety, password-reset revokes sessions + single-use reset token, SMTP-not-configured 503 for forgot/resend verification, invalid/expired/reused verification tokens, Google disabled, Swagger restricted.
- `AuthSmtpDeliveryIntegrationTest` - real SMTP delivery over local SMTP sink for forgot-password and resend-verification; neutral anti-enumeration responses; no email sent for unknown account on forgot-password.
- `JwtServiceTest` - JWT generation/parsing.
- `WorkspaceFileStorageIntegrationTest` - real multipart upload/download/delete, binary integrity/hash, validation, IDOR/auth, duplicate names, metadata-only legacy safety.
- `WorkspaceStorageFailureIntegrationTest` - controlled storage-provider failure cleanup/rollback.
- `storage/LocalFileStorageTest` - local storage key/path safety and basic IO behavior.
- `ArchitectureSmokeTest` - architecture/smoke guard.

## Coverage strengths

- Real PostgreSQL used by integration tests (no H2).
- Clean migration V1-V5 verified on a fresh database.
- Auth security critical paths now covered: rate-limit/lockout, refresh rotation, reuse detection/family revocation, concurrent refresh, password-reset session revocation, verification/reset token invalid/expired/reuse, SMTP-not-configured explicit 503, real SMTP delivery (local sink), Google disabled, Swagger disabled.
- Workspace file storage, search, activity/notifications, dashboard, and ownership isolation have integration evidence.

## Coverage gaps (remaining)

| Area | Current coverage | Gap / risk | Recommendation |
|---|---|---|---|
| Real external SMTP provider | Local loopback SMTP sink only | Provider/TLS/auth/network issues unverified | Run staged test with real SMTP creds (Mailpit/SES/SMTP provider) |
| Finance/Study/Career/Productivity/Automation/Assistant CRUD | Limited/indirect | Per-module integration/validation/ownership gaps remain | Add per-module integration + IDOR + invalid payload tests |
| S3-compatible storage | Not live-verified | Cloud path unproven | Run real provider/MinIO E2E |
| Mobile UI auth flows | TS/export only | No automated UI/E2E for login/reset/verify/disabled Google | Add UI tests/manual device checklist |
| Browser E2E | None | Real browser interactions unverified | Playwright smoke |
| Android physical-device E2E | None | Real device behavior unverified | Physical-device checklist |
| Distributed rate-limit behavior across instances | DB-backed design, single-node tests | Multi-instance runtime not load-tested | Staging multi-instance test |

## Real-environment / device coverage

- PostgreSQL: REAL (local PostgreSQL 16.10 test instance).
- Clean migration: REAL (fresh DB, V1-V5).
- Local file storage: REAL (existing Batch 11 evidence + storage tests).
- SMTP delivery: REAL local SMTP sink; external provider NOT TESTED.
- S3 object storage: NOT LIVE-VERIFIED.
- Browser: NOT TESTED.
- Android physical device: NOT TESTED/BLOCKED.

## Overall assessment

Coverage is **improved for core auth/security and existing audited flows**. It is **not sufficient for full production confidence** without real SMTP provider/staging, S3, browser/mobile E2E, and broader per-module integration coverage.
