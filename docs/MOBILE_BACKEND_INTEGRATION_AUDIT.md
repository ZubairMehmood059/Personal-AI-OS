# Mobile ↔ Backend Integration Audit (Phase 3, Phase A)

Date: 2026-12-19
Repo root: `D:\p`
Backend baseline: `0da9a77` (verified Phase 2, Spring Boot + PostgreSQL 16)
Mobile app: Expo ~58 / React Native 0.88 / React 19.3 / Expo Router ~58 / TypeScript ~5.8

This audit documents the current mobile architecture, the real backend contracts, every
missing integration, data-model mismatches, security risks, and the implementation sequence
used for Phase B/C and the seven domain batches. It is intentionally read-only: no product
code is changed in Phase A.

---

## 1. Current mobile architecture

### Routing (`app/`)

| Route | File | Current behavior |
| --- | --- | --- |
| `/welcome`, `/login`, `/register`, `/forgot-password`, `/onboarding` | `app/(auth)/*` | UI screens wired to `sessionApi` (mock by default). Login/register call `sessionApi`, forgot-password shows a confirmation banner, onboarding writes local onboarding state. |
| `/` Home | `app/(tabs)/index.tsx` | Reads all domain data from `useWorkspaceStore` + `mock-data` seeds and lib helpers (`lib/study`, `lib/activity`). No network reads. |
| `/assistant` | `app/(tabs)/assistant.tsx` | Builds replies locally with `createAssistantReply()` from `mock-data`; persists threads/messages in the workspace store. No backend call, no real provider. |
| `/modules` | `app/(tabs)/modules.tsx` | Module hub, local metadata from `MODULES`. |
| `/activity` | `app/(tabs)/activity.tsx` | Local activity log + local notification read/dismiss state. No backend call. |
| `/profile` | `app/(tabs)/profile.tsx` | Identity from `resolveProfileIdentity()` (auth user + onboarding draft), theme/glass from theme store, assistant prefs from local stores, sign-out via `authStore.clearSession()`. Account settings sheet saves locally only. |
| `/module/[module]` | `app/module/[module].tsx` | Delegates to dedicated module screens: Finance, Productivity, Study, Career, Workspace, Automation. All read/write the local `useWorkspaceStore`. |

Root guard (`app/_layout.tsx`) hydrates theme, workspace, and auth stores, then redirects:
unauthenticated → `/welcome`; authenticated without onboarding → `/onboarding`; authenticated
in auth group → `/` (or `/module/workspace` for dev bypass).

### State and persistence

| Store | File | Persistence | Notes |
| --- | --- | --- | --- |
| Auth | `src/state/auth-store.ts` | `paios.auth.v1` in `AsyncStorage` (partialize: onboarding flag, biometric flag, `devBypass`, user; tokens kept in memory + refresh token in `secureStorage`) | Default auth mode is **mock**. `devBypass` is dev-only. `hydrate()` restores via refresh token; removes token on failure. |
| Workspace/domain | `src/state/workspace-store.ts` (~2.2k lines) | `paios.workspace.v1` in `AsyncStorage` (all domain collections) | Seeds every domain from `mock-data`. Actions mutate local state synchronously and append local activity. No API layer, no repository, no sync metadata, no query hooks. |
| Onboarding | `src/state/onboarding-store.ts` | `paios.onboarding.v1` | Local identity draft, selected pillars, assistant tone. |
| Theme | `src/state/theme-store.ts` | `paios.theme.v1` | `mode` (`dark/light/system`) and `glassIntensity` on a 0..1 scale. |
| TanStack Query | `src/lib/query-client.ts` | Provided at root (`QueryClientProvider`) | Configured (retry 1, staleTime 30s) but no screen currently uses `useQuery`/`useMutation`. |

### Services / API layer today

- `src/services/session.ts`: single `SessionApi` with `getSessionMode()` defaulting to `mock`
  (`EXPO_PUBLIC_AUTH_MODE === 'backend'` selects the backend adapter). Backend adapter reads
  `EXPO_PUBLIC_API_BASE_URL` with fallback `http://10.0.2.2:8080/api/v1`.
  - Stores only the refresh token in `secureStorage`; access token lives in memory.
  - `logout()` posts `{ refreshToken }` **without** the required `Authorization: Bearer` header,
    so the backend `SecurityConfig` would reject it (401) and server-side revocation would fail.
  - `refresh()` has no single-flight guard and no rotation failure handling shared with the
    API client. `me()` exists but is unused.
  - No timeout/cancellation, no centralized error mapping, no typed contracts for domains.
  - Backend error body is `{timestamp,status,error,code,message,path,validationErrors}`; the
    adapter only reads `message`.
