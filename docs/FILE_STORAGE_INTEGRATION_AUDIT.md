# Workspace File Storage Integration Audit (Batch 11)

Date: 2026-12-20
Repo: `D:\p`
Base HEAD (before Batch 11 implementation): `24b647e` (`feat(search): implement backend global search`)
Scope: read-only audit of Workspace + storage-relevant mobile/backend surfaces

## 1. Files inspected

### Backend
- `backend/src/main/java/com/personalaios/workspace/WorkspaceController.java`
- `backend/src/main/java/com/personalaios/workspace/WorkspaceService.java`
- `backend/src/main/java/com/personalaios/workspace/WorkspaceDtos.java`
- `backend/src/main/java/com/personalaios/workspace/WorkspaceEntities.java`
- `backend/src/main/java/com/personalaios/workspace/WorkspaceRepositories.java`
- `backend/src/main/java/com/personalaios/config/SecurityConfig.java`
- `backend/src/main/java/com/personalaios/config/AppProperties.java`
- `backend/src/main/java/com/personalaios/common/GlobalExceptionHandler.java`
- `backend/src/main/resources/application.yml`
- `backend/src/main/resources/db/migration/V1__init.sql`
- `backend/src/main/resources/db/migration/V3__domain_modules.sql`
- `backend/pom.xml`
- `backend/src/test/java/com/personalaios/BackendApiIntegrationTest.java`

### Mobile
- `src/api/client.ts`
- `src/api/contracts.ts`
- `src/api/workspace.ts`
- `src/repositories/workspace-repository.ts`
- `src/repositories/sync-engine.ts`
- `src/repositories/index.ts`
- `src/state/workspace-store.ts`
- `src/lib/workspace.ts`
- `src/components/workspace/WorkspaceModuleScreen.tsx`
- `src/components/workspace/WorkspaceSheets.tsx`
- `src/data/mock-data.ts`
- `package.json`
- `app.config.ts`
- `.env.example`

### Docs / prior context
- `docs/GLOBAL_SEARCH_INTEGRATION_AUDIT.md`
- `docs/GLOBAL_SEARCH_INTEGRATION_REPORT.md`

## 2. Backend workspace audit

| Surface | Existing behavior | Gap for real storage |
|---|---|---|
| `WorkspaceController` | Authenticated JSON endpoints only: `GET /workspace`, `GET /workspace/search?q=`, folder CRUD, document JSON create/update/delete. | No multipart upload, no download/stream endpoint, no file delete of bytes. |
| `WorkspaceService` | User-scoped ownership via `findByIdAndUserId`. Folder delete nulls `document.folder`. Document create/update accepts client metadata fields (`fileName`, `mimeType`, `sizeBytes`, `sizeLabel`, `contentState`, summary/takeaways). | No storage provider, no server-side file inspection, no checksum, no byte storage, no download authorization payload. |
| `WorkspaceDocumentEntity` | Stores metadata only: title/category/folder/fileName/mimeType/sizeBytes/sizeLabel/updatedAtLabel/favorite/contentState/summary/takeawaysJson. | Missing storage key/provider/checksum columns. |
| `WorkspaceRepositories` | User-scoped folder/document lookup and title search (`findAllByUserIdAndTitleContainingIgnoreCase`). | No filename uniqueness helper for duplicate handling; no storage-key lookup needed because id+user lookup is sufficient. |
| `WorkspaceDtos` | `DocumentRequest` accepts client-supplied metadata. `DocumentResponse` returns metadata fields. | Needs additive checksum field; upload cannot trust request metadata. |
| `GlobalExceptionHandler` | Maps `ApiException`, validation, malformed JSON, type mismatch, access denied. | Missing multipart size/invalid multipart handlers. |
| `SecurityConfig` | All `/api/v1/workspace/**` requires authenticated JWT; stateless; CORS allows GET/POST/PUT/PATCH/DELETE. | Download filename header should be exposed for browser clients. No public file route exists (good). |
| `AppProperties` / `application.yml` | Flat validated config for DB/JWT/CORS/AI/mail. No storage config. | Need storage provider/root/limits/S3 settings. |
| `pom.xml` | Spring Boot webmvc/JPA/security/validation/flyway/postgres/test; no object storage SDK. | Need S3-compatible SDK only for S3 adapter. |
| Flyway V3 | `workspace_documents` has metadata columns only. | New additive migration required for storage reference fields. |

