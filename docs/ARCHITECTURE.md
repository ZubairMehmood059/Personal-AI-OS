# Architecture

## Overview

Personal AI OS is a cross-platform personal productivity application with:
- **Frontend:** Expo / React Native (web + Android) using Expo Router and TypeScript.
- **Backend:** Java 21 Spring Boot REST API with JWT auth and PostgreSQL persistence.
- **Storage:** PostgreSQL for structured data; private file storage for workspace uploads (local disk verified, S3-compatible adapter implemented).

The frontend calls the backend over HTTP(S) (`/api/v1`) using a typed API client. There is no mock-data fallback in backend mode.

## System Diagram (logical)

```text
Expo Web / Android App (Expo Router, Zustand, TanStack Query)
    |
    | HTTPS (Bearer access token) + refresh token flow
    v
Spring Boot API (/api/v1, Spring Security, Validation)
    |
    +--> PostgreSQL 16 (Flyway migrations, user-owned records)
    |
    +--> Workspace file storage (local private dir or S3-compatible object storage)
    |
    +--> Optional SMTP provider (verification/reset emails)
    |
    +--> Optional AI provider (explicitly configured; no fake responses)
```

## Frontend Architecture

- **Routing:** `app/` uses Expo Router route groups:
  - `app/(auth)/` — welcome/login/register/forgot-password/onboarding.
  - `app/(tabs)/` — main tabs (home, modules, assistant, activity, profile).
  - `app/module/[module].tsx` — module screens (finance, productivity, study, career, workspace, automation).
- **UI/components:** `src/components/` organized by domain (glass UI, charts, module components, layout).
- **State:** Zustand stores in `src/state/` (auth, onboarding, theme, workspace, sync).
- **Server data:** TanStack Query used with typed API modules in `src/api/`.
- **API layer:** `src/api/client.ts` centralizes fetch, JSON parsing, auth header injection, refresh/retry behavior, and normalized `ApiError` handling. Domain modules (`finance.ts`, `workspace.ts`, etc.) map to backend contracts.
- **Session policy:** access token is kept in memory; refresh token is stored via `src/services/secure-storage.ts` (native SecureStore; web memory-only). Web refresh tokens are intentionally not persisted to localStorage/sessionStorage.

## Backend Architecture

- **Entry point:** `backend/src/main/java/com/personalaios/PersonalAiOsApplication.java`.
- **Security:** Spring Security stateless JWT filter chain (`SecurityConfig`, `JwtAuthFilter`, `JwtService`). Public endpoints are limited to health/actuator health and explicit auth endpoints; all other API endpoints require authentication.
- **Auth:** register/login/refresh/logout/forgot/reset/verify/resend-verification. Passwords are BCrypt-hashed. Refresh/reset/verification tokens are hashed in DB. Refresh rotation includes family reuse detection/revocation. Login throttling and lockout guards are DB-backed.
- **Domain modules:** each module has controller/DTO/service/repository/entity classes under `com.personalaios.<module>`.
- **Data access:** Spring Data JPA and parameterized JDBC (search uses named JDBC). User-owned queries are scoped by authenticated user ID.
- **Validation/errors:** Jakarta Bean Validation on DTOs/params and centralized `GlobalExceptionHandler` returning safe error payloads.
- **Migrations:** Flyway SQL migrations in `backend/src/main/resources/db/migration/` (`V1`..`V5`).

## Data / Storage Architecture

- **Primary DB:** PostgreSQL 16. Tables include users/settings/auth tokens, module domain tables, assistant threads/messages, activity/notifications, and workspace metadata.
- **Workspace files:** metadata is stored in `workspace_documents`; bytes are stored outside DB via `StorageProvider`.
  - `local` provider stores files under a private root (not publicly served).
  - `s3` provider uses AWS SDK S3-compatible client (adapter implemented; not live-verified in this repo evidence).
- **Uploads:** multipart upload, size-limited, server-side filename sanitization/content detection, authenticated download endpoint with safe content-disposition headers.

## Configuration / Deployment

- **Frontend env:** `.env.example` (`EXPO_PUBLIC_*` only). Real values go in local untracked env files.
- **Backend env:** `backend/.env.example` / environment variables. `AppProperties` + `ProductionStartupValidator` enforce required/unsafe settings.
- **Local/prod composition:** `docker-compose.yml` provides PostgreSQL + backend, optional Caddy edge profile (`deploy/Caddyfile`).
- **Ports (local default):** backend `8080`, web preview `4173`, PostgreSQL `5432`.

## Security Boundaries (implemented)

- Stateless JWT access tokens (short-lived) + rotating refresh tokens.
- Ownership checks by user ID on data access paths.
- CORS explicit allowlist (no wildcard), security headers, Swagger disabled by default.
- No committed secrets; `.env.example` templates only.
- Production hardening is partial and deployment-dependent; see `docs/SECURITY_AUDIT.md` and `docs/PRODUCTION_SECURITY_CHECKLIST.md`.