- `src/services/secure-storage.ts`: native uses `expo-secure-store`; web is **memory-only**
  (by design, no localStorage/sessionStorage tokens) and `supportsPersistentSecrets()` is
  `false` on web. Web sessions therefore do not survive a page reload.
- `src/api/health.ts`: ad-hoc base URL duplicated from `session.ts`; only health check, unused
  in screens.

### Domain data today (`src/data/mock-data.ts`, ~2k lines)

All seven modules are seeded locally: `FINANCE`, `PRODUCTIVITY`, `STUDY`, `CAREER`,
`WORKSPACE`, `AUTOMATION`, `ASSISTANT_THREADS`, `ACTIVITY_LOG`, `NOTIFICATIONS`,
`SEARCH_ENTRIES`, plus `buildDailyBriefing()` and `createAssistantReply()` placeholders.

### Design system (must be preserved)

Liquid Glass components (`src/components/glass/*`), light/dark themes and `glassIntensity`,
`AiOrb3D` / `AiOrb3D.web`, Skia/reanimated charts, Expo Router tabs + floating glass nav,
typography/radii/spacing tokens. Integration changes must be data/logic/state only and keep
existing screen structure, animations, responsiveness, and accessibility.

---

## 2. Backend contract inventory

Base path `/api/v1`. All endpoints except public auth/health require
`Authorization: Bearer <accessToken>`. Errors use `ApiError`:
`{ timestamp, status, error, code, message, path, validationErrors? }`.

### Auth (`/auth`, public except logout)
- `POST /register` `{email,password(8..128),fullName}` → 201 `{accessToken, refreshToken, accessTokenExpiresInSeconds, user:{id,email,displayName,emailVerified}}`
  - 409 `EMAIL_ALREADY_EXISTS` if email exists.
  - Creates default settings + a real email-verification token, but no email is delivered unless `MAIL_*` configured.
- `POST /login` `{email,password}` → 200 auth response; 401 `INVALID_CREDENTIALS`.
- `POST /refresh` `{refreshToken}` → 200 rotated auth response (old token revoked, replaced). 401 `INVALID_REFRESH_TOKEN`.
- `POST /logout` (Bearer required; body optional `{refreshToken}`) → `{message}`; revokes refresh token.
- `POST /forgot-password` `{email}` → generic message; persists reset token (30 min); no email delivery unless mail configured. Message explicitly states delivery requires `MAIL_*`.
- `POST /reset-password` `{token,newPassword}` → message; 400 `INVALID_RESET_TOKEN`.
- `POST /verify-email` `{token}` → message; 400 `INVALID_VERIFICATION_TOKEN`.
- `POST /google` `{idToken}` → 503 `GOOGLE_AUTH_NOT_CONFIGURED` when `GOOGLE_CLIENT_ID` missing; 501 `GOOGLE_AUTH_VERIFICATION_NOT_IMPLEMENTED` otherwise.

### User / profile / settings
- `GET /users/me` → `{id,email,displayName,emailVerified}`.
- `PATCH /users/me` `{fullName}` → same user; **email is not editable**.
- `GET /users/me/settings` → `{assistantTone, assistantAutoConfirmLowRisk, themeMode, glassIntensity(0..100), onboardingCompleted, selectedPillars}`.
- `PUT /users/me/settings` partial update of those fields; `glassIntensity` clamped 0..100; `selectedPillars` is a string (CSV/JSON-as-string contract, mobile uses array).

### Domains (all CRUD, user-scoped, 404 `NOT_FOUND` for foreign/missing ids)
- **Finance** (`/finance`): `GET` snapshot `{accounts[], budgets[], goals[], transactions[]}`.
  - accounts `PUT/POST/DELETE /accounts[/{id}]` `{name, kind, balance}`
  - budgets `PUT/POST/DELETE /budgets[/{id}]` `{category, spent, limit}`
  - goals `PUT/POST/DELETE /goals[/{id}]` `{name, saved, target}`
  - transactions `PUT/POST/DELETE /transactions[/{id}]` `{title, category, amount, type, dateLabel}`
  - Numbers are `BigDecimal` serialized as JSON numbers. Type is free string (`income|expense|savings|transfer` in mobile).