## 3. Mobile workspace audit

| Surface | Existing behavior | Gap for real storage |
|---|---|---|
| `src/api/client.ts` | JSON-only request helper with Bearer auth, refresh-on-401/403, timeout, cancellation, normalized `ApiError`s. | No multipart upload with real progress; no binary download response. |
| `src/api/workspace.ts` | Metadata CRUD only. | No upload/download endpoints. |
| `src/api/contracts.ts` | `DocumentDto`/request are metadata-oriented. | Missing additive `checksumSha256`; request remains metadata-only. |
| `src/repositories/workspace-repository.ts` | Maps server docs to local WorkspaceDocument; create/update sends JSON body. | Must map `stored` content state + checksum; must not let sync engine create uploaded files. |
| `src/state/workspace-store.ts` | `addWorkspaceDocument` creates local metadata row and triggers sync; content states are `seed-preview | metadata-only`. | Need `stored` state/checksum and non-sync insert for server-confirmed uploads. |
| `src/components/workspace/WorkspaceSheets.tsx` | Picker uses `copyToCacheDirectory:false`; saves metadata only; copy says file not uploaded/stored/analyzed. | Needs real upload flow, progress, backend-confirmed success/failure, download/open action. |
| `src/components/workspace/WorkspaceModuleScreen.tsx` | Metadata-only success banner/copy. | Needs upload/download wiring and stored-file messaging. |
| `src/lib/workspace.ts` | Validates picked files, formats size, duplicate detection, metadata-only preview copy. | Needs stored-preview copy; duplicate check must not block server-authoritative stored uploads incorrectly. |
| `package.json` / Expo config | Expo SDK 58; `expo-document-picker` present; no direct `expo-file-system` / `expo-sharing` deps. | Need SDK-58-compatible file-system + sharing deps for native open/download. |

## 4. Security / consistency findings

- **Positive:** every existing workspace route is behind `@AuthenticationPrincipal CurrentUser` and repository lookups are scoped by `user_id`.
- **Positive:** no existing public/static upload route.
- **Risk:** current JSON create/update trusts client filename/MIME/size/contentState; real upload must derive these server-side.
- **Risk:** metadata-only client flow can currently represent "document added" without bytes; real upload must not present success before server persistence.
- **Risk:** deleting metadata without deleting object (or vice versa) can orphan records; delete must be transactional/compensated.
- **Risk:** path traversal is currently irrelevant because no bytes are stored; future storage keys must be server-generated and validated.
- **Risk:** download must not expose raw storage paths or bucket credentials; browser needs `Content-Disposition` exposure.

## 5. Schema / migration decision

Schema change is required. V3 `workspace_documents` cannot represent a stored binary reference or integrity hash. The migration must be additive:

- `storage_key` (nullable, server-generated opaque key)
- `storage_provider` (nullable)
- `checksum_sha256` (nullable)
- index on `storage_key`

No destructive table rewrite. Existing rows remain metadata-only.

## 6. Recommended implementation boundary

- Keep existing JSON metadata endpoints for backward compatibility.
- Add `POST /api/v1/workspace/documents/upload` (multipart) and `GET /api/v1/workspace/documents/{id}/download`.
- Make upload authoritative for filename/MIME/size/checksum/content state.
- Prevent metadata update from mutating stored-file fields/storage pointers.
- Store bytes outside PostgreSQL via provider-neutral interface.
- Use local filesystem provider for dev/verification; implement S3-compatible private-object provider behind config but do not claim live cloud verification without credentials.
- Mobile: real picker -> multipart upload with progress -> server response -> store insert without sync-create. Download through authenticated API and open via platform share/save flow.
