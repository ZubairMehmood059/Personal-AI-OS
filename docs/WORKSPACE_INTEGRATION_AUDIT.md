# Workspace Integration Audit (Batch 5)

Date: 2026-03-13
Repo: `D:\p` (HEAD `a438acc` at audit start)
Backend: Spring Boot (`D:\p\backend`, verified commit `0da9a77`), PostgreSQL 16, API base `http://127.0.0.1:8080/api/v1`

## Scope

Audit target: existing Digital Workspace mobile module (`src/components/workspace/WorkspaceModuleScreen.tsx`) and workspace store/API/repository against real backend workspace contract. No backend/schema changes.

## Actual backend contract (source of truth)

Source inspected:
- `backend/src/main/java/com/personalaios/workspace/WorkspaceController.java`
- `backend/src/main/java/com/personalaios/workspace/WorkspaceDtos.java`
- `backend/src/main/java/com/personalaios/workspace/WorkspaceService.java`
- `backend/src/main/java/com/personalaios/workspace/WorkspaceEntities.java`

### Endpoints (authenticated; ownership via user-scoped repository lookups)

| Method | Path | Request | Response | Notes |
|---|---|---|---|---|
| GET | `/workspace` | - | `WorkspaceSnapshot` | folders + documents for current user |
| GET | `/workspace/search?q=` | query param `q` | `DocumentResponse[]` | title contains ignore-case; blank/null q => empty list |
| POST | `/workspace/folders` | `FolderRequest` | `FolderResponse` (201) | create folder |
| PUT | `/workspace/folders/{id}` | `FolderRequest` | `FolderResponse` | update folder |
| DELETE | `/workspace/folders/{id}` | - | 204 | deletes folder; unlinks folder docs (`folder=null`) |
| POST | `/workspace/documents` | `DocumentRequest` | `DocumentResponse` (201) | create document metadata |
| PUT | `/workspace/documents/{id}` | `DocumentRequest` | `DocumentResponse` | update document metadata |
| DELETE | `/workspace/documents/{id}` | - | 204 | delete document |

No file upload/download/storage endpoints exist.

### DTOs/fields

- `FolderRequest { name:@NotBlank }`
- `FolderResponse { id, name }`
- `DocumentRequest { title:@NotBlank, category:@NotBlank, folderId?, fileName?, mimeType?, sizeBytes?, sizeLabel?, updatedAt?, favorite?, contentState?, summary?, takeawaysJson? }`
- `DocumentResponse { id, title, category, folderId, fileName, mimeType, sizeBytes, sizeLabel, updatedAt, favorite, contentState, summary, takeawaysJson }`
- `WorkspaceSnapshot { folders[], documents[] }`

### Persistence/behavior notes

- Folders ordered by `createdAt ASC`.
- Documents ordered by `updatedAt DESC` in snapshot.
- Search is `findAllByUserIdAndTitleContainingIgnoreCase`; no pagination/sort params; blank query returns empty list.
- Document `folderId` is resolved to owned folder; invalid folder id format would error (client must send valid UUID or null).
- Delete folder unlinks documents first (keeps documents, clears folder).
- `favorite` defaults false; `contentState` defaults `metadata-only`; `takeawaysJson` defaults `[]`; `summary/sizeLabel/updatedAtLabel` default empty string.
- Ownership enforced by `findByIdAndUserId`; missing/not-owned => 404 `NOT_FOUND`.
- No binary file storage, no upload URL, no download URL, no content extraction endpoint.

## Supported / unsupported

Supported by backend:
- Folder CRUD.
- Document metadata CRUD (title/category/folder/fileName/mimeType/sizeBytes/sizeLabel/updatedAt/favorite/contentState/summary/takeawaysJson).
- Workspace snapshot hydration.
- Workspace document title search (`q`).

Not supported by backend (no endpoint/field/contract):
- Real file upload/download/storage.
- Binary content extraction/OCR/AI analysis on server.
- Folder nesting/parent folder.
- Document versioning/sharing/permissions.
- Pagination/sorting/filter params for snapshot/search beyond current contract.
- Full-text search across summary/takeaways/content (title only).

## Mobile mapping notes

- `src/api/workspace.ts` matches folder/document CRUD + snapshot. It does not expose `/workspace/search?q=` (UI uses local store filtering; not required by current screen).
- `src/repositories/workspace-repository.ts` maps DTOs, preserves local `lastAccessedAt` (local-only), fingerprints without `lastAccessedAt` to avoid server writes on access tracking.
- `workspaceSyncModule` is registered in `workspace-store` sync modules (backend hydration/sync active).
- Workspace screen already contains honest metadata-only upload copy.

## Gaps to close (Batch 5)

1. Add backend sync/loading/error/retry banner to Workspace screen.
2. Add mutation feedback/guard where appropriate (reuse existing banner pattern; avoid redesign).
3. Keep upload as metadata-only (no fake server upload claim).
4. Verify real PostgreSQL CRUD/read-after-write/isolation/restart and CDP smoke.
