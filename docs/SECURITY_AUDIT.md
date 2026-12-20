# Security Audit

Date: 2026-12-20
Repo: `D:\p`
Scope: backend auth/config/storage + mobile auth/workspace client (no secrets exposed). Batch 12 audit findings remediated in Batch 13.

## Summary

| Severity | Finding | Status |
|---|---:|---|
| High | No auth rate limiting / brute-force / abuse controls | **Resolved (Batch 13)** |
| High | Password reset / email verification tokens are not delivered; flows incomplete for users | **Resolved in code (SMTP delivery + resend + explicit 503 when unconfigured); real external SMTP provider NOT TESTED** |
| High | Google sign-in endpoint is incomplete and exposed as 503 stub | **Resolved (safely disabled, 503 GOOGLE_AUTH_DISABLED, mobile UI disabled)** |
| Medium | Refresh-token reuse is not treated as compromise (rotated/revoked token accepted path only rejects, does not revoke family/all sessions) | **Resolved (Batch 13)** |
| Medium | Password reset does not revoke existing refresh sessions / access sessions remain valid until expiry | **Partially resolved** (refresh sessions revoked on reset; stateless access tokens still valid until 15-min expiry) |
| Medium | Swagger/OpenAPI is publicly exposed in security config | **Resolved (Batch 13, disabled by default / denied when disabled)** |
| Medium | S3 storage adapter exists but has not been live-verified against a real provider/bucket | Open |
| Low | Registration conflict reveals account existence (common tradeoff) | Open (documented) |
| Low | Forgot-password/verification responses are neutral where delivery configured; explicit 503 when SMTP not configured (non-enumerating) | Resolved/acceptable |

## Implemented controls (Batch 13)

### Authentication / abuse protection
- DB-backed fixed-window rate limiting (`auth_throttle_counters`, Flyway V5) for register/login/refresh/forgot/reset/verify/resend/google endpoints.
- DB-backed login failure guard (`auth_login_guards`) with temporary lockout window (no permanent lockout). Applies per normalized email and per email+IP.
- Generic login failure response remains `INVALID_CREDENTIALS` / "Invalid email or password".
- Password reset / resend verification return neutral success message when account exists and mail is delivered; explicit `EMAIL_DELIVERY_NOT_CONFIGURED` (503) when SMTP is not configured (no fake delivery, no silent unusable tokens).
- `429 RATE_LIMITED` with `Retry-After` header.

### Refresh tokens / sessions
- Refresh tokens now include `family_id` (Flyway V5). Rotation is atomic (conditional revoke of active token row).
- Reuse of revoked/rotated refresh token revokes all active tokens in the family (independent transaction) and returns `401 SESSION_COMPROMISED`.
- Concurrent refresh: only one rotation can succeed; losers cannot create a second valid token.
- Logout revokes presented refresh token.
- Password reset revokes all active refresh tokens for the user.

### Email verification / password reset
- Real SMTP delivery via Spring Mail `JavaMailSender` (`AuthMailService`).
- Tokens are generated randomly, stored as SHA-256 hashes, expiring, single-use (`EmailVerificationToken`, `PasswordResetToken`).
- New endpoint: `POST /api/v1/auth/resend-verification` (rate-limited, neutral response).
- No tokens/passwords/secrets logged. SMTP failures return sanitized 503.

### Google sign-in
- Disabled by design (no fake verification). Endpoint returns `503 GOOGLE_AUTH_DISABLED` with clear message.
- Mobile UI button is disabled and labeled unavailable.

### JWT / CORS / headers / config
- JWT remains HS256 signed, issuer/audience/expiry/subject validated; secret loaded from env (`JWT_SECRET`), startup fails on weak/missing secret outside tests.
- Stateless Bearer auth; no auth cookies.
- CORS uses explicit `ALLOWED_ORIGINS` allowlist; startup rejects missing/blank/wildcard origins.
- Security headers added: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Permissions-Policy` (camera/microphone/geolocation/payment disabled), CSP `default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`.
- Swagger/OpenAPI disabled by default; when disabled endpoints are denied.
- Actuator exposure limited to health.

### Data/storage security (unchanged, still valid)
- Passwords BCrypt-hashed. Refresh/reset/verification tokens SHA-256 hashed at rest.
- Resource ownership enforced by user-scoped service/repository queries.
- Workspace files stored outside DB via `StorageProvider`; server-generated opaque keys; authenticated download; MIME/size validation; deletion scoped.

## Remaining security risks / gaps

- **Real SMTP provider not configured/verified in target environment** (High ops). Local sink test passed only.
- **Access JWT remains valid until expiry (15 min) after reset/revocation** (Medium). Refresh revocation is immediate.
- **Public registration conflict leaks account existence** (Low, contract tradeoff).
- **S3 adapter not live-verified** (Medium).
- **No deployment hardening/TLS/secret-manager/runbook in repo** (High).
- **No browser/mobile E2E security regression** (Medium).

## Evidence

- Code: `AuthService.java`, `AuthThrottleService.java`, `LoginGuardService.java`, `AuthMailService.java`, `AuthController.java`, `SecurityConfig.java`, `AppProperties.java`, `V5__auth_security_hardening.sql`.
- Tests: `AuthSecurityIntegrationTest` (rate limit/lockout, refresh reuse family revoke, concurrent refresh, reset revokes sessions, token invalid/expired/reuse, SMTP-not-configured 503, Google disabled, Swagger restricted), `AuthSmtpDeliveryIntegrationTest` (real local SMTP delivery + anti-enumeration).
- Real PostgreSQL: 31/31 PASS existing DB; 31/31 PASS fresh clean DB (V1-V5).

## Verdict

**Improved, not production-ready.** Critical auth abuse/reuse/reset-delivery control gaps were remediated in code/tests, but production SMTP/deployment hardening, S3 live verification, and device/browser E2E remain.