- **Productivity** (`/productivity`): `GET` snapshot `{tasks, reminders, routines, notes, goals}`.
  - tasks `PUT/POST/DELETE /tasks[/{id}]` `{title, dueLabel, time, priority, completed, courseCode?}`
  - reminders/routines/notes/goals `PUT/POST/DELETE /{kind}[/{id}]` `{title, meta?}`
- **Study** (`/study`): `GET` snapshot `{courses, assignments, exams, blocks}`.
  - courses `{code, title, credits:int, grade, professor, schedule, room}`
  - assignments `{title, courseCode, dueLabel, weight, progress:BigDecimal, checklistJson}`
  - exams `{courseCode, title, daysAway:int, dateLabel, room, readiness:int}`
  - blocks `{title, courseCode, day, time, durationMin:int, status}`
- **Career** (`/career`): `GET` snapshot `{goals, skills, milestones, projects, applications}`.
  - goals `{title, focus, horizon, progress:BigDecimal}`
  - skills `{name, proficiency:BigDecimal}`
  - milestones `{title, done:boolean}`
  - projects `{name, summary, stack}`
  - applications `{role, company, status, updatedLabel, nextStep, activityDate:LocalDate|string|null}` (status free string)
- **Workspace** (`/workspace`): `GET` snapshot `{folders, documents}`; `GET /workspace/search?q=`.
  - folders `{name}`
  - documents `{title, category, folderId?, fileName?, mimeType?, sizeBytes?, sizeLabel?, updatedAt?, favorite?, contentState?, summary?, takeawaysJson?}`
  - Metadata only: backend does not store file bytes. Deleting a folder detaches documents (`folderId=null`).
- **Automation** (`/automation`): `GET` snapshot `{workflows, logs}`.
  - workflows `{name, trigger, condition?, action, enabled, permissionsJson?, lastRun?}`
  - `POST /workflows/{id}/run` records a log (`result: "recorded"`) with **no external side effects**; 409 `WORKFLOW_DISABLED` when disabled. No undo endpoint.
- **Assistant** (`/assistant`):
  - `GET /threads` → `[{id,title,updatedLabel}]`
  - `POST /threads` `{title}` → thread
  - `GET /threads/{id}` → `{id,title,updatedLabel,messages:[{id,role,text,timestampLabel,attachmentJson,proposalJson,followUpsJson}]}`
  - `DELETE /threads/{id}` → 204
  - `POST /threads/{id}/messages` `{message}` → `{userMessage, assistantMessage}`.
    - User message is **committed before** provider call (non-transactional); provider failure returns 503 `AI_NOT_CONFIGURED` or 502 `AI_PROVIDER_ERROR`/`AI_BAD_RESPONSE` and the user message remains persisted.
    - Provider requires all of `AI_PROVIDER`, `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL`; OpenAI-compatible chat completions response shape.
- **Activity / Notifications / Dashboard / Search**:
  - `GET /activity` → `[{id,moduleCode,moduleLabel,title,detail,createdAt}]`
  - `GET /notifications` → `[{id,code,title,body,moduleCode,route,timeLabel,read,dismissed}]`
  - `POST /notifications` `{code,title,body?,moduleCode,route?,timeLabel?}` (201)
  - `PATCH /notifications/{id}/read` `{read}`; `DELETE /notifications/{id}` (sets dismissed)
  - `GET /dashboard/summary` → `{finance, productivity:{tasksOpen,tasksDone,tasks}, study, workspace:{documents,folders}, automation:{active,total}}`
  - `GET /search?q=` → `{query, results:[{type,id,title,route}]}` (tasks, courses, assignments, documents)
- **Health**: `GET /health` and actuator health are public. `GET /api/v1/health` returns service/version/timestamp.

