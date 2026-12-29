# Personal AI OS

Personal AI OS is a cross-platform personal productivity operating system. It combines an Expo / React Native client (web + Android) with a Java Spring Boot + PostgreSQL backend to manage daily work across finance, productivity, study, career, workspace files, automation, assistant conversations, activity, search, and profile settings.

> **Status:** functional local/dev build with real backend integration. **Not production-ready**. See [docs/RELEASE_BLOCKERS.md](docs/RELEASE_BLOCKERS.md), [docs/SECURITY_AUDIT.md](docs/SECURITY_AUDIT.md), and [docs/FINAL_RELEASE_AUDIT.md](docs/FINAL_RELEASE_AUDIT.md).

## Table of Contents

- [Overview](#overview)
- [Core Features](#core-features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Environment Setup](#environment-setup)
- [Run Locally](#run-locally)
- [Commands](#commands)
- [API / Backend](#api--backend)
- [Security Notes](#security-notes)
- [Documentation](#documentation)
- [Future Updates](#future-updates)
- [License](#license)

## Overview

Personal AI OS provides a single workspace for personal operations:

- **Dashboard:** summary view across modules.
- **Finance:** accounts, budgets, goals, transactions.
- **Productivity:** tasks, reminders, routines, notes, goals.
- **Study:** courses, assignments, exams, study blocks.
- **Career:** goals, skills, milestones, projects, applications.
- **Workspace:** folders/documents, private file upload/download.
- **Automation:** workflows and run logs (safe local run recording; external side effects require configured integrations).
- **Assistant:** thread/message UI backed by a real AI provider only when configured (no fake AI responses).
- **Activity/Notifications:** activity feed and notification state.
- **Global Search:** cross-module search.
- **Profile/Settings:** profile and app settings.

## Core Features

- Real frontend-to-backend API integration (backend mode; no mock fallback in backend mode).
- JWT access + rotating refresh-token auth with server-side refresh-token revocation/rotation.
- User-owned data access (records scoped by authenticated user ID).
- PostgreSQL persistence with Flyway migrations.
- Private workspace file storage (local provider verified; S3 adapter implemented, not live-verified).
- Expo web export + Android native project support.

## Tech Stack

### Frontend
- **Expo SDK:** ~58.0.0
- **React:** 19.3.0
- **React Native:** 0.88.0
- **Expo Router:** ~58.1.0
- **TypeScript:** ~5.8.2 (strict)
- **State/data:** Zustand ^5.0.3, TanStack React Query ^5.66.9
- **UI/supporting libs:** React Native Reanimated, Gesture Handler, Safe Area Context, Screens, SVG, Expo Secure Store, Async Storage, Document Picker, File System, etc. (see `package.json`)

### Backend
- **Java:** 21
- **Spring Boot:** 4.2.0
- **Security:** Spring Security, JWT (`jjwt` 0.12.6), BCrypt
- **Data:** Spring Data JPA, PostgreSQL 16, Flyway
- **Validation/API:** Jakarta Validation, Spring Web MVC, Actuator
- **Storage/optional integrations:** AWS SDK S3 2.31.0 (adapter), Spring Mail (SMTP), OpenAI-compatible AI provider config
- **Docs:** springdoc OpenAPI (disabled by default)

### Tooling / Deployment
- Docker Compose (PostgreSQL + backend + optional Caddy edge profile)
- Caddy (optional reverse proxy/TLS profile)
- Maven (backend build/tests)
- Playwright script for browser E2E (`scripts/e2e-browser-smoke.mjs`)

## Project Structure

```text
D:\p
├─ app/                  # Expo Router routes (auth, tabs, module screens)
├─ src/                  # Frontend source
│  ├─ api/               # Typed API client/contracts/domain API modules
│  ├─ components/        # UI components by domain
│  ├─ state/             # Zustand stores
│  ├─ services/          # Session/secure-storage services
│  ├─ repositories/      # Sync/repository helpers
│  ├─ lib/ hooks/ theme/ navigation/ data/
├─ backend/              # Spring Boot API
│  ├─ src/main/java/com/personalaios/   # controllers/services/repos/entities/config
│  ├─ src/main/resources/db/migration/  # Flyway SQL migrations (V1..V5)
│  ├─ src/test/java/com/personalaios/   # tests
│  ├─ Dockerfile
│  ├─ pom.xml
│  └─ .env.example
├─ docs/                 # Architecture, API, security, deployment, audit/test evidence
├─ deploy/               # Caddyfile
├─ scripts/              # E2E and audit scripts
├─ plugins/              # Expo config plugins
├─ assets/               # icons/splash
├─ android/              # generated native Android project (gitignored/local)
├─ .env.example
├─ app.config.ts
├─ docker-compose.yml
├─ eas.json
├─ package.json
└─ README.md
```

For details, see [docs/PROJECT_STRUCTURE.md](docs/PROJECT_STRUCTURE.md) and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Prerequisites

- Node.js 24+ and npm 11+ (verified: Node v24.12.0 / npm 11.21.2)
- JDK 21
- PostgreSQL 16
- Android Studio + Android SDK (for Android builds)
- Docker (optional for compose; required for Testcontainers-based integration tests)

## Environment Setup

Copy templates locally (do not commit real `.env` files):

- Frontend: `.env.example` -> `.env`
- Backend: `backend/.env.example` -> `backend/.env`

### Frontend env (main)
- `EXPO_PUBLIC_AUTH_MODE=backend`
- `EXPO_PUBLIC_API_BASE_URL=...` (optional; platform defaults exist)

### Backend env (required)
- `DB_URL`
- `DB_USERNAME`
- `DB_PASSWORD`
- `JWT_SECRET` (>= 32 bytes)
- `ALLOWED_ORIGINS` (explicit origins; HTTPS in production)

Optional integrations are explicit: SMTP (email), AI provider, S3 storage, Google sign-in (disabled until real verification is configured).

## Backend URL (mobile/runtime)

- The Android app supports **runtime backend URL configuration** (no rebuild needed). On first launch (or Profile > Backend Connection), enter your deployed HTTPS API base URL, e.g. `https://api.your-domain.example/api/v1`.
- Runtime URL is stored securely on-device. HTTPS is required; localhost/loopback URLs are rejected.
- Optional: you can preconfigure `EXPO_PUBLIC_API_BASE_URL` at build time.
- Until a valid backend URL is configured, live API features show a backend-not-configured state (no fake/mock responses).

## AI Assistant (Gemini / OpenAI-compatible)

- AI keys are **server-side only** (backend env). Never put AI keys in the APK or `EXPO_PUBLIC_*`.
- For Gemini, set on the backend:
  - `GEMINI_API_KEY=<your-key>` (recommended)
  - Optional: `AI_PROVIDER=gemini`, `AI_MODEL=gemini-1.5-flash` (override), `AI_BASE_URL` (defaults to Gemini OpenAI-compatible endpoint)
- If no AI key is configured, non-AI modules still work and Assistant returns a clear "AI not configured" response.

## Run Locally

### 1) Start PostgreSQL
Use a local PostgreSQL 16 instance, or:
```powershell
cd D:\p
docker compose up -d postgres
```

### 2) Start backend
```powershell
cd D:\p\backend
# set required env vars (or use backend/.env)
mvn spring-boot:run
```
Health: `http://localhost:8080/actuator/health`

### 3) Run frontend (web)
No `web` npm script is defined. Verified path:
```powershell
cd D:\p
$env:EXPO_PUBLIC_AUTH_MODE='backend'
npx expo export --platform web --output-dir dist-web-local
npx --yes serve -s dist-web-local -l 4173
# open http://localhost:4173/welcome
```
Dev server alternative:
```powershell
npx expo start --web
```

### 4) Run Android
```powershell
cd D:\p
npm run android
```
For a physical device, set `EXPO_PUBLIC_API_BASE_URL` to a reachable LAN/HTTPS backend URL.

## Commands

### Frontend
```powershell
npm install
npm run start
npm run android
npm run typecheck
npm run audit:design-system
```

### Backend
```powershell
cd D:\p\backend
mvn spring-boot:run
mvn -DskipTests package
mvn test
```

### Docker Compose
```powershell
cd D:\p
docker compose up -d postgres
docker compose up -d --build backend
docker compose --profile edge up -d   # optional Caddy edge profile
```

### Android debug APK
```powershell
cd D:\p\android
$env:JAVA_HOME='C:\Program Files\Android\Android Studio\jbr'
$env:ANDROID_HOME='D:\Android\Sdk'
.\gradlew.bat assembleDebug --console=plain
```

### Android release build
`android/` is generated by Expo CNG and is not committed. Release builds use:
- `EXPO_PUBLIC_AUTH_MODE=backend` with optional `EXPO_PUBLIC_API_BASE_URL` (when unset, users configure the HTTPS backend URL at runtime via **Connect Backend**),
- release signing credentials in untracked `signing/android/keystore.properties`, `PAOS_ANDROID_RELEASE_*` environment variables, or GitHub Actions secrets via `.github/workflows/android-release-apk.yml`,
- Android adaptive + Material You monochrome launcher icons (`assets/icon.png`, `assets/adaptive-icon.png`, `assets/monochrome-icon.png`, 2027 edition).

Release builds fail with a clear error when signing is missing/invalid; `debug.keystore` is never used for release signing. See [docs/ANDROID_RELEASE_CONFIGURATION.md](docs/ANDROID_RELEASE_CONFIGURATION.md).

## API / Backend

- Base URL (default): `http://localhost:8080/api/v1`
- Auth: Bearer access token for protected endpoints.
- Main route groups: `/auth`, `/users`, `/dashboard`, `/finance`, `/productivity`, `/study`, `/career`, `/workspace`, `/automation`, `/assistant`, `/activity`, `/notifications`, `/search`, `/health`.

See [docs/API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md) and [backend/docs/api-contracts.md](backend/docs/api-contracts.md).

## Security Notes

- Do not commit `.env` files, credentials, tokens, keystores, or build outputs.
- CORS is allowlist-based; Swagger is disabled by default.
- Refresh tokens are stored hashed server-side and rotated; reset revokes refresh sessions.
- Web refresh token is memory-only (no localStorage/sessionStorage persistence).
- Production hardening requires real deployment controls (HTTPS, private DB, WAF/rate limits, secret manager, monitoring, backups). No "fully secure" claim is made.

See [docs/SECURITY_AUDIT.md](docs/SECURITY_AUDIT.md) and [docs/PRODUCTION_SECURITY_CHECKLIST.md](docs/PRODUCTION_SECURITY_CHECKLIST.md).

## Documentation

Start at [docs/README.md](docs/README.md).

Core docs:
- [Architecture](docs/ARCHITECTURE.md)
- [Project Structure](docs/PROJECT_STRUCTURE.md)
- [Development Guide](docs/DEVELOPMENT_GUIDE.md)
- [API Documentation](docs/API_DOCUMENTATION.md)
- [Security Audit](docs/SECURITY_AUDIT.md)
- [Production Security Checklist](docs/PRODUCTION_SECURITY_CHECKLIST.md)
- [Final Release Audit](docs/FINAL_RELEASE_AUDIT.md) *(not started)*

## Future Updates

Planned / not yet completed (requires implementation and verification):
- Final release audit execution and sign-off evidence.
- Production deployment verification (TLS, private DB, secrets manager, WAF/Cloudflare, backups/restore drill).
- Real SMTP provider configuration and end-to-end email delivery verification.
- Real AI provider production configuration/validation (if enabled).
- Google sign-in completion with server-side token verification.
- S3 live verification in a real environment.
- Physical Android device QA (install/login/offline/permissions) on target device.
- CI pipeline for automated typecheck/tests/build checks.

## Development / Contribution Notes

- Preserve existing architecture and working features.
- Use meaningful commits and do not commit secrets.
- Add Flyway migrations for schema changes (do not edit applied migrations destructively).
- Run `npm run typecheck` and backend tests before release changes.

## Author / Credits

- **Zubair Mehmood** — Project author

## License

No `LICENSE` file is currently included in this repository. Until a license is added, treat the project as **all rights reserved by the owner** (no permission granted for reuse/distribution beyond what GitHub/platform terms require for viewing the repository).
