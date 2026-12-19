# PostgreSQL Verification Report

Date: 2026-12-19
Repository: `D:\p` (baseline commit `a2f3b13`, verification changes committed on top)
Scope: run the Spring Boot backend against a real PostgreSQL 16 instance, verify Flyway migrations and schema, run real-PostgreSQL HTTP integration tests, and run live HTTP API + restart-persistence verification.

No credentials, passwords, JWT secrets, or tokens are reproduced in this report.

---

## 1. Environment

| Component | Value |
|---|---|
| OS | Windows (64-bit) |
| Java | OpenJDK 21.0.10 (JetBrains Runtime, `C:\Program Files\Android\Android Studio\jbr`) |
| Maven | Apache Maven 3.9.12 |
| Spring Boot | 4.2.0 |
| Spring Framework / Security | 7.1.0 / 7.2.0 |
| Hibernate ORM | 7.4.15.Final |
| PostgreSQL JDBC driver | 42.7.14 |
| PostgreSQL server | **PostgreSQL 16.10** (official EDB Windows x64 binaries, `postgresql-16.10-1-windows-x64-binaries.zip`) |
| PostgreSQL cluster | User-space cluster created with `initdb` (`scram-sha-256`, UTF8, locale `C`), listening on `127.0.0.1:5432` |

Docker was not available, so PostgreSQL 16.10 was installed from the official EDB binary distribution and run as a local user-space cluster. No H2 / in-memory database substitution was used anywhere. Test configuration (`backend/src/test/resources/application-test.yml`) only disables SQL logging; the datasource comes from `DB_URL` / `DB_USERNAME` / `DB_PASSWORD` in `application.yml`.

Configuration is supplied exclusively through environment variables: `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET`, `ALLOWED_ORIGINS` (plus optional `AI_*`, `GOOGLE_CLIENT_ID`, `MAIL_*`). Actual values were stored only in an untracked file outside the repository (`D:\Temp\opencode\verification\pg.env.ps1`) and never printed or committed.

### Roles and databases

| Database | Owner | Purpose |
|---|---|---|
| `personal_ai_os_test` | `personal_ai_os_app` | Integration tests and live HTTP verification |
| `personal_ai_os_fresh` | `personal_ai_os_app` | Fresh-database Flyway migration check |

Application role `personal_ai_os_app` verified via `pg_roles`:

```
rolname            | rolsuper | rolcreatedb | rolcreaterole | rolcanlogin | rolreplication | rolbypassrls
personal_ai_os_app | f        | f           | f             | t           | f              | f
```

Least-privilege app role: can log in, is not a superuser and cannot create databases/roles.

### Connection status

`psql -h 127.0.0.1 -p 5432 -U personal_ai_os_app -d <db>`:

```
       database       |   connected_role   | port | encoding | collation
----------------------+--------------------+------+----------+-----------
 personal_ai_os_fresh | personal_ai_os_app | 5432 | UTF8     | C
```

Server version query: `PostgreSQL 16.10, compiled by Visual C++ build 1944, 64-bit`.

Hikari/JDBC startup log confirms: `Database: jdbc:postgresql://127.0.0.1:5432/personal_ai_os_test (PostgreSQL 16.10)`.

---

## 2. Flyway migration results

### Existing database (`personal_ai_os_test`)

On first startup the schema history table was created and V1–V3 were applied. On every later startup Flyway re-validated all three migrations (`Successfully validated 3 migrations`) and reported the schema up to date.

`SELECT installed_rank, version, description, script, success FROM flyway_schema_history ORDER BY installed_rank;`

```
 installed_rank | version |     description     |           script            | success
----------------+---------+---------------------+-----------------------------+---------
              1 | 1       | init baseline       | V1__init_baseline.sql       | t
              2 | 2       | auth users settings | V2__auth_users_settings.sql | t
              3 | 3       | domain modules      | V3__domain_modules.sql      | t
```

All three migrations have `success = t` and were installed by `personal_ai_os_app`.

### Fresh database (`personal_ai_os_fresh`)

Starting the backend jar with `DB_NAME=personal_ai_os_fresh` against an empty database produced:

