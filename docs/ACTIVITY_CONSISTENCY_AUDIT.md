# Activity Consistency & Partial Failure Audit (Batch 9.1)

Date: 2026-12-20
Repo: `D:\p`
Branch: `master`
HEAD at start: `ebeb896` (Batch 9 verification recovery)
Backend: Spring Boot / PostgreSQL (no backend or schema changes in this batch)

Scope: corrective batch only. Fix partial mark-all-read failures, make Dashboard and
Activity use the same backend data source, audit missing backend activity/notification
producers, and verify with tests. No new event-generation infrastructure is added.

## 1. Backend contract re-verified

Source inspected:
- `backend/src/main/java/com/personalaios/activity/ActivityController.java`
- `backend/src/main/java/com/personalaios/activity/ActivityDtos.java`
- `backend/src/main/java/com/personalaios/activity/ActivityService.java`
- `backend/src/main/java/com/personalaios/activity/ActivityEntities.java`
- `backend/src/main/java/com/personalaios/activity/ActivityRepositories.java`

| Method | Path | Behavior |
|---|---|---|
| GET | `/api/v1/activity` | Returns `ActivityResponse[]` for the current user, ordered `createdAt DESC`. Fields: `id, moduleCode, moduleLabel, title, detail, createdAt`. |
| GET | `/api/v1/notifications` | Returns `NotificationResponse[]` for the current user, ordered `createdAt DESC`. Fields: `id, code, title, body, moduleCode, route, timeLabel, read, dismissed`. |
| POST | `/api/v1/notifications` | Creates a notification row for the current user (`201`). This is the only write path for notifications. |
| PATCH | `/api/v1/notifications/{id}/read` | Body `{ "read": boolean }`; updates read state for an owned notification. Returns updated `NotificationResponse`. Foreign/missing id returns `404`. |
| DELETE | `/api/v1/notifications/{id}` | Soft-dismisses an owned notification: sets `dismissed=true` and returns `204`. Foreign/missing id returns `404`. Record still appears in `GET /notifications` with `dismissed=true`. |

Unsupported by the backend contract (not simulated):
- No bulk mark-all-read endpoint. Composition is client-side via per-item `PATCH`.
- No restore/undismiss endpoint. `DELETE` only sets `dismissed=true`.
- No delete/clear activity endpoint.
- No pagination, load-more, or server-side filtering/sorting parameters.
- No push notification registration/delivery infrastructure.
- Activity DTO has no `route`, `code`, `undo`, or relative-time fields; the mobile
  repository maps `moduleCode` to a module route for navigation only.

## 2. Cross-module backend event producer audit

Method: searched every file under `backend/src/main/java/com/personalaios` for
`ActivityService`, `createNotification(`, `ActivityLogEntity`, `ActivityLogRepository`,
`NotificationEntity`, and `NotificationRepository`; then inspected each module package.

| Module | Backend files | Emits `activity_log`? | Emits `notifications`? | Finding |
|---|---|---|---|---|
| Finance (`M2`) | `FinanceService`, `FinanceController`, `FinanceRepositories` | No | No | Account/transaction/budget/goal mutations do not touch activity or notification repositories. |
| Productivity (`M3`) | `ProductivityService`, `ProductivityController`, `ProductivityRepositories` | No | No | Task/routine/list operations do not touch activity or notification repositories. |
| Study (`M4`) | `StudyService`, `StudyController`, `StudyRepositories` | No | No | Course/assignment/exam/session operations do not touch activity or notification repositories. |
| Career (`M5`) | `CareerService`, `CareerController`, `CareerRepositories` | No | No | Goal/application/skill/project/roadmap operations do not touch activity or notification repositories. |
| Workspace (`M6`) | `WorkspaceService`, `WorkspaceController`, `WorkspaceRepositories` | No | No | Folder/document operations do not touch activity or notification repositories. |
| Assistant (`M1`) | `AssistantService`, `AssistantController`, `AssistantRepositories` | No | No | Thread/message operations do not touch activity or notification repositories. |
| Automation (`M7`) | `AutomationService`, `AutomationController`, `AutomationRepositories` | No | No | Workflow CRUD and record-only `/run` do not touch activity or notification repositories. |
| Dashboard | `DashboardController` | No | No | `/dashboard/summary` aggregates finance/productivity/study/workspace/automation snapshots only; no activity or notification data. |
| Activity | `ActivityService`, `ActivityController` | Read-only | Yes, via `POST /notifications` only | `ActivityService.list` only reads `activity_log`; there is no method or caller that creates an `ActivityLogEntity`. `createNotification` is only reachable through `POST /notifications`. |

Conclusion:
- `activity_log` currently has no writer in the backend. A fresh account (and any
  existing account) therefore has an empty backend activity history unless rows are
  inserted outside the application.
- Notifications exist only when created explicitly through `POST /notifications`
  (or directly in the database). Domain modules emit none.
- This is a backend instrumentation gap. Per Batch 9.1 scope, no backend event
  emission was added. The mobile app displays only real backend records and honest
  empty states instead of manufacturing local activity/notification events.

## 3. Mobile data-source audit before Batch 9.1

