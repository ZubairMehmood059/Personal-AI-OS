# Personal AI OS

Personal AI OS is a cross-platform personal productivity operating system: an Expo / React Native client (web + Android) backed by a real Spring Boot + PostgreSQL API covering seven modules (Finance, Productivity, Study, Career, Workspace, Automation, Assistant) plus Dashboard, Activity/Notifications, Global Search and Profile/Settings.

- **Frontend:** Expo SDK 58, React 19, React Native 0.88, Expo Router, TypeScript (strict), Zustand, TanStack Query
- **Backend:** Java 21, Spring Boot 4.2.0, Spring Security (JWT access + rotating refresh tokens), Flyway, PostgreSQL 16
- **Storage:** authenticated backend-proxied upload/download; `local` disk provider verified locally, `s3` adapter available but not live-verified
- **Status:** local real-browser E2E and backend real-PostgreSQL suites pass; **not production-ready** (see [Release Blockers](docs/RELEASE_BLOCKERS.md))

## Repository layout

```
D:\p
├─ app/                      Expo Router routes ((auth), (tabs), module/[module], gallery)
├─ src/
│  ├─ api/                   Typed API client, contracts, errors, per-domain API modules
│  ├─ components/            UI by domain (glass, home, finance, productivity, study, career,
│  │                         workspace, automation, assistant, activity, profile, charts, orb, layout)
│  ├─ state/                 Zustand stores (auth, onboarding, theme, workspace, sync)
│  ├─ repositories/          Backend sync engine + helpers
│  ├─ services/              Session/auth orchestration
│  ├─ lib/                   Utilities (incl. secure storage policy)
│  ├─ hooks/, navigation/, theme/, data/
├─ backend/
│  ├─ src/main/java/com/personalaios/   auth, users, dashboard, finance, productivity,
│  │                                    study, career, workspace, automation, assistant,
│  │                                    activity, search, common, config
│  ├─ src/main/resources/db/migration/  Flyway V1..V5
│  ├─ src/test/java/com/personalaios/   Real-PostgreSQL integration + unit tests (32 tests)
│  ├─ docs/                             Backend architecture, API contracts, schema, security
│  ├─ pom.xml, Dockerfile, .env.example
├─ docs/                     Verification, audits, E2E, release, deployment, DR docs
├─ scripts/e2e-browser-smoke.mjs        Real-browser Playwright E2E (48 checks: 10 smoke + 38 comprehensive)
├─ deploy/Caddyfile          Optional HTTPS reverse proxy
├─ plugins/                  Expo config plugins for Android CMake/Gradle settings
├─ assets/                   App icons and splash assets
├─ deliverables/             Local delivery artifacts (gitignored; contains verified debug APK)
├─ app.config.ts, eas.json, tsconfig.json, package.json, docker-compose.yml, .env.example
└─ android/                  Generated native Android project (gitignored; Gradle build root)
```

> **Do not rename/move** `app/`, `src/`, `android/`, or the Expo/Metro/Gradle config files: Expo Router, the `@/*` TypeScript alias, and the native Android project depend on this layout. `android/` is generated locally and intentionally not tracked.

## Prerequisites

- Node.js 24 + npm 11 (verified with v24.12.0 / 11.21.2)
- PostgreSQL 16 (local cluster or Docker Compose)
- JDK 21 (Android Studio JBR verified at `C:\Program Files\Android\Android Studio\jbr`)
- Android SDK at `D:\Android\Sdk` (build-tools 37.0.0, platform-tools)
- Chrome (for the Playwright smoke script)

## Quick start — local web preview + real backend

### 1. PostgreSQL

```powershell
# Example local cluster (or use docker compose with POSTGRES_PASSWORD set)
$env:PGPASSWORD='<local-only-password>'
psql -h 127.0.0.1 -p 5432 -U personal_ai_os_app -d personal_ai_os_e2e -c "select 1"
```

### 2. Backend (real API on :8080)

Configuration is environment-only (never commit real secrets). Flyway migrates the schema on startup.

```powershell
cd D:\p\backend
$env:DB_URL='jdbc:postgresql://127.0.0.1:5432/personal_ai_os_e2e'
$env:DB_USERNAME='personal_ai_os_app'
$env:DB_PASSWORD='<local-only-password>'
$env:JWT_SECRET='<at-least-32-byte-local-secret>'
$env:ALLOWED_ORIGINS='http://localhost:4173,http://127.0.0.1:4173'
$env:STORAGE_LOCAL_ROOT='D:\Temp\opencode\workspace-uploads'
java -jar target\personal-ai-os-backend-0.1.0.jar
# health: http://localhost:8080/actuator/health
```

See `.env.example`, `backend/.env.example` and `backend/docs/environment-setup.md`. Unconfigured email (SMTP), Google auth, AI provider and S3 return explicit errors; the app never substitutes mock data in backend mode.

### 3. Frontend web preview (:4173)

No `web` npm script exists by design; the verified path is a static Expo web export served locally:

