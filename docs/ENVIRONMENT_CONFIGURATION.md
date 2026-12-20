# Environment Configuration

Date: 2026-12-20

## Source of truth

- Backend template: `backend/.env.example` (placeholders only).
- Mobile/Expo template: `.env.example`.
- Runtime config: `backend/src/main/resources/application.yml` + `application-prod.yml`.

Never commit real secrets. `.gitignore` ignores `.env`, `.env.local`, `.env.*.local`, `.env.production`, `backend/.env*`.

## Backend environment variables

### Required (all environments)

| Variable | Purpose | Notes |
|---|---|---|
| `DB_URL` | JDBC PostgreSQL URL | e.g. `jdbc:postgresql://host:5432/personal_ai_os` |
| `DB_USERNAME` | DB user | least-privilege app user |
| `DB_PASSWORD` | DB password | strong secret; no placeholder in prod |
| `ALLOWED_ORIGINS` | CORS allowlist | explicit origins, comma-separated, no `*` |
| `JWT_SECRET` | JWT signing secret | >= 32 bytes, random, secret-manager managed |

### Required/recommended runtime

| Variable | Default | Notes |
|---|---:|---|
| `SPRING_PROFILES_ACTIVE` | (none) | use `prod` in production |
| `SERVER_PORT` | 8080 | internal container/app port |
| `JWT_ISSUER` | personal-ai-os | stable issuer |
| `JWT_ACCESS_TOKEN_MINUTES` | 15 | short-lived access token |
| `JWT_REFRESH_TOKEN_DAYS` | 30 | refresh lifetime |
| `SWAGGER_ENABLED` | false | keep false in prod |
| `EXPOSE_ERROR_DETAILS` | false | keep false in prod |
| `APP_PUBLIC_BASE_URL` | http://localhost:8080 | HTTPS public base URL in prod (email links) |

### Auth abuse protection

| Variable | Default |
|---|---:|
| `AUTH_RATE_LIMIT_ENABLED` | true |
| `AUTH_RATE_LIMIT_WINDOW_SECONDS` | 900 |
| `AUTH_RATE_LIMIT_LOGIN_PER_IP` | 20 |
| `AUTH_RATE_LIMIT_REGISTER_PER_IP` | 10 |
| `AUTH_RATE_LIMIT_FORGOT_PER_IP` | 10 |
| `AUTH_RATE_LIMIT_RESET_PER_IP` | 10 |
| `AUTH_RATE_LIMIT_VERIFY_PER_IP` | 20 |
| `AUTH_RATE_LIMIT_REFRESH_PER_IP` | 60 |
| `AUTH_LOGIN_MAX_FAILURES` | 10 |
| `AUTH_LOGIN_FAILURE_WINDOW_SECONDS` | 900 |
| `AUTH_LOGIN_LOCK_SECONDS` | 900 |

### SMTP (required for real verification/reset delivery)

| Variable | Notes |
|---|---|
| `MAIL_HOST` | SMTP host |
| `MAIL_PORT` | usually 587 (STARTTLS) or 465 (SSL) |
| `MAIL_USERNAME` / `MAIL_PASSWORD` | provider credentials / app password |
| `MAIL_SMTP_AUTH` | default true |
| `MAIL_SMTP_STARTTLS` | default true |
| `MAIL_FROM` | verified sender |
| `MAIL_HEALTH_ENABLED` | enable only when mail is intentionally configured/monitored |

If SMTP is not configured, auth endpoints return explicit `503 EMAIL_DELIVERY_NOT_CONFIGURED` (no fake delivery).

### Workspace storage

| Variable | Default | Notes |
|---|---:|---|
| `STORAGE_PROVIDER` | local | `local` or `s3` |
| `STORAGE_LOCAL_ROOT` | /app/data/workspace-uploads (container) | must be on persistent volume |
| `STORAGE_MAX_UPLOAD_BYTES` | 20971520 | max file size |
| `STORAGE_MAX_REQUEST_BYTES` | 23068672 | multipart overhead |
| `STORAGE_S3_*` | empty | required when S3 mode selected (bucket/region; endpoint/keys as provider needs) |

### Optional

| Variable | Notes |
|---|---|
| `GOOGLE_CLIENT_ID` | keep empty until real Google verification is implemented/enabled |
| `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`, `AI_BASE_URL` | optional AI features |

## Secret handling / rotation

- Store secrets in a secret manager or CI/CD protected env vars.
- Rotate on schedule and on incident: DB password, JWT secret, SMTP credentials, S3 credentials.
- JWT secret rotation invalidates existing access tokens; refresh tokens may also become invalid depending on signing change (plan user re-login window).
- After DB/SMTP/S3 credential rotation, restart backend and verify health + smoke flows.
- Never print secrets in logs, tickets, or commits.

## Startup validation

`ProductionStartupValidator` fails fast for unsafe config:
- JWT secret too short / placeholder.
- Placeholder DB password in prod.
- Invalid storage provider/S3 config.
- Missing/unsafe CORS config; non-local HTTP origins in prod.
- Swagger/error-details enabled in prod.
- Rate limiting disabled in prod.
