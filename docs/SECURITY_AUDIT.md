# Security Audit

Date: 2026-12-23
Repo: `D:\p`
Scope: full-stack review (Spring Boot backend, Expo/React Native mobile, Android config, Docker/Caddy deployment config). This is a remediation pass over the existing hardened baseline; it does not claim the application is hacker-proof or fully secure.

## Summary

| Severity | Finding | Status |
|---|---|---|
| High | DTO/input validation gaps across auth/user/module endpoints (unbounded strings, missing size/range/enum constraints) allowed oversized payloads, DB constraint failures (500), and weak input hygiene | **Fixed** (server-side `@Size`/`@Pattern`/`@Min`/`@Max`/`@Digits` constraints added; settings endpoint now validated) |
| High | Malformed JSON / missing params / DB integrity errors were not consistently mapped to safe 4xx responses | **Fixed** (global handlers for unreadable JSON, missing params, method validation, data integrity conflicts) |
| High | Login timing side channel (missing-user path skipped password hash compare) | **Fixed** (dummy BCrypt compare on missing/invalid-password path) |
| Medium | `/api/v1/auth/logout` required authenticated access token, preventing server-side refresh-token revocation when access token expired | **Fixed** (logout endpoint permitAll; refresh token still required in body) |
| Medium | CORS allowed credentials and production validator allowed localhost HTTP origins | **Fixed** (Bearer-token CORS no longer allows credentials; production validator rejects HTTP origins) |
| Medium | Sensitive/costly endpoints lacked abuse throttling (assistant send, workspace upload) | **Fixed** (DB-backed per-user throttles added) |
| Medium | BCrypt work factor used default (10) | **Fixed** (BCrypt strength set to 12) |
| Medium | Account registration returns conflict for existing email (account enumeration signal) | **Mitigated / residual** (endpoint is rate-limited and generic auth errors used elsewhere; existing API contract preserved; recommend out-of-band verification UX if product requires strict non-enumeration) |
| Medium | Access JWTs remain valid until expiry after logout/password reset (stateless JWT) | **Residual** (refresh sessions are revoked on logout/reset; access-token TTL is 15 minutes; full server-side access-token revocation requires token version/session state migration) |
| Medium | No request-body size limit at reverse proxy / limited JSON body size controls | **Partially fixed** (Caddy `request_body max_size`; Tomcat header/form/swallow limits; multipart limits already configured). JSON body size should be enforced by gateway/WAF in production. |
| Low | Android backup enabled in app config/manifest source | **Fixed in source config** (`allowBackup=false` in `app.config.ts`; managed Android manifest updated during local build/prebuild as applicable) |
| Low | Docker backend published port binding | **Already safe in compose** (`127.0.0.1:${BACKEND_PORT:-8080}:8080`) |
| Info | Security headers present (nosniff, frame deny, referrer no-referrer, permissions policy, CSP) | **Present** (backend + Caddy) |

## Validation / Authorization Review

- Protected endpoints require authentication by default (`SecurityConfig`); only explicit auth/public health endpoints are permitAll.
- User-owned records are queried by `userId`/`findByIdAndUserId` across finance/productivity/study/career/automation/assistant/activity/workspace services.
- Workspace download/delete paths verify ownership before storage access and do not expose raw storage paths.
- File uploads use server-side content detection, sanitized names, private storage keys, and max upload size checks.
- SQL access uses Spring Data/JPA and parameterized JDBC templates; no raw string-concatenated SQL with request data was identified.

## Auth / Session Review

- Passwords hashed with BCrypt (strength 12).
- Refresh tokens stored as SHA-256 hashes, rotated on refresh, revoked on logout; reuse detection revokes token family.
- Login brute-force protection: per-IP/email throttles and temporary lockout guard.
- Password reset and email verification tokens are hashed, expiring, single-use.
- Forgot/reset/verify responses are generic where possible; email delivery fails closed when SMTP is not configured.
- Google sign-in remains disabled (explicit 503) until real server-side token verification is configured.

## Mobile Review

- Tokens: refresh token stored via SecureStore abstraction (native SecureStore; web memory-only). Access token kept in memory.
- No token/secret logging found in `src/`.
- API base URL is env-configurable; production should use HTTPS.
- Android backup disabled in Expo config. Debug manifest allows cleartext only for debug builds.

## Tests Executed

- `mvn -q -DskipTests compile test-compile` (backend) — PASS.
- `mvn -q -Dtest=LocalFileStorageTest test` (backend) — PASS.
- `mvn -q -Dtest=AuthSecurityIntegrationTest test` (backend) — **BLOCKED**: Testcontainers/PostgreSQL context could not start because Docker is not available in this environment (`Failed to determine suitable jdbc url`). No code assertion failure observed before context bootstrap failure.
- `npm run typecheck` (mobile) — PASS.

## Remaining Risks / Blockers

- Docker/Testcontainers unavailable here, so DB-backed integration/security tests could not be executed in this session.
- Access tokens remain valid until short expiry (15 min) after logout/reset; refresh tokens are revoked.
- Registration endpoint still signals existing account via 409 for compatibility; rate-limited.
- JSON request size limiting is partial; enforce strict limits at reverse proxy/WAF/CDN.
- Production infrastructure (real SMTP, Cloudflare/WAF/rate limiting/TLS certs/firewall/private DB network) was not deployed/verified from this environment.
- Google OAuth remains intentionally disabled until real provider configuration and verification are implemented.
- Device physical install/auth QA was previously blocked by unavailable ADB device.

## Files Changed (this pass)

- `backend/src/main/java/com/personalaios/auth/dto/AuthDtos.java`
- `backend/src/main/java/com/personalaios/auth/AuthController.java`
- `backend/src/main/java/com/personalaios/auth/AuthService.java`
- `backend/src/main/java/com/personalaios/config/SecurityConfig.java`
- `backend/src/main/java/com/personalaios/config/ProductionStartupValidator.java`
- `backend/src/main/java/com/personalaios/common/GlobalExceptionHandler.java`
- `backend/src/main/java/com/personalaios/user/UserController.java`
- `backend/src/main/java/com/personalaios/search/SearchController.java`
- `backend/src/main/java/com/personalaios/workspace/WorkspaceController.java`
- `backend/src/main/java/com/personalaios/assistant/AssistantController.java`
- `backend/src/main/java/com/personalaios/*/*Dtos.java` (finance/productivity/study/career/automation/assistant/activity/workspace)
- `backend/src/main/resources/application-prod.yml`
- `deploy/Caddyfile`
- `docker-compose.yml` (reviewed; already localhost-bound)
- `app.config.ts`
- `android/app/src/main/AndroidManifest.xml` (local managed file; ignored by git)

No secrets were added to source or docs.

## Gitleaks scan (2026-12-23)

- Tool: `gitleaks` v8.24.2 (downloaded to temp, Windows x64)
- Command (git history + tracked files): `gitleaks detect --source D:\p --report-format json --report-path D:\Temp\opencode\gitleaks-history.json --redact --no-banner`
- Result: **PASS** (exit code 0). Output: `56 commits scanned`, `~2.63 MB scanned`, `no leaks found`.
- Additional checks: no tracked `.env`/keystore/private-key/APK files (except `.env.example` templates); no obvious token/private-key pattern hits in tracked files; no sensitive filenames found in git history.
- Limitation: this is not a guarantee of secret-free history; gitleaks rules cover common patterns. Rotate any credentials that were ever exposed outside git.