### Backend environment constraints (verified in Phase 2)
- CORS `ALLOWED_ORIGINS` must include web dev origin (currently `http://localhost:8081`, `http://localhost:19006`, `http://127.0.0.1:8081`).
- JWT secret, DB vars required; AI and Google/mail are optional and yield explicit 503/unavailable states.

---

## 3. Screen → data → endpoint mapping and gaps

| Screen / feature | Current source | Backend endpoints | Gap / action |
| --- | --- | --- | --- |
| Welcome | Static UI | — | No change to design. Remove misleading preview notes where backend mode is active. |
| Login | `sessionApi.login` (mock default) | `POST /auth/login` | Remove default mock path in backend integration; real errors; persist refresh securely; no demo credentials in backend mode. |
| Register | `sessionApi.register` | `POST /auth/register` | Map `displayName`→`fullName` (already done), surface 409 validation, real onboarding state, email-verification status note. |
| Forgot password | `sessionApi.forgotPassword` | `POST /auth/forgot-password` | Show honest delivery status from backend message; do not claim email sent. Add reset flow if token available? At minimum honest unavailable delivery. |
| Google Sign-In | UI-only timeout | `POST /auth/google` | Call backend; show explicit "not configured" message (503) and never fake auth. |
| Root guard / session restore | `authStore.hydrate` | `POST /auth/refresh`, `GET /users/me` | Single-flight refresh, retry once on 401, clear session on failure, restore onboarding from `/users/me/settings`. |
| Profile identity | `resolveProfileIdentity` local | `GET /users/me`, `PATCH /users/me` | Load real user; save full name via PATCH (email read-only/display only); surface backend errors. |
| Profile appearance/settings | theme/onboarding/workspace local | `GET/PUT /users/me/settings` | Map `mode`↔`themeMode`, `glassIntensity` 0..1↔0..100, pillars array↔string, tone, autoConfirm, onboardingCompleted. Keep local cache + push changes; handle offline/failure without pretending saved. |
| Profile sign-out | `clearSession` | `POST /auth/logout` with Bearer | Send access token + refresh token, local clear even if network fails; confirm. |
| Home / Dashboard | `useWorkspaceStore` + mock helpers | `GET /dashboard/summary` (or domain snapshots) | Load real snapshot, preserve derived totals (`getFinanceTotals`, `getStudySummary`, etc.), add loading/error/empty states. |
| Modules hub | `MODULES` static | — | Keep metadata; show sync status if needed. |
| Finance | Local store actions | `/finance` snapshot + CRUD accounts/budgets/goals/transactions | Repository adapters + optimistic/refresh CRUD; verify balances/totals; error handling. |
| Productivity | Local store actions | `/productivity` snapshot + CRUD tasks + simple entries | Tasks CRUD incl. completed; simple lists CRUD; routine progress currently local-only (no backend field) → keep local or document. |
| Study | Local store | `/study` snapshot + CRUD courses/assignments/exams/blocks | Map `checklistJson`↔checklist array; GPA derived locally; Pomodoro timer stays local. |
| Career | Local store | `/career` snapshot + CRUD goals/skills/milestones/projects/applications | Progress/proficiency 0..1 vs BigDecimal scale mismatch to resolve. |
| Workspace | Local store + file metadata picker | `/workspace` snapshot, search, folders/documents CRUD | Map timestamps (`updatedAt` number vs string), `takeawaysJson`↔array, contentState enum; file bytes remain local/not uploaded; document local preview/seed behavior preserved. |
| Automation | Local store simulation | `/automation` snapshot + workflow CRUD + run | Map `permissionsJson`↔array, local-only undo/cooldown/granted permissions not in backend → keep local or disable with honest messaging; `run` is recorded-only backend no-op. |
| Assistant | Local `createAssistantReply` | `/assistant` threads CRUD + send message | Persistent threads/messages; send real message; on 503/502 keep user message and show provider-unavailable/errors; render proposalJson/attachmentJson/followUpsJson; no fake AI in backend mode. |
| Activity | Local `activityLog` | `GET /activity` | Map Instant createdAt + moduleCode to UI; keep local-only entries? Prefer backend source, keep local undo where not backed. |
| Notifications | Local seed + read/dismiss ids | `GET /notifications`, `POST`, `PATCH read`, `DELETE` | Replace local read/dismiss overrides with backend persistence; unread count derived; error handling. |
| Global search (home/module sheets) | `buildSearchEntries` local | `GET /search?q=` and/or `/workspace/search?q=` | Use backend search in backend mode with typed results routing; preserve local search if desired fallback only when not authenticated? Keep honest. |
| Backend health | `src/api/health.ts` | `GET /health` | Move into centralized client; no hardcoded duplicate base URL. |

