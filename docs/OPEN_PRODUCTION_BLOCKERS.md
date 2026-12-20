# Open Production Blockers

Date: 2026-12-20
Repo: `D:\p` (HEAD `f8c08fb`)
Rule: no code fixes applied in this audit; blockers listed for approval.

## Blockers (must resolve before production)

| ID | Severity | Blocker | Evidence | Affected files | Recommended fix |
|---|---|---|---|---|---|
| B1 | High | No rate limiting / brute-force protection on auth endpoints | No rate-limit implementation found; public login/register/forgot/reset/verify/refresh endpoints | `SecurityConfig.java`, `AuthController.java`, `AuthService.java` | Add rate limiting, lockout/backoff, abuse monitoring |
| B2 | High | Email verification/reset tokens not delivered to users | `AuthService` creates/stores tokens but sends no email; forgot-password returns config-needed message | `AuthService.java`, `application.yml`, `AppProperties.java` | Implement real mail delivery + resend/throttling + prod config checks |
| B3 | High | Google sign-in incomplete / unsafe to expose as production login | `googleSignIn()` returns 503/501; no server-side ID token verification | `AuthService.java`, `AuthController.java` | Implement full verification/account linking or hide feature |
| B4 | High | Production deployment/security hardening baseline missing | No Docker/compose/IaC/runbook/TLS/proxy config in repo; minimal ops setup | repo root / ops files (missing) | Add deployment manifests, TLS, secrets management, backups, runbook |
| B5 | Medium-High | Swagger/OpenAPI publicly exposed | Security permits `/v3/api-docs/**`, `/swagger-ui/**` | `SecurityConfig.java` | Disable in prod or gate by profile/auth/network |
| B6 | Medium | Refresh-token reuse not treated as compromise | Reused revoked token rejected but token family/sessions not revoked | `AuthService.java`, `RefreshToken.java` | Revoke all user/family refresh tokens on reuse |
| B7 | Medium | Password reset does not revoke existing refresh sessions | Reset updates password only; logout/access-token statelessness leaves session risk | `AuthService.java` | Revoke refresh tokens on reset/change; consider session versioning |
| B8 | Medium | S3-compatible storage not live-verified | S3 adapter implemented but never exercised against real provider | `S3ObjectStorage.java`, `StorageConfiguration.java`, storage docs | Run real provider E2E (authz, private bucket, upload/download/delete, backup) |
| B9 | Medium | Browser interactive E2E not executed | No browser automation/manual evidence; only TS/web export pass | mobile/web flows | Run Playwright/manual browser E2E for auth + CRUD + workspace upload/download/delete |
| B10 | Medium | Android physical-device E2E not executed | No device/emulator available | mobile workspace/auth flows | Run physical Android test for login, upload, download/open, delete, offline/error states |
| B11 | Medium | Automated coverage insufficient for several modules | 22 tests total; no dedicated integration suites for finance/study/career/productivity/automation/assistant | `backend/src/test/java/...` | Add per-module integration + ownership/validation tests |

## Non-blocking but recommended

| ID | Severity | Item | Recommendation |
|---|---|---|---|
| N1 | Low | Forgot-password message leaks "token was created" | Use neutral response |
| N2 | Low | JWT parse failures swallowed silently | Add safe debug/metrics logging |
| N3 | Low | Password policy only min length 8 | Add stronger/breached-password policy |
| N4 | Medium | Health/metrics/tracing minimal | Add readiness/liveness/metrics/tracing/log correlation |
| N5 | Medium | CORS credentialed origins depend on env discipline | Startup validation + strict per-env allowlist |

## Verification status

- Real PostgreSQL full suite: PASS (22/22) on existing DB.
- Real PostgreSQL clean migration + full suite: PASS (22/22) on fresh DB.
- TypeScript: PASS.
- Expo web export: PASS.
- Browser interactive E2E: NOT TESTED / BLOCKED.
- Android physical-device E2E: NOT TESTED / BLOCKED.
- S3 live verification: NOT TESTED / BLOCKED (no credentials/provider).
