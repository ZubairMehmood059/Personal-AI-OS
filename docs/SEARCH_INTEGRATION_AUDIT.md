# Search Integration Audit (Batch 5)

Date: 2026-03-13
Repo: `D:\p` (HEAD `a438acc` at audit start)
Backend: Spring Boot (`D:\p\backend`, verified commit `0da9a77`), PostgreSQL 16, API base `http://127.0.0.1:8080/api/v1`

## Scope

Audit target: existing Global Search UI (`src/components/home/HomeOverlays.tsx` + `src/lib/search.ts`) and backend search-related contracts. No backend/schema changes.

## Actual backend contract (source of truth)

Source inspected:
- `backend/src/main/java/com/personalaios/workspace/WorkspaceController.java` (only search endpoint found)
- No `search` backend package/controller/DTO/service exists under `backend/src/main/java/com/personalaios`.

### Backend search endpoint (only one)

| Method | Path | Request | Response | Notes |
|---|---|---|---|---|
| GET | `/workspace/search` | query param `q` (required by controller signature) | `List<DocumentResponse>` | Authenticated; user-scoped; title contains ignore-case; blank/null returns empty list |

No global/cross-module search endpoint exists.
No pagination, sorting, module filters, entity-type filters, ranking, or suggestions endpoint exists.

### Authorization/ownership

- Uses `@AuthenticationPrincipal CurrentUser` and service query scoped by `userId`.
- Results are limited to current user's workspace documents.

### Query behavior

- `q` blank/null => empty list.
- Non-blank => documents whose title contains `q` (case-insensitive).

## Frontend current behavior

- `src/lib/search.ts` builds search entries client-side from hydrated Zustand store data across modules (assistant/productivity/study/finance/career/workspace/automation).
- `src/components/home/HomeOverlays.tsx` filters those local entries by query/module filter; no network search call.
- This means Global Search currently reflects backend data only insofar as each module has been hydrated into the store by the existing sync engine.

## Supported / unsupported

Supported (actual):
- Workspace document title search endpoint on backend (`/workspace/search?q=`).
- Client-side global search over already-hydrated backend-authoritative store data (existing UI behavior).

Not supported by backend (no contract):
- Global/cross-module backend search endpoint.
- Search across tasks/finance/study/career/automation records via backend query API.
- Pagination/sorting/ranking/suggestions.
- Search by content/summary/takeaways/tags (workspace endpoint is title-only).
- Server-side empty-query semantics beyond workspace endpoint.

## Integration decision (contract-first)

- Do not invent a global backend search API.
- Keep Global Search UI local/client-side over hydrated store data.
- Add honest backend sync/loading hint in search overlay for backend mode so users understand results depend on synced data.
- Document limitation explicitly.
- Workspace search endpoint exists but is not wired to global overlay; wiring it would change behavior to workspace-only and conflict with existing cross-module UI. Not changed.