---

## 4. Data-model mismatches

1. **IDs**: Backend UUID strings; mobile seeds use slugs (`task-1`, `acc-checking`). All repository
   adapters must pass through UUIDs and avoid seed IDs in backend mode.
2. **User name**: Backend `displayName` (response) / `fullName` (register PATCH). Mobile
   `AuthUser.displayName`; onboarding `fullName`. Map on write; never send email changes to
   `PATCH /users/me`.
3. **Settings**:
   - `glassIntensity`: backend int 0..100, mobile 0..1 → multiply/divide and round.
   - `selectedPillars`: backend String, mobile `FocusPillarId[]` → JSON/CSV normalization needed.
   - `themeMode`: backend string (defaults likely `system` or similar); mobile `dark|light|system`.
   - `onboardingCompleted` exists in both auth-store and onboarding-store → make server authoritative on login/restore; keep local draft.
4. **Career progress/proficiency**: mobile comments say 0..1 fraction; backend `BigDecimal`
   contract ambiguous (Phase 2 seed may use 0..100 or 0..1). Must verify live values and pick a
   single conversion in adapters (backend values likely 0..100? verify via API tests before batch 4).
5. **Study checklist**: mobile `AssignmentItem.checklist` array; backend `checklistJson` string
   (default `[]`). Parse/serialize defensively.
6. **Workspace**:
   - Backend `updatedAt` String (label or ISO) vs mobile number timestamp + `formatRelativeTime`.
   - Backend `takeawaysJson` string vs mobile `takeaways: string[]`.
   - Backend `contentState` arbitrary string; mobile union `seed-preview|metadata-only`.
   - `sizeBytes` Long vs number, `sizeLabel` fallback, `favorite` boolean.
   - Backend `folderId` nullable when folder deleted; mobile `folderId: string` required →
     adapter must map to a sentinel/unfiled folder or make mobile type optional.
7. **Automation**:
   - Backend `permissionsJson` string vs mobile `permissions: string[]` + `grantedPermissions`.
   - Backend `conditionText` nullable/serialized `condition` in JSON (DTO field is `condition`).
   - Mobile has extra local-only fields (templates, cooldownSeconds, grantedPermissions, undo
     records, skipped/applied log results) not persisted by backend.
   - Backend run result log is `"recorded"`; mobile log result union `applied|skipped|undone`.
8. **Assistant**:
   - Backend messages store `attachmentJson`, `proposalJson`, `followUpsJson` strings vs mobile
     structured `attachment`, `proposal`, `followUps`. Parse/serialize defensively.
   - Backend threads have no explicit `messages` in list; detail endpoint provides them.
   - Backend send endpoint returns user+assistant message and persists user message on provider
     failure; client must refetch thread after 502/503 to show persisted user message.
   - Backend thread title updates only when title was "New thread" or blank.
9. **Activity / Notifications**:
   - Backend `moduleCode`/`moduleLabel` (e.g. `M2`, label) vs mobile `module` union + `code`.
   - Backend `createdAt: Instant` vs mobile `time` label; need relative time formatter.
   - Notification `body`, `route`, `timeLabel`, `read`, `dismissed` map mostly 1:1, but local
     `readNotificationIds`/`dismissedNotificationIds` must stop overriding backend state.
10. **Search**: Backend `/search` result types `task|course|assignment|document` only; mobile
    local search also includes finance/assistant/automation entries and needs module codes/icons.
    Adapter maps routes/codes or supplements with local navigation entries without claiming
    server search covers them.
11. **Error shape**: backend `ApiError` uses `code`, `message`, `validationErrors`; mobile
    currently reads `message` only and discards HTTP status/code, preventing 401 refresh logic
    and friendly validation mapping.
12. **Timestamps/numbers**: backend uses `BigDecimal` (JSON number) and ISO-8601 instants;
    mobile seeds use strings like `dateLabel`, numeric `updatedAt`. Keep formatting in libs.

