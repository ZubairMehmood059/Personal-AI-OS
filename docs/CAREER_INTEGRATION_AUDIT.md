# Career Integration Audit (Batch 4)

Date: 2026-03-13
Repo: `D:\p` (HEAD `9f2da37` at audit start)
Backend: Spring Boot (`D:\p\backend`, verified commit `0da9a77`), PostgreSQL 16, API base `http://127.0.0.1:8080/api/v1`

## Scope

Audit target: existing Career mobile module (`src/components/career/CareerModuleScreen.tsx`) against real backend career contract. No backend/schema changes.

## Actual backend contract (source of truth)

Source inspected:
- `backend/src/main/java/com/personalaios/career/CareerController.java`
- `backend/src/main/java/com/personalaios/career/CareerDtos.java`
- `backend/src/main/java/com/personalaios/career/CareerService.java`
- `backend/src/main/java/com/personalaios/career/CareerEntities.java`

### Endpoints (authenticated; ownership via `findByIdAndUserId`)

| Method | Path | Request | Response |
|---|---|---|---|
| GET | `/career` | - | `CareerSnapshot` |
| POST/PUT/DELETE | `/career/goals/{id?}` | `GoalRequest` | `GoalResponse` / 204 |
| POST/PUT/DELETE | `/career/skills/{id?}` | `SkillRequest` | `SkillResponse` / 204 |
| POST/PUT/DELETE | `/career/milestones/{id?}` | `MilestoneRequest` | `MilestoneResponse` / 204 |
| POST/PUT/DELETE | `/career/projects/{id?}` | `ProjectRequest` | `ProjectResponse` / 204 |
| POST/PUT/DELETE | `/career/applications/{id?}` | `ApplicationRequest` | `ApplicationResponse` / 204 |

No other career endpoints exist.

### DTOs/fields

- `GoalRequest { title, focus?, horizon?, progress:BigDecimal }`
- `SkillRequest { name, proficiency:BigDecimal }`
- `MilestoneRequest { title, done:boolean }`
- `ProjectRequest { name, summary?, stack? }`
- `ApplicationRequest { role, company, status, updatedLabel?, nextStep?, activityDate:LocalDate? }`
- Snapshot: `{goals[], skills[], milestones[], projects[], applications[]}`

### Persistence notes

- Goals/skills/milestones/projects: `createdAt ASC`.
- Applications: `createdAt DESC`; `activityDate` is a real `LocalDate` (nullable).
- Progress/proficiency stored as `BigDecimal(5,4)`.
- Ownership enforced by user-scoped lookups; missing/not-owned => 404 `NOT_FOUND`.
- Service normalizes nullable strings to empty string on write.

## Supported / unsupported

Supported:
- Career goals CRUD.
- Skills CRUD.
- Milestones/roadmap CRUD (including done flag).
- Projects/portfolio CRUD.
- Job applications CRUD (status/next step/activity date).

Not supported (no backend endpoint/field):
- Resume upload/management.
- Job board/external opportunity API.
- AI career recommendations.
- Rich profile object beyond existing entities.
- Server-side analytics.

## Mobile mapping notes

- Existing `src/api/career.ts` and `src/repositories/career-repository.ts` match backend paths/fields.
- Repo maps progress/proficiency: accepts 0..1 or >1 as percent/100.
- Application `activityDate` is passed as `YYYY-MM-DD` or null; repo normalizes with `toLocalDateOrNull`.
- Sync engine already wired; career snapshot hydrates into workspace store.

## Gaps to close

- Add backend sync/loading/error/retry banner + mutation feedback/guard in Career screen.
- Ensure honest empty states for fresh backend accounts.
- Verify real CRUD, isolation, restart persistence, and browser E2E.
