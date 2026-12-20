# Security Audit

Date: 2026-12-20
Repo: `D:\p` (HEAD `f8c08fb`)
Scope: static audit + executed tests (no code changes)

## Method

- Reviewed auth/security/config/storage/controllers/services for ownership and validation patterns.
- Ran backend test suite on real PostgreSQL (existing DB and clean DB): 22/22 PASS.
- Did not run penetration tooling or browser/device E2E.

## Strengths observed

- **Stateless JWT auth** with required bearer token for `/api/v1/**` except explicit public auth/health/swagger endpoints (`SecurityConfig`).
- **Password hashing:** BCrypt (`PasswordEncoder` bean).
- **Refresh tokens:** random opaque token (48 bytes), SHA-256 hash stored, expiry, rotation on refresh, revocation on logout (`AuthService`).
- **Ownership/IDOR pattern:** controllers pass `CurrentUser.id()`; sampled services (finance/productivity/assistant/activity/workspace/search) query by `id + userId` and return 404 when not found.
- **Workspace file storage:** private server-side storage, server-generated opaque keys, filename sanitization, byte-based MIME detection, size limits, checksum, authenticated download, no public file route, no storage key/provider leak in DTO. (Verified by Batch 11 tests + live script.)
- **Validation:** Jakarta validation on DTOs/controllers; global exception handler returns sanitized errors.
- **SQL migrations:** Flyway enabled, `ddl-auto: validate`.
- **Secrets:** no secrets committed in audited config files; env vars used for DB/JWT/storage/mail/AI.

## Findings

### Critical / High

1. **No rate limiting / brute-force protection for auth endpoints**
   - Severity: High
   - Evidence: no rate limiter in codebase; `/auth/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, `/refresh` publicly accessible.
   - Affected files: `SecurityConfig.java`, `AuthController.java`, `AuthService.java`, `application.yml`
   - Remediation: add per-IP and per-account rate limits, exponential backoff/temporary lockout, audit logging, WAF/gateway throttling.

2. **Password reset / email verification tokens are not delivered**
   - Severity: High
   - Evidence: `AuthService.createEmailVerificationToken()` saves token only; `forgotPassword()` saves token and returns delivery-required message; no mail sender integration.
   - Affected files: `AuthService.java`, `AppProperties.java`, `application.yml`
   - Remediation: implement mail delivery with signed links, short TTL, one-time use (already), resend throttling, and environment checks.

3. **Google auth endpoint can be probed and is not safely feature-complete**
   - Severity: High
   - Evidence: endpoint exists publicly; returns 503/501 depending on config; no token verification.
   - Affected files: `AuthService.java`, `AuthController.java`, mobile auth UI (not fully audited here)
   - Remediation: hide behind feature flag until real Google ID token verification and account-linking policy are implemented.

4. **Swagger/OpenAPI is public**
   - Severity: Medium-High
   - Evidence: permitted by security config.
   - Affected files: `SecurityConfig.java`
   - Remediation: disable or restrict in production.

### Medium

5. **Refresh token reuse not escalated**
   - Severity: Medium
   - Evidence: revoked/reused token returns 401 but does not revoke all sessions/token family.
   - Affected files: `AuthService.java`, `RefreshToken.java`
   - Remediation: revoke all user refresh tokens on reuse; log security event.

6. **Password reset does not revoke existing sessions**
   - Severity: Medium
   - Evidence: `resetPassword()` updates password and marks reset token used only.
   - Affected files: `AuthService.java`
   - Remediation: revoke all refresh tokens for user after password reset/change; consider access-token invalidation strategy.

7. **No account lockout / MFA / compromised-password checks**
   - Severity: Medium
   - Evidence: password min length only (8); no lockout/MFA.
   - Affected files: `AuthDtos.java`, `AuthService.java`
   - Remediation: add password strength/breach checks and optional MFA; lockout/backoff.

8. **CORS is credentialed**
   - Severity: Medium
   - Evidence: `allowCredentials(true)` with env-provided origins. Safe only with strict origin allowlist.
   - Affected files: `SecurityConfig.java`, `AppProperties.java`
   - Remediation: validate origins at startup; disallow wildcard in prod; keep explicit env per environment.

9. **Public health endpoint and limited observability**
   - Severity: Medium
   - Evidence: `/actuator/health` public; details only when authorized; no metrics/tracing.
   - Affected files: `SecurityConfig.java`, `application.yml`
   - Remediation: split liveness/readiness; expose minimal public liveness only if needed.

10. **JWT error handling is silent**
   - Severity: Low
   - Evidence: `JwtAuthFilter` catches all exceptions and clears context.
   - Affected files: `JwtAuthFilter.java`
   - Remediation: safe debug logging/metrics by failure category.

### Data protection / storage

11. **Local storage root must be outside web root and backed up (operational)**
   - Severity: Medium
   - Evidence: local root configurable (`STORAGE_LOCAL_ROOT`); default `./data/workspace-uploads`; gitignored.
   - Affected files: `application.yml`, `.gitignore`, storage classes
   - Remediation: enforce non-public persistent volume, backup+restore with DB, permissions hardening.

12. **S3 mode not live-verified**
   - Severity: Medium
   - Evidence: code exists; no real cloud test.
   - Affected files: `S3ObjectStorage.java`, `StorageConfiguration.java`
   - Remediation: pre-prod verification against target bucket with least-privilege IAM and blocked public access.

## IDOR / ownership audit result

- Sampled and pattern-reviewed controllers/services: workspace, finance, productivity, assistant, activity, study, career, automation, search, dashboard, user settings. All use authenticated principal ID and user-scoped repository lookups.
- No endpoint found accepting client-supplied userId for resource ownership.
- Workspace download/delete/IDOR covered by automated tests (Batch 11) and live script.

## Blockers before production

- Add auth rate limiting/abuse controls.
- Complete email delivery/reset/verification flow.
- Disable or complete Google sign-in.
- Restrict swagger in prod.
- Revoke sessions on password reset and harden refresh reuse.
- Execute browser and Android E2E.
- Live-verify production object storage and backup/restore.