---

## 5. Missing integrations (summary)

- No centralized API client / typed contracts / repositories; only auth session and health.
- No env-driven platform default for API base URL (web `localhost`, Android emulator `10.0.2.2`,
  physical device LAN IP via `EXPO_PUBLIC_API_BASE_URL`).
- No single-flight refresh, no automatic Bearer attachment, no 401 refresh-and-retry-once,
  no clear-session-on-refresh-failure, no timeout/cancel, no centralized error mapping.
- Logout does not send Bearer token → server refresh token not revoked.
- No session persistence test in backend mode on web/Android; web secure storage is memory-only
  (documented limitation).
- All domain screens read/write local seed store with no loading/error/empty states, no server
  persistence, no ownership error handling, no CRUD refresh.
- No real Assistant provider integration; local fake reply always used.
- Profile/settings do not call `/users/me` or `/users/me/settings`; theme/glass/tone/pillars
  not synced.
- Notifications/activity/search/dashboard not wired; home counts and search are local.
- Google sign-in is simulated with `setTimeout` notice; forgot-password claims reset link will
  be sent even when mail is not configured (backend message is honest).
- Demo credentials / mock session mode default remains; `devBypass` exists in auth store.
- No `useQuery`/`useMutation` usage despite QueryClientProvider; no offline/sync semantics
  implemented (must not claim offline sync).

---

## 6. Security risks and mitigations

| Risk | Current state | Mitigation in Phase B/C+ |
| --- | --- | --- |
| Mock auth as default | `EXPO_PUBLIC_AUTH_MODE` unset → mock login accepts demo/any new email; registers in-memory accounts | Default production paths to backend (`backend` unless explicitly `mock` in dev); gate mock to `__DEV__`; remove/adjust "Local preview" copy; never fake success in backend mode. |
| Dev bypass | `enterDevWorkspace`/`devBypass` in store and persisted | Keep only `__DEV__` + explicit mock mode; never persisted as authenticated in backend/production; clear on logout. |
| Refresh token revocation | `logout()` lacks Bearer header | Central API client attaches Bearer access token; logout calls backend before local clear; rotate refresh token single-flight; clear refresh token on failure. |
| Web token persistence | Memory-only web store (no localStorage) | Keep security decision: no tokens in web storage. Document that web sessions end on reload; optionally use session-only memory. Do not weaken to localStorage. |
| Secret logging | No current logging, but must ensure error handlers don't dump headers/body tokens | Never log tokens/passwords/Authorization headers; sanitize errors. |
| Hardcoded base URL duplication | `session.ts`, `health.ts` each have fallbacks | One env module with platform defaults: web `http://localhost:8080/api/v1`, Android emulator `http://10.0.2.2:8080/api/v1`, iOS simulator `http://localhost:8080/api/v1`; physical device via `EXPO_PUBLIC_API_BASE_URL` LAN IP. |
| Credential leakage in UI | Demo credentials shortcut on login; preview notes | Hide demo credentials unless explicit dev/mock mode; clear preview-only claims. |
| Forgot password / Google / AI honesty | Google simulated; forgot password claims "we will send" | Call real endpoints; show backend 503 messages (`GOOGLE_AUTH_NOT_CONFIGURED`, `AI_NOT_CONFIGURED`) and backend forgot-password message stating email delivery requires `MAIL_*`; no claimed delivery. |
| AI keys | Server-side env only | Never expose `AI_*` in mobile bundle; mobile only calls backend. |
| CORS | Config-only (`ALLOWED_ORIGINS`) | Update local env for web test origin; not hardcoded in app. |
| Ownership isolation | Backend scopes by authenticated user id | Surface 404 `NOT_FOUND` cleanly; tests verify cross-user access denied. |
| Error detail | Backend generic 500 `INTERNAL_ERROR`; validation map | Map codes/statuses; avoid displaying raw stack/URLs. |

---

## 7. Implementation sequence

