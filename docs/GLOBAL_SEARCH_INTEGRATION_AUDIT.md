# Global Search Backend Integration Audit (Batch 10)

Date: 2026-12-20
Repo: `D:\p`
Branch: `master`
HEAD at start: `a4dffb9` (Batch 9.1)
Backend: Spring Boot / PostgreSQL (no schema changes in this batch)

Scope: replace client-side-only Global Search with genuine user-scoped backend
search across the supported modules, preserve the existing UI/design and
architecture (`UI -> Zustand/React Query -> Repository -> Typed API Client ->
Spring Boot -> PostgreSQL`), and verify security, validation, pagination, and
isolation.

## 1. Existing search surfaces audited

| Surface | Files | Finding |
|---|---|---|
| Home Global Search overlay | `src/components/home/HomeOverlays.tsx` | Built results locally by calling `buildSearchEntries` over local `workspace-store` slices (`assistantThreads`, tasks, reminders/routines/notes/goals, study courses/assignments/exams/blocks, finance transactions/budgets/goals, career goals/skills/roadmap/projects/applications, workspace documents, automation workflows). No backend call; empty state even mentioned local sync hydration. |
| Local search index | `src/lib/search.ts` | `buildSearchEntries` + `SearchState` constructed fake local entries from seeded/synced store state, filtered client-side, and sliced to 30. Only caller was `HomeSearchOverlay`. |
| Dashboard backend search | `backend/.../dashboard/DashboardController.java` (`GET /api/v1/search?q=`) | Searched only productivity tasks, study courses/assignments, and workspace documents by simple title/code `contains`. Returned unpaginated `Map` with `{query, results:[{type,id,title,route}]}`. No module filter, no description, no ranking, no bounds, no validation, no route deep-linking for workspace/study. |
| Workspace backend search | `backend/.../workspace/WorkspaceController.java` (`GET /api/v1/workspace/search?q=`) | Title-only workspace document search (`findAllByUserIdAndTitleContainingIgnoreCase`), blank query returns empty. Kept intact for compatibility. |
| Mobile API helper | `src/api/dashboard.ts` (`searchWorkspace`) | Called legacy `/search?q=` directly; no callers in app. Kept as compatibility helper delegating to new `searchGlobal`. |
| Typed contracts | `src/api/contracts.ts` | `SearchResultDto` had only `type,id,title,route`; response only `query,results`. Extended with `module,description` and pagination metadata while retaining old fields. |
| Mock seed search entries | `src/data/mock-data.ts` (`SEARCH_ENTRIES`, `SearchEntry`) | Seeded preview data not used by backend search or the migrated overlay. Left untouched as unrelated preview data. |

## 2. Backend module & field audit

All listed tables are user-owned via a `user_id` foreign key (workspace document
folder join also checks `f.user_id = d.user_id`). Every search SQL branch filters
`user_id = :userId` in PostgreSQL; the authenticated principal supplies the user
id and no client-provided user id is accepted.