```
Database: jdbc:postgresql://127.0.0.1:5432/personal_ai_os_fresh (PostgreSQL 16.10)
Schema history table "public"."flyway_schema_history" does not exist yet
Successfully validated 3 migrations
Current version of schema "public": << Empty Schema >>
Migrating schema "public" to version "1 - init baseline"
Migrating schema "public" to version "2 - auth users settings"
Migrating schema "public" to version "3 - domain modules"
Successfully applied 3 migrations to schema "public", now at version v3 (execution time 00:00.544s)
Started PersonalAiOsApplication
```

The application started successfully on the fresh database and `/actuator/health` returned `{"groups":["liveness","readiness"],"status":"UP"}` (HTTP 200).

---

## 3. Schema verification

Verified with `psql` (as `personal_ai_os_app`) running `verify-schema.sql` against both `personal_ai_os_fresh` and `personal_ai_os_test`. Both databases report identical structural counts.

### Tables

- **30 tables** in `public`: **29 application tables** + `flyway_schema_history`.
- Application tables: `users`, `user_settings`, `refresh_tokens`, `email_verification_tokens`, `password_reset_tokens`, `activity_log`, `notifications`, `finance_accounts`, `finance_budgets`, `finance_goals`, `finance_transactions`, `productivity_tasks`, `productivity_simple_items`, `study_courses`, `study_assignments`, `study_exams`, `study_blocks`, `career_applications`, `career_goals`, `career_milestones`, `career_projects`, `career_skills`, `workspace_folders`, `workspace_documents`, `automation_workflows`, `automation_logs`, `assistant_threads`, `assistant_messages`, `assistant_proposal_decisions`.

### Constraints

| Type | Count | Notes |
|---|---|---|
| PRIMARY KEY | 30 | One per table, including `flyway_schema_history` |
| FOREIGN KEY | 30 | 29 `ON DELETE CASCADE` to `users` or parent rows; 1 `ON DELETE SET NULL` (`workspace_documents.folder_id -> workspace_folders.id`) |
| UNIQUE | 6 | `users(email)`, `users(google_sub)`, `refresh_tokens(token_hash)`, `email_verification_tokens(token_hash)`, `password_reset_tokens(token_hash)`, `assistant_proposal_decisions(user_id, proposal_id)` |
| CHECK | 0 | None defined in V1–V3 |

### Indexes

- **47 indexes total** (primary-key/unique constraint indexes plus explicit indexes).
- **11 non-constraint indexes**: 10 explicit application indexes from V3 (`idx_activity_log_user_created`, `idx_assistant_messages_thread`, `idx_finance_accounts_user`, `idx_finance_budgets_user`, `idx_finance_transactions_user`, `idx_productivity_simple_user_kind`, `idx_productivity_tasks_user`, `idx_refresh_tokens_user_id`, `idx_study_courses_user`, `idx_workspace_docs_user`) plus Flyway's `flyway_schema_history_s_idx`.

### JSONB columns

Six columns are `jsonb`: `study_assignments.checklist_json`, `assistant_messages.attachment_json`, `assistant_messages.proposal_json`, `assistant_messages.follow_ups_json`, `workspace_documents.takeaways_json`, `automation_workflows.permissions_json`.

After the integration tests ran, `jsonb_typeof(...)` returned `array` for the persisted rows in `checklist_json`, `takeaways_json`, and `permissions_json`, confirming real JSON values were stored (not JSON-encoded strings).

---

## 4. Automated integration tests (`mvn clean test`)

Final run on the final code against `personal_ai_os_test` (PostgreSQL 16.10):

```
Tests run: 14, Failures: 0, Errors: 0, Skipped: 0
BUILD SUCCESS
```

- `BackendApiIntegrationTest`: 12 tests, 0 failures, 0 errors, 0 skipped
- `HealthIntegrationTest`: 2 tests, 0 failures, 0 errors, 0 skipped

Tests use `@SpringBootTest` + `MockMvc` with `.apply(springSecurity())` and the real PostgreSQL datasource; no mocks, no H2, no Testcontainers. Test coverage:

