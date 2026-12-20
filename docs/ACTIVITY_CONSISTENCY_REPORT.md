# Activity Consistency & Partial Failure Report (Batch 9.1)

Date: 2026-12-20
Repo: `D:\p`
Branch: `master`
HEAD at start: `ebeb896`
Commit: `fix(activity): handle partial updates and synchronize dashboard`

Scope: corrective batch only. No backend/API/schema changes, no new event-generation
infrastructure, no dependency additions, no changes to unrelated modules.

## 1. Summary of changes

### New files
- `src/repositories/activity-repository.ts`
  - Maps backend `ActivityDto`/`NotificationDto` to `ActivityRecord`/`NotificationRecord`.
  - Module label/route mapping (`M1`-`M7`) for navigation without inventing backend fields.
  - Pure helpers: `getActiveNotificationRecords`, `getUnreadNotificationRecords`,
    `getUnreadNotificationCount`, `activityQueryKeys`.
  - Backend operations: `fetchActivityRecords`, `fetchNotificationRecords`,
    `markNotificationReadRecord`, `dismissNotificationRecord`,
    `createNotificationRecord`.
  - `markNotificationsReadBatch`: runs per-id PATCH calls with `Promise.allSettled`
    and reports independent per-id success/failure results.
  - `applyMarkReadBatchResults`: merges only server-confirmed results into current
    records, preserves failed/unattempted items, ignores stale/unknown ids, does not
    mutate inputs, and recalculates remaining unread count.
  - `summarizeMarkReadBatch`: produces success/partial/failure summaries with
    succeeded/failed and remaining-unread counts.
- `src/hooks/use-activity-data.ts`
  - Shared React Query hooks: `useActivityHistoryQuery`, `useNotificationsQuery`,
    `useNotificationActions`, `useActivitySession`.
  - User-scoped keys from `activityQueryKeys`.
  - Mutations update the shared notification cache only from backend-confirmed
    responses. Cache updates are no-ops when the cache entry is absent/cleared
    (prevents stale in-flight responses repopulating after logout/account switch).

### Modified files
- `app/(tabs)/activity.tsx`
  - Replaced direct API/local-state logic with shared React Query hooks.
  - Mark-all-read now uses per-item results, updates cache for succeeded items,
    keeps failed items unread, shows accurate partial/failure feedback, and offers
    "Retry remaining (n)" recomputed from unread cache entries.
  - In-flight mutation guards, disabled buttons while busy, mounted-ref guards,
    per-view error/retry, refresh control, loading/empty states.
  - Read/unread toggle via backend PATCH; dismiss via backend DELETE (soft dismiss).
- `app/(tabs)/index.tsx`
  - Removed local `readNotificationIds`, `dismissedNotificationIds`, `activityLog`
    reads from Dashboard.
  - Bell unread count now derives from backend notifications shared query.
  - Recent Activity now shows newest 3 backend activity records with loading,
    error + retry, and honest empty state.
  - Activity row timestamp formats backend `createdAt` relative time when valid;
    navigation uses mapped module route.
- `src/components/home/HomeOverlays.tsx`
  - Rebuilt `HomeNotificationsOverlay` on shared backend notifications query/actions.
  - Bell sheet list, unread count, mark-all-read, read-on-open, and soft dismiss all
    use backend data; partial-failure feedback and retry remaining unread supported.
  - Removed local-only notification source, local undo/restore action, and
    "LOCAL PREVIEW" badge. Footer honestly indicates backend-synced state.
- `app/_layout.tsx`
  - Clears `queryClient` when auth becomes anonymous and when authenticated user id
    changes, alongside existing `startBackendWorkspace`/`stopBackendWorkspace`.
- `src/state/workspace-store.ts`
  - `appendActivity` becomes a no-op when backend sync is enabled, preventing local
    mutation code from manufacturing activity history in backend mode.

### New documentation
- `docs/ACTIVITY_CONSISTENCY_AUDIT.md`
- `docs/ACTIVITY_CONSISTENCY_REPORT.md`

## 2. Cross-module producer audit result

Backend inspection confirmed:
- `activity_log` has no writer anywhere in backend main Java code; `ActivityService`
  only reads it. Fresh or existing users have empty activity history unless rows
  are seeded outside the application.
- Notifications are written only by `ActivityService.createNotification` via
  `POST /api/v1/notifications`.
- Finance, Productivity, Study, Career, Workspace, Assistant, and Automation services
  contain no calls to activity/notification repositories or services.

No backend event infrastructure was added in this batch (out of scope). Mobile now
shows only real backend activity/notification rows and honest empty states.

## 3. Behavior and limitations

- Dashboard, Home notifications overlay, and Activity screen share the same
  backend-backed React Query cache entries per user; unread count is computed from
  the same notification list in all three places.
- Mark-all-read is client-composed (no backend bulk endpoint). Partial failures keep
  failed notifications unread, show counts, and retry only remaining unread items.
- Dismiss is a backend soft dismiss (`dismissed=true`); there is no backend restore
  endpoint, so no undo action is offered.
- Activity DTO has no route field; navigation uses a documented module code to route
  map.
- No pagination, filtering, push notifications, or automatic domain event emission.
- Mock/developer preview mode is not used as a backend data source; backend activity
  and notifications appear only in authenticated backend sessions.

## 4. Verification