| Module | Tables / user ownership | Searchable fields (PostgreSQL `STRPOS(LOWER(field), LOWER(:q))` literal substring) | Result title / description | Result `type` | Route |
|---|---|---|---|---|---|
| Assistant (M1) | `assistant_threads.user_id` | `title` | Thread title / `Thread · updatedLabel` | `thread` | `/assistant` |
| Finance (M2) | `finance_accounts.user_id` | `name`, `kind` | `name` / `Account · kind` | `account` | `/module/finance` |
| Finance (M2) | `finance_budgets.user_id` | `category` | `category` / `Budget · $spent of $limit` | `budget` | `/module/finance` |
| Finance (M2) | `finance_goals.user_id` | `name` | `name` / `Savings goal · $saved of $target` | `goal` | `/module/finance` |
| Finance (M2) | `finance_transactions.user_id` | `title`, `category`, `type`, `date_label` | `title` / `Transaction · Type · category · $amount` | `transaction` | `/module/finance` |
| Productivity (M3) | `productivity_tasks.user_id` | `title`, `course_code`, `due_label`, `priority` | `title` / `Task · priority · due time · Done?` | `task` | `/module/productivity` |
| Productivity (M3) | `productivity_simple_items.user_id` + `kind IN (reminder,routine,note,goal)` | `title`, `meta` | `title` / kind label (`Reminder`/`Routine`/`Note`/`Personal goal`) + `meta` | `reminder`, `routine`, `note`, `goal` | `/module/productivity` |
| Study (M4) | `study_courses.user_id` | `code`, `title`, `professor`, `schedule`, `room` | `code — title` / `Course · N credits · grade` | `course` | `/module/study?course=<encoded code>` |
| Study (M4) | `study_assignments.user_id` | `title`, `course_code`, `due_label` | `title` / `Assignment · courseCode · due` | `assignment` | `/module/study` |
| Study (M4) | `study_exams.user_id` | `title`, `course_code`, `date_label`, `room` | `courseCode title` / `Exam · date · room` | `exam` | `/module/study` |
| Study (M4) | `study_blocks.user_id` | `title`, `course_code`, `day_label` | `title` / `Study block · courseCode · day time` | `study_block` | `/module/study` |
| Career (M5) | `career_goals.user_id` | `title`, `focus`, `horizon` | `title` / `Career goal · horizon · focus` | `goal` | `/module/career` |
| Career (M5) | `career_skills.user_id` | `name` | `name` / `Skill · N% proficiency` | `skill` | `/module/career` |
| Career (M5) | `career_milestones.user_id` | `title` | `title` / `Roadmap milestone · Done/Open` | `milestone` | `/module/career` |
| Career (M5) | `career_projects.user_id` | `name`, `stack`, `summary` | `name` / `Project · stack` | `project` | `/module/career` |
| Career (M5) | `career_applications.user_id` | `role`, `company`, `status`, `next_step` | `role — company` / `Application · status · nextStep` | `application` | `/module/career` |
| Workspace (M6) | `workspace_documents.user_id` + owned folder join | `title`, `file_name`, `summary`, folder `name` | `title` / `Document · category · folder` | `document` | `/module/workspace?document=<encoded id>` |
| Automation (M7) | `automation_workflows.user_id` | `name`, `trigger_text`, `condition_text`, `action_text` | `name` / `Automation · Active/Paused` | `workflow` | `/module/automation` |

### Fields/modules intentionally not searched

- **Activity log and notifications**: operational/history streams (`activity_log`,
  `notifications`) are not part of the seven module filters in the search UI and
  are not domain records. Excluded to avoid mixing transient alerts with search
  results and to keep result semantics predictable.
- **Assistant message bodies and JSON attachment/proposal payloads**: thread title
  is the bounded, relevant conversation identifier. Full message/proposal JSON is
  potentially large/sensitive and not needed for navigation; excluded.
- **Automation logs and permissions JSON**: run logs are operational history and
  permissions JSON is configuration metadata, not a searchable user record.
- **Workspace takeaways JSON / stored file content**: there is no document content
  storage/search backend; only metadata (`title`, `file_name`, `summary`, folder
  name) is real and user-owned in PostgreSQL.
- **Numeric/status-only fields outside the listed columns**: amounts remain in the
  displayed description for context; searching arbitrary numbers was not added.

## 3. Unified backend contract

Endpoint: `GET /api/v1/search`

Query parameters:
- `q` (optional, defaults to `""`): trimmed query; blank/whitespace returns an
  empty page with `200`; max length 100 characters (longer -> `400 VALIDATION_ERROR`).
- `module` (optional; blank or `all` = all supported modules): one of
  `assistant`, `finance`, `productivity`, `study`, `career`, `workspace`,
  `automation` (case-insensitive). Unknown -> `400 VALIDATION_ERROR`.
- `page` (optional, default `0`, integer `0..10000`; invalid -> `400`).
- `size` (optional, default `20`, integer `1..50`; invalid -> `400`).

Response (`SearchResponse`):
```json
{
  "query": "budget",
  "module": "all",
  "page": 0,
  "size": 20,
  "total": 4,
  "hasMore": false,
  "results": [
    {
      "id": "<uuid>",
      "module": "finance",
      "type": "budget",
      "title": "Food",
      "description": "Budget · $100.00 of $500.00",
      "route": "/module/finance"
    }
  ]
}
```

Compatibility: legacy fields `query`, `results[].type`, `results[].id`,
`results[].title`, `results[].route` are still present. Existing
`GET /api/v1/workspace/search` is unchanged. Legacy `DashboardController /search`
was replaced by `SearchController /search` (same path/method).