| Test | Coverage |
|---|---|
| `authRegistrationLoginValidationJwtAndGoogleAreReal` | Register, duplicate email 409, login, wrong password 401, validation 400, JWT-protected `/users/me`, invalid/missing JWT rejection, Google endpoint explicit 503 `GOOGLE_AUTH_NOT_CONFIGURED` with "No fake authentication was performed." |
| `refreshTokenRotationAndRevocation` | Refresh rotation (r1→r2→r3), reuse of rotated token 401 `INVALID_REFRESH_TOKEN`, logout requires Bearer token, refresh after logout 401 |
| `crossUserIsolationIsEnforcedOnOwnedResources` | User B cannot list/read/mutate/delete user A's resources (404 on owned mutations) |
| `financeCrudPersistsAndUpdates` | Accounts, budgets, goals, transactions create/update/snapshot persistence |
| `productivityCrudCoversTasksRemindersRoutinesNotesGoals` | Tasks, reminders, routines, notes, goals CRUD and snapshot |
| `studyAndCareerCrudPersistsAndChecksOwnership` | Courses, assignments, exams, blocks and career applications/goals/milestones/projects/skills with ownership checks |
| `workspaceMetadataCrudAndSearch` | Folders, metadata-only documents, favorite update, folder deletion nulls document folder, workspace search |
| `automationRunSafeguardsAndExecutionLog` | Disabled workflow run blocked with 409 `WORKFLOW_DISABLED`, enabled run records log detail "No external side effects", initial `lastRun` "Never" |
| `assistantPersistsMessagesAndFailsExplicitlyWhenProviderIsMissing` | Thread creation, message send with no AI provider returns 503 `AI_NOT_CONFIGURED` with "No fake AI response was generated.", user message remains persisted and no assistant message is fabricated |
| `notificationsReadUnreadDismissAndActivityAreUserScoped` | Notifications read/unread/dismiss and two-user isolation; activity rows are user-scoped (rows inserted via `JdbcTemplate` because activity has no write API) |
| `dashboardAndSearchReturnOnlyTheAuthenticatedUsersData` | Dashboard counts and global search are DB-backed and user-scoped |
| `settingsDefaultsUpdateAndPersistence` | Default settings, update/clamping (`glassIntensity` 150→100), persistence |
| `HealthIntegrationTest` (2) | `/api/v1/health` and `/actuator/health` return UP without auth |

---

## 5. Live HTTP verification (real server, real restart)

A standalone Node script (`backend/scripts/live-api-verification.mjs`) was run against the packaged jar (`target/personal-ai-os-backend-0.1.0.jar`) serving on `http://127.0.0.1:8080` backed by `personal_ai_os_test`. The script uses real HTTP requests and an external state file (`D:\Temp\opencode\verification\live-state.json`) for IDs and ephemeral throwaway credentials; no secrets are printed.

Flow:

1. **Seed phase** against running server: **62 checks passed, 0 failed**.
2. Backend process **stopped** (port 8080 confirmed free).
3. Backend process **restarted** against the same database.
4. **Verify phase** using the persisted state: **23 checks passed, 0 failed**.

Server logs for both runs: **0 ERROR / unhandled exceptions**. Only startup warning was Spring Boot's default in-memory `UserDetailsServiceAutoConfiguration` generated-password warning; application authentication uses the JWT filter chain.

Seed coverage (62 checks):
- Health (`/api/v1/health`, `/actuator/health` 200 UP), register/login/invalid credentials/validation, missing/invalid JWT rejection, duplicate email 409, Google explicit non-fake 503, refresh rotation, rotated-token reuse rejection, logout and refresh-after-logout rejection.
- Finance account/budget/goal/transaction create/update + snapshot.
- Productivity task/reminder/routine/note/goal create/update/delete + snapshot.
- Study course/assignment/exam/block and career application/goal/milestone/project/skill create/update/delete.
- Workspace folder/document create, search, update (folder delete behavior also covered in tests).
- Automation disabled-workflow run blocked 409 `WORKFLOW_DISABLED`; enable; run records execution with no external side effects.
- Assistant thread create; send message fails explicitly 503 `AI_NOT_CONFIGURED`; persisted user message and no fabricated assistant reply.
- Notifications create unread, mark read, dismiss; activity read path (seeded by `psql` `INSERT INTO activity_log` since no write API exists).
- Settings defaults and update with clamping.
- Two-user isolation: B sees no A finance data, B cannot mutate A account/course/thread/notification, B search excludes A documents; A dashboard/search DB-backed; B dashboard has none of A data.

