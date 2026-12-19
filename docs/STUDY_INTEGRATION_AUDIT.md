# Study Integration Audit (Batch 4)

Date: 2026-03-13
Repo: `D:\p` (HEAD `9f2da37` at audit start)
Backend: Spring Boot (`D:\p\backend`, verified commit `0da9a77`), PostgreSQL 16, API base `http://127.0.0.1:8080/api/v1`

## Scope

Audit target: existing Study mobile module (`src/components/study/StudyModuleScreen.tsx`) against real backend study contract. No backend/schema changes.

## Actual backend contract (source of truth)

Source inspected:
- `backend/src/main/java/com/personalaios/study/StudyController.java`
- `backend/src/main/java/com/personalaios/study/StudyDtos.java`
- `backend/src/main/java/com/personalaios/study/StudyService.java`
- `backend/src/main/java/com/personalaios/study/StudyEntities.java`

### Endpoints (authenticated; ownership via `findByIdAndUserId`)

| Method | Path | Request | Response |
|---|---|---|---|
| GET | `/study` | - | `StudySnapshot` |
| POST/PUT/DELETE | `/study/courses/{id?}` | `CourseRequest` | `CourseResponse` / 204 |
| POST/PUT/DELETE | `/study/assignments/{id?}` | `AssignmentRequest` | `AssignmentResponse` / 204 |
| POST/PUT/DELETE | `/study/exams/{id?}` | `ExamRequest` | `ExamResponse` / 204 |
| POST/PUT/DELETE | `/study/blocks/{id?}` | `BlockRequest` | `BlockResponse` / 204 |

No other study endpoints exist.

### DTOs/fields

- `CourseRequest { code, title, credits:int, grade, professor?, schedule?, room? }` / `CourseResponse` includes `id`.
- `AssignmentRequest { title, courseCode, dueLabel, weight?, progress:BigDecimal, checklistJson? }`
- `ExamRequest { courseCode, title, daysAway:int, dateLabel, room?, readiness:int }`
- `BlockRequest { title, courseCode, day, time, durationMin:int, status }`
- Snapshot: `{courses[], assignments[], exams[], blocks[]}`

### Persistence notes

- Courses: `createdAt ASC`.
- Assignments: `createdAt DESC`; `progress` is `BigDecimal(5,4)` in entity; `checklistJson` stored as jsonb string field.
- Exams: `daysAway ASC`.
- Blocks: `createdAt ASC`; `day/time` stored as labels (`dayLabel/timeLabel`).
- Ownership enforced on update/delete by user-scoped lookup; missing/not-owned => 404 `NOT_FOUND`.

## Supported / unsupported

Supported:
- Course CRUD.
- Assignment CRUD including progress and checklistJson string.
- Exam CRUD.
- Study block CRUD.

Not supported (no backend endpoint/field):
- GPA override server persistence (client-only state).
- Pomodoro timer server persistence (client-only).
- Separate checklist toggle endpoint (checklist is JSON inside assignment update).
- AI study planning/quiz generation.
- ISO timezone-aware schedule model (string labels only).
- Server-side analytics/progress endpoints beyond snapshot data.

## Mobile mapping notes

- Existing `src/api/study.ts` and `src/repositories/study-repository.ts` match backend paths/fields.
- Repo maps assignment checklist from/to JSON string; progress clamped to 0..1.
- Course uses code as client key and backend UUID as server key (`serverKeyOf`).
- Sync engine is already wired; study snapshot hydrates into workspace store.

## Gaps to close

- Add backend sync/loading/error/retry banner + mutation feedback/guard in Study screen.
- Ensure honest empty states for fresh backend accounts (no seeded merge).
- Keep GPA override/pomodoro local-only and honest.
- Verify real CRUD, isolation, restart persistence, and browser E2E.