```powershell
cd D:\p
$env:EXPO_PUBLIC_AUTH_MODE='backend'
npx expo export --platform web --output-dir dist-web-b16c
npx --yes serve -s dist-web-b16c -l 4173
# open http://localhost:4173/welcome
```

- API base URL resolves to `http://localhost:8080/api/v1` on web; override with `EXPO_PUBLIC_API_BASE_URL` if needed (`src/api/config.ts`).
- Alternative dev server: `npx expo start --web`.
- **Web session policy:** refresh tokens are memory-only on web (never localStorage/sessionStorage); a full browser reload returns to `/welcome` and requires re-login. Native uses SecureStore. Do not weaken this.

### 4. Real-browser E2E (optional)

```powershell
cd D:\p
$env:E2E_WEB_URL='http://localhost:4173'
$env:E2E_API_URL='http://localhost:8080/api/v1'
$env:E2E_OUT_DIR='D:\Temp\opencode\b16e-e2e'
$env:PW_CHANNEL='chrome'
node scripts/e2e-browser-smoke.mjs
```

The script creates a real user via the UI and exercises auth, all tabs/modules, CRUD with reload/re-login persistence, Workspace real upload/download SHA-256 comparison, Automation, Activity/Notifications, Assistant explicit provider error, theme, responsive layout and console/network audit. Repeated runs against the same DB can hit the real auth rate limit; use a clean test DB or reset local throttle tables between runs.

## Checks

```powershell
# Frontend
npx tsc --noEmit
npx expo export --platform web --output-dir dist-web-b16c

# Backend (real PostgreSQL required; no H2/Testcontainers fallback)
cd D:\p\backend
$env:JAVA_HOME='C:\Program Files\Android\Android Studio\jbr'
$env:DB_URL='jdbc:postgresql://127.0.0.1:5432/personal_ai_os_e2e'
$env:DB_USERNAME='personal_ai_os_app'
$env:DB_PASSWORD='<local-only-password>'
$env:JWT_SECRET='<at-least-32-byte-local-secret>'
$env:ALLOWED_ORIGINS='http://localhost:4173'
mvn test
```

## Android debug APK

The native `android/` project is already generated (`npx expo prebuild` only if regenerating). Build:

```powershell
cd D:\p\android
$env:JAVA_HOME='C:\Program Files\Android\Android Studio\jbr'
$env:ANDROID_HOME='D:\Android\Sdk'
$env:GRADLE_USER_HOME='D:\DevCache\gradle'
.\gradlew.bat assembleDebug --console=plain
```

- Output: `android\app\build\outputs\apk\debug\app-debug.apk`
- Verified delivery copy: `deliverables\Personal-AI-OS-debug.apk` (gitignored)
- Native C++ compilation is slow on first build (~38 min verified); avoid cancelling and never start duplicate Gradle builds for the same project.
- Package `com.aistudio.personalaios.vxkmpq`, version `0.1.0` (versionCode `1`), debug-signed (Android Debug certificate).
- Exact build evidence, SHA-256 and verification commands: `docs/ANDROID_RELEASE_BUILD.md`.

Physical-device testing on Infinix Note 10 is **BLOCKED** until a device is connected and authorized via ADB. For a physical device, set `EXPO_PUBLIC_API_BASE_URL` to a reachable LAN/HTTPS backend URL (not localhost / 10.0.2.2) before building.

## Documentation

Start at [`docs/README.md`](docs/README.md) for the full index. Core GitHub-ready docs:

- [Architecture](docs/ARCHITECTURE.md)
- [Project Structure](docs/PROJECT_STRUCTURE.md)
- [Development Guide](docs/DEVELOPMENT_GUIDE.md)
- [API Documentation](docs/API_DOCUMENTATION.md)
- [Security Audit](docs/SECURITY_AUDIT.md)
- [Production Security Checklist](docs/PRODUCTION_SECURITY_CHECKLIST.md)
- [Final Release Audit](docs/FINAL_RELEASE_AUDIT.md) (not started)

Key evidence/ops docs:

- [E2E Test Results](docs/E2E_TEST_RESULTS.md) — real-browser + backend evidence
- [Android Release Build](docs/ANDROID_RELEASE_BUILD.md) — APK build/verification
- [Browser E2E Setup](docs/BROWSER_E2E_SETUP.md)
- [Device Compatibility](docs/DEVICE_COMPATIBILITY.md)
- [Release Blockers](docs/RELEASE_BLOCKERS.md)
- [Backend docs](backend/docs/) — API contracts, schema, security, integrations

## Security and data rules

- Never commit `.env`, credentials, tokens or build outputs; only `.env.example` files are tracked.
- Backend auth uses short-lived JWT access tokens and rotating DB-stored refresh tokens with family revocation; password reset revokes sessions; DB-backed login throttling is active.
- CORS is an explicit allowlist (`ALLOWED_ORIGINS`); Swagger is disabled by default; production startup validation rejects unsafe defaults.
- Workspace files use opaque server-side storage keys and authenticated download endpoints; local disk provider verified, S3 not live-verified.