Verify-after-restart coverage (23 checks):
- Login A/B after restart; pre-restart refresh token still valid and rotates; rotated reuse rejected.
- Persisted finance (updated account/transaction, budget, goal), productivity (completed task, counts, deleted routine), study (updated course, assignment/exam, deleted block), career (updated application, deleted skill, other entities).
- Persisted workspace folder/document + search, automation workflow/log (`lastRun` not "Never"), assistant thread with exactly the single persisted user message.
- Persisted notifications read/dismissed flags, seeded activity row returned, settings persisted.
- Isolation after restart (B sees no A finance data, cannot mutate A account, search returns no A data), dashboard summary and global search after restart.

### CORS preflight (manual curl)

With `ALLOWED_ORIGINS` configured to include `http://localhost:8081`:

- `OPTIONS /api/v1/health` with `Origin: http://localhost:8081` → **HTTP 200**, `Access-Control-Allow-Origin: http://localhost:8081`, `Access-Control-Allow-Methods: GET,POST,PUT,PATCH,DELETE,OPTIONS`, `Access-Control-Allow-Credentials: true`.
- Same request with `Origin: http://evil.example` → **HTTP 403**, no allow-origin header.

---

## 6. Defects found and fixed during verification

All were real defects exposed only by running against PostgreSQL / the real Spring context:

1. **Application failed to start**: `AiProviderService` required a `RestClient.Builder` bean that Spring Boot did not auto-configure (`UnsatisfiedDependencyException`). Fixed by constructing `RestClient.create()` directly in `AiProviderService`.
2. **`/actuator/health` returned 503 DOWN**: the optional Spring Mail health indicator tried to connect with no SMTP host configured. Fixed in `application.yml` with `management.health.mail.enabled: ${MAIL_HEALTH_ENABLED:false}` so unconfigured mail does not mark the service unhealthy; can be enabled with `MAIL_HEALTH_ENABLED=true` once real SMTP is configured.
3. **JSONB inserts failed**: Hibernate bound JSONB columns as `varchar`, producing `column "checklist_json" is of type jsonb but expression is of type character varying`. Fixed by adding `@JdbcTypeCode(SqlTypes.JSON)` to the JSONB fields in `StudyEntities`, `AssistantEntities`, `WorkspaceEntities`, and `AutomationEntities`. Verified stored values are real JSON arrays via `jsonb_typeof`.
4. **Assistant user message lost on provider failure**: `AssistantService.sendMessage` was `@Transactional`, so the explicit `AI_NOT_CONFIGURED` failure rolled back the persisted user message. Transactional boundary removed from the orchestration method so the user message persists while no assistant message is fabricated.
5. **Unhandled exceptions produced no server-side log detail**: added error logging (without changing API responses) to `GlobalExceptionHandler.handleGeneric`.
6. **Tests bypassed the security filter chain in MockMvc**: added `SecurityMockMvcConfigurers.springSecurity()` in `BackendApiIntegrationTest`; replaced unreliable `@Autowired ObjectMapper` with `new ObjectMapper()` (Boot 4 context does not expose that bean here).
7. **Live verification script generated a new random password on `verify` instead of reusing the seed run's stored password**, causing post-restart login 401. Fixed to read the password from the external state file for login.

---

## 7. Acceptance criteria status

