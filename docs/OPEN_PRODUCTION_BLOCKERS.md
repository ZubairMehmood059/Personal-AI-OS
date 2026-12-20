# Open Production Blockers

Date: 2026-12-20
Repo: `D:\p`
Baseline audit-doc commit: `7b10390` (preserved). Batch 13 security remediation implemented after this baseline.

## Resolved in Batch 13 (code + tests)

| ID | Status | Blocker | Resolution evidence |
|---|---|---|---|
| B1 | Resolved (code/tests) | No rate limiting / brute-force protection on auth endpoints | DB-backed throttle counters + login failure guard/temporary lockout; 429 + Retry-After; integration tests (`AuthSecurityIntegrationTest`) |
| B2 | Resolved (architecture/code) / partial ops | Email verification/reset tokens not delivered to users | Real SMTP delivery via Spring Mail when configured; hashed expiring single-use tokens; resend-verification endpoint; explicit 503 when SMTP not configured (no fake delivery); local SMTP sink integration tests. Real external SMTP provider still NOT TESTED |
| B3 | Resolved (disabled safely) | Google sign-in incomplete / unsafe to expose as production login | Server endpoint returns 503 `GOOGLE_AUTH_DISABLED`; mobile Google button disabled/clearly unavailable; no fake token verification |
| B5 | Resolved (config-gated) | Swagger/OpenAPI publicly exposed | Swagger disabled by default (`SWAGGER_ENABLED=false`); when disabled, docs/UI paths denied by security config; test verifies non-public |
| B6 | Resolved | Refresh-token reuse not treated as compromise | Refresh token families + atomic rotation; reuse/rotated-token replay revokes family; concurrent refresh test |
| B7 | Resolved | Password reset does not revoke existing refresh sessions | Password reset revokes all active refresh tokens for user; integration test verifies |

## Remaining blockers (must resolve before production)

| ID | Severity | Blocker | Evidence | Recommended fix |
|---|---|---|---|---|
| B2-ops | High | Real SMTP provider not configured/verified in target environment | Local sink test passed; no real provider creds/run | Configure SMTP env vars in staging/prod, run real delivery test, monitor bounces/failures |
| B4 | High | Production deployment/security hardening baseline missing | No Docker/compose/IaC/runbook/TLS/proxy config in repo; minimal ops setup | Add deployment manifests, TLS termination, secret manager, backups, runbook, monitoring |
| B8 | Medium | S3-compatible storage not live-verified | S3 adapter implemented but never exercised against real provider | Run real provider/MinIO E2E (private bucket, authz, upload/download/delete) |
| B9 | Medium | Browser interactive E2E not executed | No browser automation/manual evidence; only TS/web export pass | Run Playwright/manual browser E2E for auth/reset/verify + CRUD + workspace upload/download/delete |
| B10 | Medium | Android physical-device E2E not executed | No device/emulator available | Run physical Android test for login, upload, download/open, delete, offline/error states |
| B11 | Medium | Automated coverage insufficient for several modules | 31 tests total; no dedicated integration suites for finance/study/career/productivity/automation/assistant | Add per-module integration + ownership/validation tests |
| B12 | Medium | Rate limiting is DB-backed single-DB mechanism (no Redis/distributed edge throttle) | Works for shared PostgreSQL deployments; no external gateway/WAF rate limit | Accept for single DB deployment or add gateway/WAF/Redis limiter for edge protection |
| B13 | Medium | Access tokens remain stateless until expiry after password reset/session revocation | Refresh tokens revoked; access JWT TTL remains 15 min | Keep short TTL (current), consider token version/denylist for immediate access revocation if required |

## Non-blocking but recommended

| ID | Severity | Item | Recommendation |
|---|---|---|---|
| N1 | Low | Forgot/reset/verify rate-limit subject uses email hash (good) but registration conflict still reveals account existence by contract | Consider neutral registration flow if product allows |
| N2 | Low | JWT parse failures swallowed silently | Add safe debug/metrics logging (no token logging) |
| N3 | Low | Password policy only min length 8 | Add stronger/breached-password policy |
| N4 | Medium | Health/metrics/tracing minimal | Add readiness/liveness/metrics/tracing/log correlation |
| N5 | Medium | CORS credentialed origins depend on env discipline | Keep strict allowlist; validate per environment |
| N6 | Medium | Local file storage default path is local disk | For production use durable/private volume or verified S3-compatible object storage |

## Verification status (Batch 13)

- Real PostgreSQL full suite: PASS (31/31) on existing test DB.
- Real PostgreSQL clean migration + full suite: PASS (31/31) on fresh DB (`personal_ai_os_b13_clean`, Flyway V1-V5).
- TypeScript: PASS.
- Expo web export: PASS.
- Real SMTP local sink delivery test: PASS.
- Real external SMTP provider: NOT TESTED / BLOCKED.
- Browser interactive E2E: NOT TESTED / BLOCKED.
- Android physical-device E2E: NOT TESTED / BLOCKED.
- Android build: NOT TESTED / BLOCKED.
- S3 live verification: NOT TESTED / BLOCKED (no credentials/provider).
