# Development Guide

## Prerequisites

- Node.js 24 + npm 11 (verified in repo docs: Node v24.12.0 / npm 11.21.2)
- JDK 21 (for backend and Android Gradle builds)
- PostgreSQL 16 (local or Docker)
- Android Studio / Android SDK for Android builds (SDK path used in this project: `D:\Android\Sdk`)
- Chrome (optional, for Playwright browser E2E script)

## 1) Clone / open

Work in `D:\p` (this repo). Do not copy secrets into tracked files.

## 2) Environment files (local only)

Create local env files from templates (do not commit them):

- Frontend: copy `.env.example` -> `.env` (or set shell env vars)
- Backend: copy `backend/.env.example` -> `backend/.env` (or set shell env vars)

Minimum backend values for local real-backend run:
- `DB_URL`
- `DB_USERNAME`
- `DB_PASSWORD`
- `JWT_SECRET` (>= 32 bytes)
- `ALLOWED_ORIGINS` (include local web origin, e.g. `http://localhost:4173`)

## 3) Install frontend dependencies

```powershell
cd D:\p
npm install
```

## 4) Start PostgreSQL

Use a local PostgreSQL 16 instance or Docker Compose.

Example (Docker, from repo root; requires env vars / backend `.env` values as configured):

```powershell
cd D:\p
docker compose up -d postgres
```

## 5) Run backend (Spring Boot)

```powershell
cd D:\p\backend
# set required env vars (DB_URL/DB_USERNAME/DB_PASSWORD/JWT_SECRET/ALLOWED_ORIGINS/...)
mvn spring-boot:run
```

Or run the built jar:

```powershell
cd D:\p\backend
mvn -DskipTests package
java -jar target\personal-ai-os-backend-0.1.0.jar
```

Health check: `http://localhost:8080/actuator/health`

## 6) Run frontend (web)

This repo does not define a `web` npm script. Verified local web path:

```powershell
cd D:\p
$env:EXPO_PUBLIC_AUTH_MODE='backend'
npx expo export --platform web --output-dir dist-web-local
npx --yes serve -s dist-web-local -l 4173
# open http://localhost:4173/welcome
```

Alternative dev server:

```powershell
npx expo start --web
```

## 7) Run frontend (Android)

```powershell
cd D:\p
npm run android
```

For a physical device, set `EXPO_PUBLIC_API_BASE_URL` to a reachable LAN/HTTPS backend URL before building/running.

## 8) Tests / checks

### Frontend
```powershell
cd D:\p
npm run typecheck
```

### Backend (requires reachable PostgreSQL for integration tests)
```powershell
cd D:\p\backend
mvn test
```

Notes:
- Integration tests are real-PostgreSQL/Testcontainers based (no H2 fallback). Docker/Testcontainers must be available for those test classes.
- In this environment, a Docker-unavailable run can fail during test context bootstrap before assertions.

### Browser E2E (requires running frontend + backend)
```powershell
cd D:\p
$env:E2E_WEB_URL='http://localhost:4173'
$env:E2E_API_URL='http://localhost:8080/api/v1'
$env:E2E_OUT_DIR='D:\Temp\opencode\e2e'
$env:PW_CHANNEL='chrome'
node scripts/e2e-browser-smoke.mjs
```

## 9) Build Android debug APK (local)

```powershell
cd D:\p\android
$env:JAVA_HOME='C:\Program Files\Android\Android Studio\jbr'
$env:ANDROID_HOME='D:\Android\Sdk'
.\gradlew.bat assembleDebug --console=plain
```

APK output: `android\app\build\outputs\apk\debug\app-debug.apk`

## Common issues

- **CORS errors in browser:** ensure `ALLOWED_ORIGINS` includes the exact web origin (e.g. `http://localhost:4173`).
- **401/refresh issues on web reload:** expected by design (web refresh token is memory-only).
- **Backend fails on startup:** check required env vars (`DB_*`, `JWT_SECRET`, `ALLOWED_ORIGINS`) and DB connectivity.
- **Integration tests fail with JDBC URL/Testcontainers errors:** Docker/Testcontainers not available or DB env not configured.
- **Android build slow/fails:** first native build is long; do not run duplicate Gradle builds for same project.

## Repo hygiene

- Never commit `.env`, secrets, keystores, or build outputs.
- Keep source layout stable (`app/`, `src/`, backend package structure).
- Prefer updating docs in `docs/` when behavior/config changes.