Legend: **PASS**, **FAIL**, **BLOCKED**, **NOT TESTED**.

Environment notes:
- PostgreSQL 16.10 started from `D:\Temp\opencode\pgsql\pgsql\bin` with data dir
  `D:\Temp\opencode\pgdata` on `127.0.0.1:5432`; test DB `personal_ai_os_test`.
- Backend JAR `D:\p\backend\target\personal-ai-os-backend-0.1.0.jar` running on
  `http://127.0.0.1:8080`; health endpoint `GET /api/v1/health` returned `UP`.
- Maven local repo `D:\Temp\opencode\m2repo`; log/outputs directed to `D:` because
  `C:` has limited free space. No caches or user data were deleted.
- Temporary test scripts live under `D:\Temp\opencode` and are not committed.

| Check | Result | Evidence / details |
|---|---|---|
| Maven tests against real PostgreSQL | **PASS** | `mvn "-Dmaven.repo.local=D:\Temp\opencode\m2repo" test` with Android Studio JBR and `pg.env.ps1`: `BUILD SUCCESS`, `Tests run: 14, Failures: 0, Errors: 0, Skipped: 0` (`BackendApiIntegrationTest` 12, `HealthIntegrationTest` 2). No backend changes. |
| TypeScript check | **PASS** | `npx tsc --noEmit` exit `0` (run after implementation and again after final edits). |
| Expo web export | **PASS** | `npx expo export --platform web --output-dir D:\Temp\opencode\dist-b91-final` exit `0` after all final edits; output directory deleted afterwards. |
| Pure partial-failure / cache merge logic | **PASS** | `test-batch91-activity.mjs`: partial merge keeps failed item unread, preserves dismissed records, ignores unknown/stale ids, does not mutate input, recalculates unread count, summary says `Marked 1 of 2` with remaining unread; retry sends only remaining unread; all-fail summary accurate. |
| Real API successful mark-all sync | **PASS** | `test-batch91-activity.mjs`: created 4 notifications for user A; `markNotificationsReadBatch` on 2 succeeded; GET confirmed both persisted read; unread count decreased from 4 to 2. |
| Real API partial mark-all failure | **PASS** | `test-batch91-activity.mjs`: batch mixed valid A notification and foreign user B notification (404). A's valid notification persisted read (`GET` confirmed), B's notification was not modified, unattempted A notification stayed unread, summary kind `partial` with succeeded/failed and remaining unread count. |
| Retry remaining unread (real API) | **PASS** | Retry set recomputed from merged cache contained only remaining unread A notification; PATCH succeeded; subsequent GET showed read; unread count 0. |
| Read/unread toggle + soft dismiss sync | **PASS** | PATCH read false/true persisted and updated cache unread count; DELETE returned soft-dismissed state persisted in GET; active list excluded dismissed record. |
| Two-user isolation regression | **PASS** | User B's GET notifications excluded A's notifications; B GET activity empty; B PATCH read A's notification returned 404; B DELETE A's notification returned 404; A's state unchanged. |
| Dashboard/Activity shared unread consistency | **PASS** | `test-batch91-dashboard-consistency.mjs` using real `QueryClient` and shared `activityQueryKeys.notifications(userId)`: Dashboard count and Activity count read identical cache entry; after partial batch both counts equal (1); after retry both `0`; dismiss reflected in both; reload from backend matched cache. |
| Account-switch cache clearing | **PASS** | Consistency test confirmed distinct user query keys; `queryClient.clear()` removed both user cache entries (no cross-user leakage). `_layout.tsx` wiring clears cache on anonymous transition and user id change. |
| Activity fresh-user empty state | **PASS** | Real API fresh users returned `[]` from `GET /activity`; UI displays honest empty state with no local seeded data. |
| Backend cross-module event producers | **FAIL (backend gap, out of scope)** | Confirmed no writer for activity log in any module; notifications only via `POST /notifications`. Not fixed in Batch 9.1 by scope; documented in audit. |
| Backend restart persistence | **NOT RE-RUN in 9.1** | No backend/schema changes in 9.1; Batch 9 recovery (`ebeb896`) previously verified restart persistence. |
| Browser UI E2E | **NOT TESTED** | No browser harness run; only static Expo web export and TS check. |
| Android device/emulator testing | **NOT TESTED / BLOCKED** | No ADB device/emulator available; no Android testing claimed. |

## 5. Test commands / scripts (temporary, not committed)

- API/unit logic: `node --import file:///D:/Temp/opencode/ts-loader.mjs D:\Temp\opencode\test-batch91-activity.mjs`
  - Result: `ACTIVITY_CONSISTENCY_REAL_API_PASS` (exit 0)
- Shared query cache consistency: `node --import file:///D:/Temp/opencode/ts-loader.mjs D:\Temp\opencode\test-batch91-dashboard-consistency.mjs`
  - Result: `DASHBOARD_ACTIVITY_CONSISTENCY_REAL_API_PASS` (exit 0)

## 6. Remaining recommendations (outside Batch 9.1 scope)

1. Backend instrumentation: add activity and/or notification emission to domain
   mutations if product requirements need cross-module history/alerts. This requires
   backend changes and tests.
2. Optionally add backend bulk mark-all-read and notification restore endpoints if
   desired; current mobile behavior is honest without them.
3. Run browser UI E2E and Android device/emulator verification when stable tooling
   and a device/emulator are available.