Ordering is deterministic and relevance-aware:
1. title exact match, then title prefix match, then title contains match, then
   matches in secondary fields (`rank` 0-3);
2. module order (`assistant` … `automation`);
3. `updated_at DESC`;
4. `id ASC`.

Implementation notes:
- `SearchService` builds a parameterized PostgreSQL `UNION ALL` across the 18
  branch queries with a count query and a bounded `LIMIT/OFFSET` page query.
  Values are bound (`:userId`, `:q`, `:size`, `:offset`); no query text/input is
  interpolated into SQL, so quotes and `%`/`_` are treated literally (verified by
  tests).
- `SearchController` uses the existing `CurrentUser` principal and returns
  `SearchDtos.SearchResponse`.
- `GlobalExceptionHandler` additionally maps non-numeric parameter type mismatches
  to `400 VALIDATION_ERROR`.
- No schema migration or new index was added (per batch constraints); every branch
  is scoped by the existing `user_id` indexes/filter and result/page sizes are
  bounded.

## 4. Mobile integration design decisions

- **API client**: new `src/api/search.ts` `searchGlobal(request, signal)` calls
  `GET /search` via the shared `apiRequest` client (Bearer auth, refresh
  handling, timeout, abort signal). `src/api/dashboard.ts` `searchWorkspace` now
  delegates to it.
- **Repository**: new `src/repositories/search-repository.ts` maps DTOs to
  `SearchResultRecord`/`SearchPage`, validates module values, sanitizes routes
  (must be an internal `/...` route; fallback module route otherwise), and
  defines user-scoped query keys `['search', userId, query, module]`.
- **Hook**: new `src/hooks/use-global-search.ts` uses `useInfiniteQuery` with:
  - 300 ms debounce (`useDebouncedValue`), trimmed query;
  - module filter in the query key so changing filters refetches from backend;
  - `pageParam`/`getNextPageParam` using backend `hasMore` for load-more;
  - `AbortSignal` passed to the API client and `queryClient.cancelQueries` on
    key/session/visibility cleanup for cancellation/stale-response protection;
  - user id + debounced query + module in the query key; React Query never
    reuses another user's/query's cached page;
  - no fetch for blank queries and no local workspace-store fallback.
- **UI** (`HomeOverlays.tsx` `HomeSearchOverlay`): preserved existing glass modal,
  header, field, module chips, module grouping and result rows. Added backend
  loading skeleton, honest unavailable state outside authenticated backend mode,
  error + `Try again`, empty state, result count (`Showing X of Y`), load-more
  button with remaining count and next-page error/retry, and deep-link navigation
  from backend routes. Local `buildSearchEntries` usage and local state slices
  were removed from the overlay; `src/lib/search.ts` now only exports module
  filter definitions.
- **Session isolation**: existing `queryClient.clear()` on logout/account switch
  in `app/_layout.tsx` remains; search keys are user-scoped as an additional
  guard.

## 5. Security & input-validation checklist

- All search SQL branches filter by `user_id = :userId`; workspace folder join is
  also constrained to the same user. No client-specified user id/path traversal
  exists.
- Query is parameterized; literal wildcard/injection attempts do not broaden
  results.
- Authentication required (existing Spring Security config protects `/api/v1/**`;
  verified with unauthenticated request test).
- Validation bounds: query length, module allowlist, page range, size range.
- Results are bounded per page (max 50); DTO exposes only id/module/type/title/
  description/route, not raw rows or other users' fields.
- Mobile routes are sanitized to same-app relative paths; no external URL
  navigation from backend data.

## 6. Verification plan

1. Backend Maven integration tests against real PostgreSQL:
   - all 18 searchable branch types / seven modules, pagination, deterministic
     ordering, module filters, deep-link routes;
   - blank/missing queries, literal `%`/quote/injection queries, invalid module /
     page / size / query length / non-numeric page, unauthenticated rejection;
   - two-user isolation and fresh-user empty results, mutation deletion reflected.
2. Live API verification with backend jar + real PostgreSQL: register users,
   seed data across modules, verify search/filter/pagination/isolation, restart
   backend and verify persisted data remains searchable; verify repository mapping
   and pure mobile logic via Node script.
3. `npx tsc --noEmit`, Expo web export.
4. Separate reporting for browser UI E2E and Android device/emulator E2E
   (environment limitations carried from prior batches).
