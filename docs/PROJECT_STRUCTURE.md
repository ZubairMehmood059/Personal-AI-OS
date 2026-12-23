# Project Structure

This document describes the actual repository layout in `D:\p` (no source moves performed for GitHub preparation).

## Top-level layout

```text
D:\p
├─ app/                         Expo Router routes (file-based routing)
├─ src/                         Frontend application code (TypeScript/React Native)
├─ assets/                      App icons/splash/static assets
├─ backend/                     Spring Boot API, migrations, backend tests/docs
├─ deploy/                      Deployment edge config (Caddy)
├─ docs/                        Project documentation and verification/audit records
├─ plugins/                     Expo config plugins (Android build settings)
├─ scripts/                     Project scripts (E2E/design-audit)
├─ android/                     Generated native Android project (gitignored/local)
├─ deliverables/                Local build artifacts (gitignored)
├─ dist-web-*/                  Local web export output (generated)
├─ node_modules/                Frontend dependencies (gitignored)
├─ .env.example                 Frontend env template (safe placeholders)
├─ .gitignore                   Git ignore rules
├─ app.config.ts                Expo app config
├─ docker-compose.yml           Local/prod-style compose (Postgres/backend/optional Caddy)
├─ eas.json                     EAS build profiles
├─ package.json                 Frontend scripts/dependencies
├─ package-lock.json            Frontend lockfile
├─ tsconfig.json                TypeScript config
└─ README.md                    Project overview/setup
```

## Frontend (`app/`, `src/`)

### `app/` (Expo Router)
- `_layout.tsx` — root layout/providers.
- `(auth)/` — auth/onboarding routes (`welcome`, `login`, `register`, `forgot-password`, `onboarding`).
- `(tabs)/` — main tab routes (`index` dashboard, `modules`, `assistant`, `activity`, `profile`).
- `module/[module].tsx` — dynamic module screen route.
- `gallery.tsx` — local gallery/dev screen route.

### `src/`
- `api/` — typed backend client and domain API modules.
  - `client.ts` — request/refresh/error handling.
  - `config.ts` — API base URL/timeout resolution.
  - `contracts.ts` — DTO/type contracts.
  - `errors.ts` — normalized API error model.
  - `*.ts` domain modules (`auth`/`users`/`finance`/`productivity`/`study`/`career`/`workspace`/`automation`/`assistant`/`activity`/`dashboard`/`search`).
- `components/` — UI components by domain (`auth`, `finance`, `study`, `career`, `workspace`, `automation`, `assistant`, `activity`, `profile`, `home`, `glass`, `charts`, `layout`, etc.).
- `state/` — Zustand stores (`auth-store`, `onboarding-store`, `theme-store`, `workspace-store`, `sync-store`).
- `services/` — session/auth and secure-storage abstractions.
- `repositories/` — sync helpers/repository layer for backend-backed data flows.
- `lib/` — utilities (validation, formatting, navigation, domain helpers).
- `hooks/` — reusable hooks.
- `theme/` — theme tokens/provider.
- `navigation/` — navigation helpers.
- `data/` — local static/mock/supporting data used by UI where applicable.

## Backend (`backend/`)

```text
backend/
├─ src/main/java/com/personalaios/
│  ├─ PersonalAiOsApplication.java   App entry point
│  ├─ auth/                          Auth endpoints/services/tokens/JWT/rate-limit guards
│  ├─ user/                          User profile/settings endpoints/entities
│  ├─ config/                        Security/app properties/startup validation
│  ├─ common/                        Errors/health/shared API exceptions
│  ├─ dashboard/                     Dashboard summary endpoint
│  ├─ finance/                       Finance module
│  ├─ productivity/                  Productivity module
│  ├─ study/                         Study module
│  ├─ career/                        Career module
│  ├─ workspace/                     Workspace folders/documents/upload/download
│  ├─ automation/                    Automation workflows/runs/logs
│  ├─ assistant/                     Assistant threads/messages/provider integration
│  ├─ activity/                      Activity/notification endpoints
│  ├─ search/                        Global search endpoint/service
│  └─ storage/                       Storage provider abstraction (local/S3)
├─ src/main/resources/
│  ├─ application.yml                Base config
│  ├─ application-dev.yml            Dev profile overrides
│  ├─ application-prod.yml           Prod profile overrides
│  └─ db/migration/                  Flyway SQL migrations (V1..V5)
├─ src/test/java/com/personalaios/   Unit/integration tests
├─ docs/                             Backend-focused architecture/API/schema/security docs
├─ Dockerfile                        Backend container image
├─ .env.example                      Backend env template (safe placeholders)
└─ pom.xml                           Maven build/dependencies
```

## Documentation (`docs/`)

- **Core GitHub docs (this prep):** `ARCHITECTURE.md`, `PROJECT_STRUCTURE.md`, `DEVELOPMENT_GUIDE.md`, `API_DOCUMENTATION.md`, `SECURITY_AUDIT.md`, `PRODUCTION_SECURITY_CHECKLIST.md`, `FINAL_RELEASE_AUDIT.md`.
- **Operational/security/deployment:** `SECURITY_OPERATIONS.md`, `ENVIRONMENT_CONFIGURATION.md`, `PRODUCTION_DEPLOYMENT_GUIDE.md`, `DATABASE_BACKUP_RESTORE.md`, `DISASTER_RECOVERY.md`, `RELEASE_BLOCKERS.md`.
- **Verification/testing evidence:** E2E, integration, Android, PostgreSQL, and module audit/report documents (historical evidence preserved).
- `docs/README.md` indexes the docs set.

## Scripts / Tooling

- `scripts/e2e-browser-smoke.mjs` — Playwright real-browser smoke/E2E script.
- `scripts/design-system-audit.mjs` — design-system audit script.
- `plugins/withAndroidCmakeShortPath.js` — Expo config plugin for Windows CMake path issue.
- `plugins/withAndroidGradleProperties.js` — Expo config plugin for stable local Gradle/JDK properties.

## Deployment / Config

- `docker-compose.yml` — Postgres + backend + optional Caddy edge profile.
- `deploy/Caddyfile` — reverse proxy/TLS edge config for compose edge profile.
- `backend/Dockerfile` — multi-stage backend image build.
- `app.config.ts` / `eas.json` — Expo/EAS config.

## Generated / Local-only (not source of truth)

- `android/` — generated native project (gitignored). Regenerate only when needed.
- `dist-web-*` — web export output.
- `backend/target/` — Maven build output (gitignored).
- `node_modules/` — local dependencies (gitignored).
- `deliverables/` — local APK/artifact copies (gitignored).

## Important notes

- Do not move `app/`, `src/`, `android/`, or Expo/Gradle config files without a planned refactor; Expo Router and aliases depend on current layout.
- `.env.example` files are templates only; real `.env` files are gitignored.
