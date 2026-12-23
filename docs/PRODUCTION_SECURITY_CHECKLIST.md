# Production Security Checklist

Use this checklist before public production exposure. This does not guarantee security.

## Secrets / Config
- [ ] Set strong random `JWT_SECRET` (>= 32 bytes), unique per environment.
- [ ] Set strong `POSTGRES_PASSWORD` / `DB_PASSWORD`; never commit `.env` files.
- [ ] Set `SPRING_PROFILES_ACTIVE=prod`.
- [ ] Set explicit HTTPS `ALLOWED_ORIGINS` only (no wildcard, no HTTP).
- [ ] Keep `SWAGGER_ENABLED=false` and `EXPOSE_ERROR_DETAILS=false`.
- [ ] Configure real SMTP (`MAIL_*`) for verification/reset; keep delivery fail-closed.

## Network / Edge
- [ ] Terminate TLS at trusted reverse proxy/CDN; enforce HTTPS only.
- [ ] Place backend behind Caddy/Nginx/WAF; do not expose backend directly to the public Internet.
- [ ] Keep PostgreSQL private (no public inbound). Docker compose binds DB/backend to localhost by default.
- [ ] Configure Cloudflare/WAF/rate limiting/bot protection if used; verify rules are active before claiming protection.
- [ ] Restrict origin firewall to proxy/CDN where possible.

## Auth / App
- [ ] Confirm login throttling/lockout and refresh-token rotation/reuse detection in deployed environment.
- [ ] Confirm password reset revokes refresh sessions.
- [ ] Confirm CORS preflight allows only trusted origins.
- [ ] Confirm upload limits and unsupported file types are rejected.
- [ ] Confirm logs do not contain passwords, tokens, reset links, or secrets.

## Data / Storage
- [ ] Use least-privilege DB user (no superuser for app runtime).
- [ ] Enable DB TLS in managed environments (`DB_URL` sslmode/required params as provider requires).
- [ ] Enable encrypted storage/volume backups; restrict backup access.
- [ ] Keep workspace object storage private; never serve upload paths as static public content.

## Mobile
- [ ] Set `EXPO_PUBLIC_API_BASE_URL` to HTTPS production API.
- [ ] Keep auth mode `backend` for production builds.
- [ ] Verify SecureStore token storage on physical device.
- [ ] Verify Android backup is disabled and debug cleartext is not present in release builds.

## Verification
- [ ] Run backend tests in CI with Docker/Testcontainers available.
- [ ] Run `npm run typecheck`.
- [ ] Perform authenticated/unauthenticated API smoke tests.
- [ ] Perform manual IDOR check with two test accounts.
- [ ] Verify expired/invalid/reused refresh tokens are rejected.
