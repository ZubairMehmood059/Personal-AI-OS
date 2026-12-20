# Security Operations

Date: 2026-12-20

## Security controls (current)

- JWT auth (HS256, issuer/expiry validation, strong secret required).
- BCrypt password hashing; refresh/reset/verification tokens stored as SHA-256 hashes.
- DB-backed auth rate limiting + temporary login lockout.
- Refresh token family reuse detection with family revocation.
- Password reset revokes refresh sessions.
- Real SMTP delivery only when configured; explicit 503 when not configured (no fake delivery).
- Google sign-in disabled until real server-side verification is implemented.
- Swagger disabled by default; denied when disabled.
- CORS explicit allowlist; no wildcard.
- Security headers: nosniff, DENY frame, no-referrer, permissions policy, CSP.
- Actuator exposure limited to health/info; health details hidden in prod.

## Secret management

- Keep secrets in secret manager / protected env injection.
- Required secrets: DB credentials, JWT secret, SMTP credentials (if enabled), S3 credentials (if enabled).
- Rotate secrets on schedule/incident; restart and smoke-test after rotation.
- Never commit `.env` or credentials.

## Logging / data handling

- Do not log passwords, JWTs, refresh/reset/verification tokens, SMTP/S3 secrets.
- Global exception handler returns sanitized errors (no internal details).
- Review logs for auth abuse (429/401 spikes), mail failures, storage failures.

## Monitoring / health

- Liveness/readiness: `/actuator/health/liveness`, `/actuator/health/readiness` (enabled in prod profile).
- External uptime check: `/api/v1/health` or actuator health via private monitoring.
- Alert on: elevated 5xx, auth 429 spikes, DB connection failures, disk/storage errors, mail delivery failures.

## Incident / recovery basics

- **Auth abuse:** keep rate limiting enabled; review IP/account patterns; rotate JWT secret if compromise suspected (forces re-auth).
- **Token compromise:** revoke refresh token families (automatic on reuse) / force password reset.
- **SMTP compromise:** rotate SMTP creds, disable mail sender, investigate bounce/delivery logs.
- **DB incident:** restore from latest verified backup (see DB backup/restore doc).

## Known limitations

- Real SMTP provider not live-verified in this environment (BLOCKED).
- S3 not live-verified (BLOCKED).
- No WAF/edge rate limiting configured here (app has DB-backed limiter).
- Stateless access JWTs remain valid until expiry after reset/revocation.