1. **Phase B — API foundation**
   - `src/api/config.ts`: env-based base URL resolution (`EXPO_PUBLIC_API_BASE_URL`, platform
     fallbacks, trailing slash trim, mode helpers).
   - `src/api/client.ts`: typed `request<T>()` with JSON, Bearer injection, timeout via
     `AbortController`, external signal support, `ApiError` normalization (status/code/message/
     validationErrors), single-flight refresh on 401, retry once, clear session callback on
     refresh failure, never log secrets.
   - `src/api/contracts.ts` / per-domain contracts mirroring backend DTOs exactly.
   - Token/session manager integrated with `auth-store` and `secure-storage` (refresh token
     native secure store; access token in memory; web memory-only).
   - Keep `sessionApi` facade for auth screens but route through client; mock adapter only
     when explicitly enabled in dev; fix logout with Bearer.
   - Tests/verification: `npm run typecheck`, web export, error mapping unit checks if test
     tooling exists; commit.

2. **Phase C — Auth**
   - Wire Welcome/Login/Register/Forgot Password and SocialAuthButtons to real endpoints;
     remove fake Google sign-in; surface 503/unavailable state.
   - Session restore via refresh (`hydrate`), single-flight, retry once, clear on failure;
     refresh rotation persisted; onboarding/settings restored from `/users/me/settings`.
   - Logout revokes server refresh token (Bearer + refreshToken body) and clears local.
   - Protected routing remains unchanged visually; no fake login in backend mode; dev bypass
     restricted.
   - Verify against live backend: register/login/refresh rotation/logout revocation/expired
     session/invalid refresh/ownership; typecheck + export; commit.

3. **Batch 1 — Auth/Profile/Settings/Dashboard** (Profile `/users/me`, PATCH name, GET/PUT
   settings mapping, sign-out, Home dashboard summary + loading/error/empty, Query hooks).
4. **Batch 2 — Finance** (accounts, budgets, goals, transactions CRUD + totals).
5. **Batch 3 — Productivity** (tasks, reminders, routines, notes, goals CRUD; routine progress
   local-only documented).
6. **Batch 4 — Study** (courses, assignments + checklistJson, exams, blocks; verify career
   progress scale before batch 5).
7. **Batch 5 — Career** (goals, skills, milestones, projects, applications CRUD).
8. **Batch 6 — Workspace/Metadata/Search** (folders, documents metadata, search, file bytes
   remain local; map folderId nullable/takeaways/updatedAt/contentState; global search).
9. **Batch 7 — Automation/Activity/Notifications** (workflow CRUD + run recorded-only
   messaging, local-only extras handled honestly, activity list, notifications CRUD/read/
   dismiss).
10. **Batch 8 (part of module list 7) — Assistant/Conversations/Messages/Provider config**:
    thread list/create/detail/delete, send message via backend, persist messages, provider
    unavailable/errors, refetch on failure, parse JSON fields; no fake AI in backend mode.

Each batch: inspect real DTOs → typed API service → repository adapter → Zustand/Query wiring →
screen loading/empty/success/error states → CRUD + restart persistence tests (live backend) →
typecheck + Expo export web/Android → commit separately. Do not combine all batches into one
change. Final report: `docs/MOBILE_BACKEND_INTEGRATION_REPORT.md` with PASS/FAIL/BLOCKED/NOT
TESTED per item.

---

## 8. Testing strategy and known blockers

- Backend local runtime: user-space PostgreSQL 16 on `127.0.0.1:5432`; rebuild/run backend jar
  with `. D:\Temp\opencode\verification\pg.env.ps1` in `D:\p\backend` (do not print secrets).
- Web testing: Expo web export and dev preview with `EXPO_PUBLIC_AUTH_MODE=backend`; CORS
  origins must include the dev port.
- Android testing: Expo export/prebuild/gradle build where Android SDK/emulator available;
  report separately from web. Physical device test marked `NOT TESTED` unless a device is
  available with LAN IP configured (`EXPO_PUBLIC_API_BASE_URL=http://<LAN-IP>:8080/api/v1`).
- Known blockers/limitations to report honestly:
  - AI provider runtime replies blocked (`AI_*` unset) → explicit 503 verified.
  - Google Sign-In blocked by backend config/verification → explicit 503/501 verified.
  - Email delivery blocked (`MAIL_*` unset) → forgot-password returns honest message; no email.
  - Web sessions do not persist across full reload (memory-only secrets by design).
  - Workspace file bytes are not uploaded (metadata-only backend).
  - Automation run has no backend side effects/undo (recorded-only).
