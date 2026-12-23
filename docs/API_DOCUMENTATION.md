# API Documentation

Base URL (local default): `http://localhost:8080/api/v1`  
All endpoints except public auth/health endpoints require `Authorization: Bearer <accessToken>`.

> Detailed request/response contract notes also exist in `backend/docs/api-contracts.md`. This document summarizes the actual controller routes present in the codebase.

## Authentication

Public (no bearer token):
- `POST /auth/register` — register user (returns auth response/session payload)
- `POST /auth/login` — login
- `POST /auth/refresh` — rotate refresh token and issue new access token
- `POST /auth/logout` — revoke refresh token (refresh token in body; endpoint is public to allow logout after access-token expiry)
- `POST /auth/forgot-password` — request password reset (generic response)
- `POST /auth/reset-password` — reset password with token
- `POST /auth/verify-email` — verify email token
- `POST /auth/resend-verification` — resend verification (generic response)
- `POST /google` — Google sign-in endpoint (currently returns explicit `503 GOOGLE_AUTH_DISABLED` until real server-side verification is configured)

Auth behavior (implemented): BCrypt password hashing, JWT access tokens, hashed rotating refresh tokens, refresh reuse detection/family revocation, login throttling/lockout, hashed single-use reset/verification tokens.

## Users / Settings

- `GET /users/me` — current user profile
- `PATCH /users/me` — update profile (`fullName`)
- `GET /users/me/settings` — get user settings
- `PUT /users/me/settings` — update settings (validated: assistant tone/theme/glass intensity/pillars/onboarding)

## Dashboard

- `GET /dashboard/summary` — aggregated dashboard summary

## Finance (`/finance`)

- `GET /finance` — snapshot
- `POST /finance/accounts` / `PUT /finance/accounts/{id}` / `DELETE /finance/accounts/{id}`
- `POST /finance/budgets` / `PUT /finance/budgets/{id}` / `DELETE /finance/budgets/{id}`
- `POST /finance/goals` / `PUT /finance/goals/{id}` / `DELETE /finance/goals/{id}`
- `POST /finance/transactions` / `PUT /finance/transactions/{id}` / `DELETE /finance/transactions/{id}`

## Productivity (`/productivity`)

- `GET /productivity` — snapshot
- Tasks: `POST /productivity/tasks`, `PUT /productivity/tasks/{id}`, `DELETE /productivity/tasks/{id}`
- Reminders: `POST/PUT/DELETE /productivity/reminders...`
- Routines: `POST/PUT/DELETE /productivity/routines...`
- Notes: `POST/PUT/DELETE /productivity/notes...`
- Goals: `POST/PUT/DELETE /productivity/goals...`

## Study (`/study`)

- `GET /study` — snapshot
- Courses: `POST/PUT/DELETE /study/courses...`
- Assignments: `POST/PUT/DELETE /study/assignments...`
- Exams: `POST/PUT/DELETE /study/exams...`
- Blocks: `POST/PUT/DELETE /study/blocks...`

## Career (`/career`)

- `GET /career` — snapshot
- Goals: `POST/PUT/DELETE /career/goals...`
- Skills: `POST/PUT/DELETE /career/skills...`
- Milestones: `POST/PUT/DELETE /career/milestones...`
- Projects: `POST/PUT/DELETE /career/projects...`
- Applications: `POST/PUT/DELETE /career/applications...`

## Workspace (`/workspace`)

- `GET /workspace` — snapshot (folders + documents)
- `GET /workspace/search?q=...` — workspace document search
- Folders: `POST /workspace/folders`, `PUT /workspace/folders/{id}`, `DELETE /workspace/folders/{id}`
- Documents (metadata): `POST /workspace/documents`, `PUT /workspace/documents/{id}`, `DELETE /workspace/documents/{id}`
- Upload: `POST /workspace/documents/upload` (multipart form: `file`, optional `title/category/folderId`)
- Download: `GET /workspace/documents/{id}/download` (authenticated, private file stream)

## Automation (`/automation`)

- `GET /automation` — snapshot
- `POST /automation/workflows` / `PUT /automation/workflows/{id}` / `DELETE /automation/workflows/{id}`
- `POST /automation/workflows/{id}/run` — records a run; no external side effects without configured integrations

## Assistant (`/assistant`)

- `GET /assistant/threads`
- `POST /assistant/threads`
- `GET /assistant/threads/{id}`
- `DELETE /assistant/threads/{id}`
- `POST /assistant/threads/{id}/messages` — send message; requires real AI provider configuration (explicit 503 when not configured)

## Activity / Notifications (`/activity`, `/notifications`)

- `GET /activity`
- `GET /notifications`
- `POST /notifications`
- `PATCH /notifications/{id}/read`
- `DELETE /notifications/{id}`

## Search

- `GET /search?q=...&module=...&page=...&size=...` — global search across supported modules

## Health

- `GET /health` (API health)
- Actuator health endpoints are also exposed per Spring config (`/actuator/health`, `/actuator/health/**`)

## Error format

Errors are returned as JSON (`ApiError`) with fields such as:
- `timestamp`, `status`, `error`, `code`, `message`, `path`, `validationErrors` (when applicable)

Common security/validation behaviors:
- `400` validation/malformed request
- `401` invalid/missing/expired credentials
- `403` access denied
- `404` not found
- `409` conflict
- `413` upload too large
- `429` rate limited (`Retry-After` may be present)
- `503` provider/integration not configured (e.g., SMTP/Google/AI) or storage unavailable

## Security notes

- Do not send secrets in query strings. Use Authorization header for API access.
- CORS is allowlist-based (`ALLOWED_ORIGINS`).
- Swagger/OpenAPI is disabled by default and blocked in production config.
- Production deployment must enforce HTTPS, private DB, and edge/WAF/rate limits (see `docs/PRODUCTION_SECURITY_CHECKLIST.md`).