| Criterion | Status | Evidence / notes |
|---|---|---|
| PostgreSQL 16 installed from official source and reachable | **PASS** | PostgreSQL 16.10 EDB official zip; `psql` connects as least-privilege app role; UTF8/C cluster on `127.0.0.1:5432` |
| Verify service/psql connectivity | **PASS** | `psql` version/role/DB queries; Hikari connects in app/test logs |
| Database `personal_ai_os_test` + dedicated app user | **PASS** | DB owned by `personal_ai_os_app` (non-superuser, no createdb/createrole) |
| Flyway V1–V3 in `flyway_schema_history` | **PASS** | 3 rows, `success = t`, validated and up to date on restarts |
| Fresh-database migration | **PASS** | `personal_ai_os_fresh` migrated from `<< Empty Schema >>` through v3 in 0.544s; app started, health UP |
| Tables/FKs/indexes/constraints | **PASS** | 30 tables (29 app + history), 30 PK, 30 FK, 6 unique, 0 check, 47 indexes; identical on fresh + test DB |
| Real-PostgreSQL integration tests, zero skipped, no weakened assertions | **PASS** | `mvn clean test`: 14 tests, 0 failures, 0 errors, 0 skipped, BUILD SUCCESS |
| Auth: register/login/invalid/JWT | **PASS** | Integration tests + live seed checks |
| Auth: refresh token rotation and revocation | **PASS** | r1→r2→r3 rotation, reuse 401, logout revokes; also verified across real restart |
| Real Google Sign-In | **BLOCKED** | No `GOOGLE_CLIENT_ID` configured and no Google token verification/exchange implemented; endpoint returns explicit 503 `GOOGLE_AUTH_NOT_CONFIGURED` with "No fake authentication was performed." Verified that it refuses to fake auth |
| Email verification / password-reset delivery | **NOT TESTED / BLOCKED** | No `MAIL_*` configured, so no real mail delivery possible; endpoints not exercised in this verification. Mail health check disabled by default because SMTP is unconfigured |
| Two-user isolation | **PASS** | Integration test + 8 live isolation checks; verified before and after restart |
| Finance | **PASS** | Integration test + live CRUD/snapshot + restart persistence |
| Productivity | **PASS** | Integration test + live CRUD/snapshot + restart persistence (routine deleted persists) |
| Study / Career | **PASS** | Integration test + live CRUD + ownership 404s + restart persistence |
| Workspace metadata/search | **PASS** | Integration test + live CRUD/search + restart persistence |
| Automation create/update/run safeguards | **PASS** | Disabled run 409 `WORKFLOW_DISABLED`; enabled run records log with "No external side effects"; persisted across restart |
| Assistant persisted conversations / message storage | **PASS** | Thread + user message persisted in PostgreSQL and returned after real restart; no assistant message fabricated on failure |
| Assistant AI config + failure handling | **PASS (failure path)** | Explicit 503 `AI_NOT_CONFIGURED` with "No fake AI response was generated."; user message persists |
| Assistant successful real AI reply | **BLOCKED** | No `AI_PROVIDER` / `AI_API_KEY` / `AI_MODEL` (`AI_BASE_URL`) configured; no real provider was called. **AI is not reported as working** |
| Activity persistence + read path | **PASS (read path)** | Activity has no write API; rows inserted directly with `psql` `INSERT INTO activity_log (...)` against the real DB, then read via `GET /api/v1/activity`, user-scoped, and verified after restart. Write path is not applicable/absent |
| Notifications persistence + read/unread/dismiss | **PASS** | Integration test + live create/read/dismiss/list + restart persistence |
| Dashboard DB-backed and user-specific | **PASS** | Integration test + live before/after restart; user B sees none of A's counts |
| Global search DB-backed and user-specific | **PASS** | Integration test + live; returns task/course/document for A, none of A's data for B |
| Settings defaults/update/persistence | **PASS** | Integration test + live (clamping 150→100) + restart persistence |
| Persistence across backend restart | **PASS** | Real process stop/start; verify phase 23/23 checks passed |
| CORS configuration | **PASS** | Allowed origin preflight 200 with expected headers; disallowed origin 403 |
| Physical Android device/emulator verification | **NOT TESTED** | Out of scope of backend/PostgreSQL verification; no device/emulator used |

---

## 8. Notes and limitations

