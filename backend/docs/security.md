# Security (Implemented)

- Stateless JWT authentication (Bearer token), issuer/secret/expiry from env.
- BCrypt password hashing.
- Refresh tokens stored as SHA-256 hashes, rotated on refresh, revoked on logout.
- Email verification/reset tokens stored as hashes with expiry/used flags.
- User ownership enforced by user-scoped repository queries and service checks.
- No client-supplied user ID trusted for authorization; user derived from SecurityContext.
- Passwords/tokens/secrets not logged by application code.
- Google sign-in endpoint does not fake success; returns explicit config/implementation error until real server-side ID token verification is configured.
- Forgot-password endpoint does not reveal account existence by email delivery side effect; delivery is blocked without mail config.

## Gaps / not complete
- Rate limiting for sensitive endpoints.
- Full Google ID token verification.
- Real email delivery provider.
- Idempotency keys.
- Comprehensive authorization integration tests against PostgreSQL.