| Area | Before Batch 9.1 | Problem |
|---|---|---|
| `app/(tabs)/activity.tsx` | Local component state + direct API calls (`fetchActivity`, `fetchNotifications`, `setNotificationRead`, `dismissNotificationApi`). `onMarkAllRead` used `Promise.all` and updated local state only after every request resolved. | On partial failure, successful server updates were not reflected locally (stale list/count) until manual refresh. Error feedback did not distinguish partial success or offer retry of remaining unread items. |
| `app/(tabs)/index.tsx` Dashboard | Bell unread count used local `workspace-store` `readNotificationIds`/`dismissedNotificationIds` against seeded local `NOTIFICATIONS`; Recent Activity used local `activityLog`. Only `/dashboard/summary` used React Query. | Dashboard and Activity could disagree: local seeded notifications/activity were shown while Activity showed backend data. Local mutations also appended local `activityLog` entries even in backend mode. |
| `src/components/home/HomeOverlays.tsx` (`HomeNotificationsOverlay`) | Read local seeded notifications from `workspace-store`, marked read/dismissed locally, offered local "Undo" restore, and displayed a "LOCAL PREVIEW" badge. | Not backend-authoritative; dismiss/mark-read changes were not persisted to backend, and undo was not backed by any backend restore endpoint. |
| React Query cache | `QueryClient` in `src/lib/query-client.ts` was not cleared on logout/account switch. Only `stopBackendWorkspace()` reset sync/workspace state. | Cached queries could survive session changes; new user-scoped keys were needed and cache clearing required for isolation. |
| `src/state/workspace-store.ts` | `appendActivity` always appended local entries; `readNotificationIds`, `dismissedNotificationIds`, `activityLog` persisted local state. | In backend mode this manufactured frontend activity events that the backend never recorded. |

## 4. Consistency design decisions

1. Single backend-backed data layer for Activity and Dashboard:
   - `src/repositories/activity-repository.ts` maps backend DTOs to view records,
     derives active/unread helpers, executes per-notification operations, and
     contains pure merge/summary logic for mark-all batches.
   - `src/hooks/use-activity-data.ts` exposes React Query hooks with user-scoped
     keys:
     - `['activity', 'history', userId]`
     - `['notifications', userId]`
   - Dashboard (`index.tsx`) and Activity (`activity.tsx`) and the Home
     notifications overlay all consume the same hooks/query keys, so unread counts
     and notification/activity lists share one cache entry per user and avoid
     duplicate requests. No second API client or parallel sync layer was added.
2. Mark-all-read semantics:
   - Uses `Promise.allSettled` per unread notification id (no backend bulk API).
   - Successful server-confirmed responses are merged into the cached list
     individually; failed items keep their prior state (normally unread).
   - Any intermediate partial failure is reported with accurate succeeded/failed
     counts and remaining unread count. Retry recomputes only currently unread ids
     from the shared cache, so already-succeeded items are not re-sent.
   - Cached merges ignore unknown/stale ids and only update `read`/`dismissed` from
     the server-confirmed response. Input arrays are not mutated.
   - Per-screen in-flight guards disable actions during a mutation to prevent
     duplicate concurrent updates; mounted refs prevent updates after unmount.
   - The query cache update refuses to repopulate an entry if the cache was cleared
     while a batch was in flight (logout/account switch).
3. Dashboard/Home overlay behavior with the real contract:
   - Bell badge/unread count and overlay list derive from backend notifications.
   - Opening an unread notification marks it read via `PATCH .../read` and navigates
     to its backend `route` (fallback `/activity` if empty).
   - Dismiss uses `DELETE /notifications/{id}` (soft dismiss, no undo offered
     because no restore endpoint exists).
   - Overlay labels backend sync status instead of "LOCAL PREVIEW". No local undo
     or restore is claimed.
   - Recent Activity on Dashboard shows the newest 3 backend activity records with
     loading, error + retry, and honest empty state. When the backend has no
     activity rows, it states that no backend activity has been recorded yet.
   - Activity rows navigate by client-side mapping of `moduleCode` to known module
     routes; no fake route/title/detail fields are invented.
4. Isolation and cleanup:
   - Query keys include the authenticated user id.
   - `app/_layout.tsx` clears the React Query cache on transition to anonymous and
     when the authenticated user id changes, in addition to existing workspace
     stop/reset behavior.
5. Backend mode local event guard:
   - `appendActivity` in `workspace-store.ts` is a no-op when backend sync is
     enabled, so local store mutations cannot manufacture activity events in
     backend mode. Local activity/notification seeding remains only as legacy
     developer/mock-mode data and is not read by Dashboard/Activity/overlay.
6. Explicit non-goals:
   - No backend API/controller/schema changes, no notification/activity writer
     infrastructure, no push notifications, no fake AI/activity/notifications, no
     new dependencies, no Android/browser E2E claim.

## 5. Supported vs unsupported after Batch 9.1

Supported and implemented:
- Backend-backed activity list and notifications list via shared React Query hooks.
- Per-notification read/unread toggle and soft dismiss persisted to backend.
- Client-composed mark-all-read with partial-failure handling, accurate feedback,
  and retry of only remaining unread notifications.
- Shared unread count and notification state between Dashboard bell, Home
  notifications overlay, and Activity screen.
- Loading, error/retry, empty, and pull-to-refresh states.
- User-scoped cache keys and cache clear on logout/account switch.

Unsupported (documented, not simulated):
- Automatic activity/notification generation from domain modules (backend gap).
- Notification restore/undismiss, hard delete, bulk backend mark-all-read endpoint.
- Pagination/filtering for activity or notifications.
- Push notification delivery.
- Local mock mode is developer-only preview; backend activity/notifications appear
  only when session mode is backend and authenticated.