- The test database is disposable and is not truncated between runs; tests use unique emails per run, and the live script creates one throwaway user set per seed run. At the end of verification `personal_ai_os_test` contained 68 users (3 from the live run) and 1 persisted live assistant message.
- `activity_log` rows were inserted by `psql` / `JdbcTemplate` because the backend exposes no activity write API; this verifies schema/read/isolation/persistence only.
- Spring Boot logs a startup `WARN` from `UserDetailsServiceAutoConfiguration` about a generated in-memory security password. It is not used by the API (custom JWT auth filter chain is what was exercised); worth cleaning up separately by excluding that auto-configuration, but it did not affect behavior.
- Logs/state/DB cluster/binaries live outside the repository under `D:\Temp\opencode\` and were not committed. The temporary superuser password file used during `initdb` (`D:\Temp\opencode\pgdl\superpw.txt`) is outside the repo and should be deleted when the local cluster is no longer needed.
- AI provider success path, Google Sign-In success path, and mail delivery remain unverified for lack of real credentials/services; the application explicitly refuses to fake these.

---

## 9. Exact commands

All commands run from `D:\p\backend` unless noted. Secrets were loaded by dot-sourcing the external `D:\Temp\opencode\verification\pg.env.ps1`; no secret values appear here.

PostgreSQL binaries / cluster (PowerShell):

```powershell
& "D:\Temp\opencode\pgsql\pgsql\bin\postgres.exe" --version
& "D:\Temp\opencode\pgsql\pgsql\bin\initdb.exe" -D "D:\Temp\opencode\pgdata" -U postgres --encoding=UTF8 --locale=C --auth-host=scram-sha-256 --auth-local=scram-sha-256 --pwfile="D:\Temp\opencode\pgdl\superpw.txt"
& "D:\Temp\opencode\pgsql\pgsql\bin\pg_ctl.exe" -D "D:\Temp\opencode\pgdata" -l "D:\Temp\opencode\pg.log" -o "-p 5432 -h 127.0.0.1" start

# verify
& "D:\Temp\opencode\pgsql\pgsql\bin\psql.exe" -h 127.0.0.1 -p 5432 -U postgres -d postgres -c "SELECT version();"
```

Role/database creation was done as the local superuser via `psql` (passwords omitted).

Build and test (real PostgreSQL via env):

```powershell
. D:\Temp\opencode\verification\pg.env.ps1
mvn clean test
# -> Tests run: 14, Failures: 0, Errors: 0, Skipped: 0 — BUILD SUCCESS
```

Package and fresh-DB migration:

```powershell
. D:\Temp\opencode\verification\pg.env.ps1
mvn -q -DskipTests package
$env:DB_NAME='personal_ai_os_fresh'
$env:DB_URL='jdbc:postgresql://127.0.0.1:5432/personal_ai_os_fresh'
java -jar D:\p\backend\target\personal-ai-os-backend-0.1.0.jar
```

Schema verification:

```powershell
. D:\Temp\opencode\verification\pg.env.ps1
$env:PGPASSWORD=$env:DB_PASSWORD
& "$env:PG_BIN\psql.exe" -h 127.0.0.1 -p 5432 -U $env:DB_USERNAME -d personal_ai_os_fresh -X -v ON_ERROR_STOP=1 -f D:\Temp\opencode\verification\verify-schema.sql
& "$env:PG_BIN\psql.exe" -h 127.0.0.1 -p 5432 -U $env:DB_USERNAME -d personal_ai_os_test  -X -v ON_ERROR_STOP=1 -f D:\Temp\opencode\verification\verify-schema.sql
```

Live HTTP verification (server restart between phases):

```powershell
. D:\Temp\opencode\verification\pg.env.ps1
# terminal 1
java -jar D:\p\backend\target\personal-ai-os-backend-0.1.0.jar
# terminal 2 (seed)
$env:PSQL_BIN="$env:PG_BIN\psql.exe"
$env:DB_PORT='5432'
node D:\p\backend\scripts\live-api-verification.mjs seed D:\Temp\opencode\verification\live-state.json
# stop the backend process, confirm port 8080 is free, start it again, then:
node D:\p\backend\scripts\live-api-verification.mjs verify D:\Temp\opencode\verification\live-state.json
```

CORS preflight check:

```powershell
curl.exe -s -o NUL -D - -X OPTIONS http://127.0.0.1:8080/api/v1/health -H "Origin: http://localhost:8081" -H "Access-Control-Request-Method: GET"
curl.exe -s -o NUL -D - -X OPTIONS http://127.0.0.1:8080/api/v1/health -H "Origin: http://evil.example" -H "Access-Control-Request-Method: GET"
```

Verification artifacts (outside the repository, not committed): `D:\Temp\opencode\verification\` (logs, schema outputs, live state) and `D:\Temp\opencode\pgdata\` (cluster data).
