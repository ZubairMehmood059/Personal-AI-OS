# Security Audit (Batch 6)

Date: 2026-03-13
Repo: D:\p
HEAD: ea263ca
Scope: static audit of backend/mobile integration + available runtime tests. No exploitative changes.

## Backend security controls observed

### Auth / JWT
- Spring Security stateless JWT filter chain (`SecurityConfig`, `JwtAuthFilter`, `JwtService`).
- Public endpoints limited to health/docs and auth register/login/refresh/forgot/reset/google/verify-email. All others require authentication.
- Access token is short-lived (config `accessTokenMinutes`, default 15). Refresh tokens are stored server-side (hashed) with expiry/revocation.
- Passwords hashed with BCrypt.

### Authorization / ownership
- Domain services/controllers use current user id and user-scoped repository lookups (`findByIdAndUserId` pattern observed in finance/productivity/study/career/workspace services). Cross-user access returns not-found in tested paths (404), reducing IDOR/oracle risk.
- Two-user isolation passed for finance/study/career/workspace/productivity via real API tests in prior batches and workspace in this session.

### Input validation
- Bean validation annotations present on DTOs/controllers (`@Valid`, `@NotBlank`, etc.). Backend tests include invalid payload validation case.

### CORS / transport assumptions
- CORS configured via allowed origins property; credentials allowed. Production origin configuration must be set correctly in deployment env.
- Mobile uses HTTPS-capable API base config; local dev uses localhost.

### Token storage (mobile)
- Native: SecureStore (`src/services/secure-storage.ts`).
- Web: in-memory only (no localStorage persistence) to avoid XSS-token theft persistence; limitation is session loss on reload.

### Error handling
- API client normalizes backend payloads; treats 401/403 without payload as token rejection only for refresh handling (does not classify as domain ACCESS_DENIED). This prevents false permission assumptions.

## Findings / risks

| Severity | Finding | Evidence | Status |
|---|---|---|---|
| Medium | Web auth session is memory-only | `secure-storage.ts` web fallback | Known limitation; safer than localStorage but poor UX on reload |
| Medium | No global rate limiting / brute-force protection evident | SecurityConfig/AuthService inspection | Not implemented in code reviewed |
| Medium | Forgot-password/reset/email verification flows depend on mail config; mail not configured in local env | Batch 1 report / env | Functional paths exist but not end-to-end verified with real mail |
| Medium | Assistant backend/mobile integration incomplete; assistant UI local demo | `app/(tabs)/assistant.tsx`, no backend calls | Not a data leak, but feature integrity risk |
| Medium | Automation execution is local-engine driven; backend run endpoint not wired | `workspace-store.ts` local `runAutomationWorkflow`, `runBackendWorkflow` unused | Could diverge from backend-authoritative behavior |
| Low | Activity/notifications backend endpoints exist but mobile UI not wired | `src/api/activity.ts` unused outside API | Dead/incomplete surface |
| Low | Some sync banners/messages were added incrementally; not every module has identical UX states | screen audits | UX consistency risk, not security |
| Low | JWT secret/DB/mail secrets are env-driven; must not be committed | `.env` ignored patterns present | No secrets committed observed in audited commits |
| Info | Google sign-in unavailable by backend config | auth flow | Honest UI; not a vulnerability |

## IDOR / ownership audit (evidence)
- Backend services use user-scoped lookups. Real API tests passed for cross-user isolation (finance/productivity/study/career/workspace). Search endpoint also user-scoped and returned empty for other user.
- No direct object access by raw ID without user scope was identified in sampled service methods.

## Sensitive logging
- No obvious token/password logging found in sampled code. Normal request logging may exist via framework defaults; production logging config should be reviewed.

## Recommended next security priorities
1. Add rate limiting/lockout for auth endpoints.
2. Complete assistant/automation/activity/notification wiring or hide/label unfinished surfaces.
3. Add backend tests for ownership on every endpoint class (some already covered).
4. Configure production CORS/origins/secrets and mail provider.
5. Consider refresh-token rotation reuse detection hardening review.
