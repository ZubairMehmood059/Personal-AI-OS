# Activity / Notifications Integration Audit (Batch 9)

Date: 2026-12-20
Repo: `D:\p`
HEAD at start: `282abb9`
Backend: Spring Boot / PostgreSQL (no backend/schema changes)

## Actual backend contract (inspected)

Source:
- `backend/src/main/java/com/personalaios/activity/ActivityController.java`
- `backend/src/main/java/com/personalaios/activity/ActivityDtos.java`
- `backend/src/main/java/com/personalaios/activity/ActivityService.java`
- `backend/src/main/java/com/personalaios/activity/ActivityEntities.java`

### Endpoints (auth required, user-scoped)
| Method | Path | Body | Response |
|---|---|---|---|
| GET | /api/v1/activity | - | `ActivityResponse[]` |
| GET | /api/v1/notifications | - | `NotificationResponse[]` |
| POST | /api/v1/notifications | `CreateNotificationRequest` | `NotificationResponse` (201) |
| PATCH | /api/v1/notifications/{id}/read | `MarkReadRequest {read:boolean}` | `NotificationResponse` |
| DELETE | /api/v1/notifications/{id} | - | 204 |

### DTOs
- ActivityResponse: `id, moduleCode, moduleLabel, title, detail, createdAt(Instant)`
- NotificationResponse: `id, code, title, body, moduleCode, route, timeLabel, read, dismissed`
- CreateNotificationRequest: `code, title, body?, moduleCode, route?, timeLabel?`
- MarkReadRequest: `read:boolean`

### Supported / not supported
Supported:
- List activity history (full list, user-scoped).
- List notifications (user-scoped).
- Mark notification read/unread.
- Dismiss notification.
- Create notification (API exists).

Not supported (no backend contract found):
- Pagination/load-more for activity or notifications.
- Mark-all-read endpoint (can be composed client-side via per-item PATCH).
- Push notification infrastructure/token registration/delivery.
- Server-side filtering/sorting params.

## Mobile before Batch 9
- `src/api/activity.ts` existed but was unused.
- `app/(tabs)/activity.tsx` used local Zustand store (`activityLog`, local read/dismissed IDs) only; no backend calls.
- No real notification push.

## Cross-module event generation
- Backend has activity/notification storage APIs. Automatic event generation from finance/productivity/study/career/workspace/assistant/automation operations was not confirmed as comprehensive in this batch; UI now displays real backend records only (no frontend-manufactured events).
- Modules not confirmed to emit backend activity/notifications: requires backend instrumentation review per operation (not expanded in this batch).
