# Productivity Integration Audit (Batch 3)

Date: 2026-03-13
Repo: `D:\p` (HEAD `902783d` at audit start)
Backend: Spring Boot (`D:\p\backend`, verified commit `0da9a77`), PostgreSQL 16, API base `http://127.0.0.1:8080/api/v1`

## Scope

Audit target: existing Life & Productivity mobile module (`src/components/productivity/ProductivityModuleScreen.tsx`) against real backend productivity contract. No backend/schema changes.

## Actual backend contract (source of truth)

Source inspected:
- `backend/src/main/java/com/personalaios/productivity/ProductivityController.java`
- `backend/src/main/java/com/personalaios/productivity/ProductivityDtos.java`
- `backend/src/main/java/com/personalaios/productivity/ProductivityService.java`
- `backend/src/main/java/com/personalaios/productivity/ProductivityEntities.java`
- `backend/src/main/java/com/personalaios/productivity/ProductivityRepositories.java`

### Endpoints (authenticated; ownership enforced by `findByIdAndUserId`)

| Method | Path | Request | Response | Notes |
|---|---|---|---|---|
| GET | `/productivity` | - | `Snapshot` | Current-user snapshot |
| POST | `/productivity/tasks` | `TaskRequest` | `TaskResponse` (201) | Create task |
| PUT | `/productivity/tasks/{id}` | `TaskRequest` | `TaskResponse` | Update task (incl. completion) |
| DELETE | `/productivity/tasks/{id}` | - | 204 | Delete task |
| POST/PUT/DELETE | `/productivity/reminders/{id?}` | `SimpleRequest` | `SimpleResponse`/204 | Simple item kind=reminder |
| POST/PUT/DELETE | `/productivity/routines/{id?}` | `SimpleRequest` | `SimpleResponse`/204 | Simple item kind=routine |
| POST/PUT/DELETE | `/productivity/notes/{id?}` | `SimpleRequest` | `SimpleResponse`/204 | Simple item kind=note |
| POST/PUT/DELETE | `/productivity/goals/{id?}` | `SimpleRequest` | `SimpleResponse`/204 | Simple item kind=goal |

No other productivity endpoints exist.

### DTOs / fields

- `TaskRequest { title:@NotBlank, dueLabel:@NotBlank, time:@NotBlank, priority:@NotBlank, completed:boolean, courseCode:String? }`
- `TaskResponse { id, title, dueLabel, time, priority, completed, courseCode }`
- `SimpleRequest { title:@NotBlank, meta:String? }`
- `SimpleResponse { id, title, meta }`
- `Snapshot { tasks[], reminders[], routines[], notes[], goals[] }`

### Persistence/model notes

- Task entity: `title`, `dueLabel`, `timeLabel` (mapped to `time` in DTO), `priority`, `completed` (bool), `courseCode`, timestamps.
- Simple item entity: `kind`, `title`, `meta` (default `""`), timestamps.
- Snapshot ordering: tasks by `createdAt DESC`; simple lists by `createdAt DESC` per kind.
- Not-found/not-owned returns 404 `NOT_FOUND`; wrong kind also 404.

## Mobile mapping (existing)

- `src/api/contracts.ts` matches DTOs.
- `src/api/productivity.ts` matches all existing endpoints.
- `src/repositories/productivity-repository.ts` maps task/simple DTOs and registers sync collections for tasks/reminders/routines/notes/goals; `extraHydratePatch` clears `taskOverrides` after hydration.
- `src/state/workspace-store.ts` manages productivity tasks/simple entries locally and marks tasks completed via `setTaskCompleted` (also updates taskOverrides). Store mutations are diff-synced by sync engine.

## Supported vs unsupported (must be honest)

Supported by backend:
- Task CRUD, completion flag via task update, priority/dueLabel/time/courseCode fields.
- Reminder/routine/note/goal CRUD as simple `{title, meta}` records.

Not supported by backend (no endpoint/field):
- Separate task completion endpoint or completion timestamp.
- Task due date as ISO timestamp / timezone-aware schedule (only `dueLabel` string + `time` string).
- Calendar endpoint; calendar is derived locally from tasks/study blocks.
- Routine recurrence semantics, schedule model, or "done today" server persistence (`productivityRoutineProgress` is local-only).
- Reminder datetime/reminder firing semantics.
- Rich note body/content model (only title+meta).
- Server-side search/filter/pagination.

## Gaps to close in Batch 3

1. Add backend sync/loading/error/retry banner to Productivity screen (reuse sync store + refreshBackendWorkspace).
2. Add honest empty states for Tasks/Calendar/Routines/Reminders/Notes/Goals when backend data is empty.
3. Add mutation guards/feedback for create/update/delete/complete operations; surface sync failures.
4. Ensure task completion persists through normal task update sync (store already updates `productivityTasks.completed`; sync engine diffs and sends PUT).
5. Keep routine "done today" local-only but label it honestly (not backend-synced).
6. Prevent duplicate submissions / disable during mutation where needed.
7. Verify real CRUD + read-after-write + isolation + logout/account-switch cleanup.
8. Browser/CDP E2E for Tasks/Calendar/Routines/Notes.

## Risks

- `dueLabel`/`time` are free-form strings; calendar mapping is heuristic (`dueToDate` parses labels like Today/Tomorrow/weekday). Not timezone-safe beyond device-local interpretation.
- Routine completion progress is device-local only (no backend field). Must not be presented as synced.
- Notes are title+meta only; no rich body.
