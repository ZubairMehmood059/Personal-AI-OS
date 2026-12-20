# Workspace File Storage Integration Report (Batch 11)

Date: 2026-12-20
Repo: `D:\p`
Branch: `master`
Starting HEAD: `24b647e` (`feat(search): implement backend global search`)

## 1. Summary

Batch 11 replaces Workspace's metadata-only document flow with real private file storage:

- Real multipart upload endpoint (`POST /api/v1/workspace/documents/upload`).
- Private binary storage outside PostgreSQL through a provider-neutral `StorageProvider` port.
- PostgreSQL metadata/reference persistence (Flyway V4) including server-generated storage key, provider, and SHA-256 checksum.
- Authenticated backend-proxied download (`GET /api/v1/workspace/documents/{id}/download`) with ownership checks.
- Secure delete that removes metadata and stored bytes (storage delete failure rolls back metadata delete).
- Mobile Workspace upload/download/open flow wired to real backend APIs with real upload progress and server-confirmed insertion (no fake metadata-only success for real uploads).

## 2. Architecture / implementation

### Storage design
- `docs/FILE_STORAGE_ARCHITECTURE.md` records the chosen design before implementation.
- Provider-neutral port: `StorageProvider` (`put/open/delete/exists/providerName`).
- Server-generated opaque key format: `users/<user-uuid>/documents/<random-uuid>`.
- Key validation rejects traversal/unsafe segments (`..`, backslashes, absolute/empty segments).
- Download is backend-proxied (authenticated, private). No public file URLs, no signed public links, no storage credentials in mobile.

### Providers
- **LocalFileStorage (implemented, live-verified):** stores bytes under `STORAGE_LOCAL_ROOT` (default `./data/workspace-uploads`), never exposed as static web content. Writes use temp file + move; deletes are idempotent; missing object maps to not found.
- **S3ObjectStorage (implemented, NOT live-verified):** AWS SDK v2 S3-compatible adapter with optional endpoint override, path-style support, optional static credentials or default AWS credentials chain. Private objects only (no public ACL). Not exercised against a real bucket because no S3-compatible credentials/provider were available in this environment.

### Database (Flyway)
- New migration: `backend/src/main/resources/db/migration/V4__workspace_file_storage.sql`.
- Additive columns on `workspace_documents`: `storage_key`, `storage_provider`, `checksum_sha256`.
- Index: `idx_workspace_docs_storage_key` (partial, non-null).
- Existing rows remain valid metadata-only rows.

### Backend API / service
- `WorkspaceService.uploadDocument(...)`:
  - rejects empty/missing/oversized files (`EMPTY_FILE`, `FILE_TOO_LARGE`).
  - sanitizes filename (strips paths/control chars, bounds length).
  - detects MIME from bytes (PDF/RTF/ZIP OOXML/ODF/text-utf8 CSV/MD/TXT); rejects unsupported/mismatched bytes.
  - computes SHA-256 and exact byte size server-side.
  - stores bytes under generated key, then inserts metadata in a DB transaction.
  - on DB failure after storage write, compensates by deleting stored object.
  - duplicate display names become deterministic suffixes (`name (2).ext`).
- `WorkspaceService.openDocument(...)`:
  - enforces ownership (`findByIdAndUserId`), returns 404/409 as appropriate.
  - rejects provider mismatch / missing object / integrity mismatch.
  - streams stored bytes.
- `WorkspaceService.deleteDocument(...)`:
  - deletes metadata + flushes; if storage delete fails, transaction rolls back and API returns `503 STORAGE_UNAVAILABLE`.
- `WorkspaceController`:
  - multipart upload endpoint.
  - download endpoint returns `InputStreamResource` with `Content-Disposition` attachment, `Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff`, `Content-Security-Policy: default-src 'none'; sandbox`.
- Legacy JSON metadata create/update remains compatible; it cannot create stored files or overwrite stored-file fields/storage pointers.

### Mobile
- `src/api/client.ts`: added authenticated binary download and XHR multipart upload with real progress + refresh/retry.
- `src/api/workspace.ts`: added `uploadWorkspaceDocument` and `downloadWorkspaceDocument`.
- `src/repositories/workspace-repository.ts`: maps `stored` content state and checksum.
- `src/state/workspace-store.ts`: adds `stored`/`checksumSha256` and `insertWorkspaceDocumentFromServer` (raw `api.setState`, no sync-engine duplicate create).
- `src/components/workspace/WorkspaceSheets.tsx`: real upload flow (picker, validation, progress %, cancel, retry/error states, backend-confirmed insert). Preview supports Open/Download for stored files.
- `src/components/workspace/WorkspaceModuleScreen.tsx`: wires upload/download; stored-file banners/copy; web download via Blob; native open via `expo-file-system` + `expo-sharing`.
- `src/lib/workspace.ts`: stored-preview copy no longer claims metadata-only/no-file for stored docs.

### Dependencies / config
- Backend: added `software.amazon.awssdk:s3` (S3-compatible adapter only).
- Mobile: added `expo-file-system` and `expo-sharing` (SDK 58 compatible) for native file open/share.
- `.env.example`: documents storage env vars.
- `.gitignore`: ignores `backend/data/` local storage root.

## 3. Security controls (implemented)

- Auth required for all workspace endpoints (`/api/v1/workspace/**`).
- Ownership/IDOR: all document/folder reads/writes/downloads scoped by authenticated user id.
- No public file serving route.
- Filename sanitization and server-generated opaque storage keys.
- MIME detected from bytes; declared multipart MIME/filename extension not trusted.
- Size limit enforced (default 20 MB; multipart max request configured).
- Checksum SHA-256 stored for integrity evidence.
- Download is private/authenticated; no S3 credentials exposed to client.
- Storage errors mapped to sanitized 503 responses (no internal paths/credentials).
- CORS exposes `Content-Disposition` for browser download filename.

## 4. Verification evidence

### Automated tests (real PostgreSQL)
Environment: PostgreSQL 16.10 binaries (`D:\Temp\opencode\pg16fast\pgsql\bin`), local DB `personal_ai_os_test` on `127.0.0.1:5432`, env `D:\Temp\opencode\verification\pg.env.ps1`, Maven repo `D:\Temp\opencode\m2repo`, JDK `C:\Program Files\Android\Android Studio\jbr`.

Commands:
- `mvn "-Dmaven.repo.local=D:\Temp\opencode\m2repo" -DskipTests compile` (backend) ? PASS
- `mvn "-Dmaven.repo.local=D:\Temp\opencode\m2repo" "-Dtest=WorkspaceFileStorageIntegrationTest,WorkspaceStorageFailureIntegrationTest,LocalFileStorageTest" test` ? PASS (`Tests run: 5, Failures: 0, Errors: 0, Skipped: 0`)
- `mvn "-Dmaven.repo.local=D:\Temp\opencode\m2repo" test` (full backend suite) ? PASS (`Tests run: 22, Failures: 0, Errors: 0, Skipped: 0`)
- `mvn "-Dmaven.repo.local=D:\Temp\opencode\m2repo" -DskipTests package` ? PASS

New/covered storage tests:
- real binary multipart upload (PDF/text/markdown/CSV/OOXML ZIP) against real PostgreSQL + local storage
- byte-for-byte download equality and SHA-256 equality
- sanitized filename / traversal filename rejected-as-path-source
- duplicate filename suffix handling
- unsupported/mismatched/corrupt bytes rejected
- oversized rejected (413)
- missing/invalid multipart/category/folder validation
- metadata-only endpoint cannot forge stored state
- cross-user download/delete blocked (404, no existence leak)
- unauthenticated access blocked
- delete removes metadata and stored bytes
- storage failure (controlled failing `StorageProvider`) returns 503, creates no metadata/success, and delete failure rolls back metadata

### Mobile / TypeScript / web export
- `npx tsc --noEmit` ? PASS
- `npx expo export --platform web --output-dir dist-web-b11` ? PASS

### Live local-storage verification (packaged jar + real HTTP + real files)
Ran packaged backend jar on `127.0.0.1:18081` with `STORAGE_PROVIDER=local`, `STORAGE_LOCAL_ROOT=D:\Temp\opencode\b11-live-storage`, real PostgreSQL test DB.

Live script checks (26 PASS, 0 FAIL):
- register users (Alice/Bob)
- create folder
- real multipart PDF upload (`..\\evil\\report.PDF`) -> 201, stored, sanitized filename `report.pdf`, canonical MIME `application/pdf`, checksum match, size match, no storage key/provider leak in response
- workspace snapshot contains uploaded doc
- authenticated download -> 200, SHA-256 hash match, byte-for-byte equality, `Content-Disposition` attachment, `application/pdf`, `X-Content-Type-Options: nosniff`
- unauthenticated download blocked (403)
- cross-user download blocked (404)
- cross-user delete blocked (404)
- invalid binary bytes (`MZ` header named `.pdf`) rejected 400 `UNSUPPORTED_FILE_TYPE`
- oversized upload rejected 413 `FILE_TOO_LARGE`
- delete -> 204; download after delete -> 404; no orphan file left in user storage root
- uploaded second real PDF for restart persistence check

Restart persistence (5 PASS, 0 FAIL):
- stopped backend, restarted same jar/config/storage root
- snapshot still contains persisted document
- download after restart -> 200, SHA-256 hash matches original

## 5. Not tested / blocked / not claimed

- **Android emulator/device E2E upload/download/open:** NOT TESTED / BLOCKED (no Android emulator/device available in this environment).
- **Browser interactive UI E2E harness:** NOT TESTED (no configured browser E2E harness in this environment; web export/build passed).
- **Production S3-compatible cloud storage live verification:** NOT TESTED / NOT VERIFIED. The S3 adapter is implemented and config-wired, but no bucket/credentials/endpoint were available. Do not claim cloud object storage works until exercised against the target provider.
- **Real-device native picker URI edge cases:** NOT TESTED on physical Android/iOS device; code uses cache-copy + authenticated multipart upload and Expo SDK 58 file APIs.

## 6. Files changed / added (Batch 11)

Backend:
- `backend/pom.xml`
- `backend/src/main/java/com/personalaios/config/AppProperties.java`
- `backend/src/main/java/com/personalaios/config/SecurityConfig.java`
- `backend/src/main/java/com/personalaios/common/GlobalExceptionHandler.java`
- `backend/src/main/java/com/personalaios/workspace/WorkspaceController.java`
- `backend/src/main/java/com/personalaios/workspace/WorkspaceDtos.java`
- `backend/src/main/java/com/personalaios/workspace/WorkspaceEntities.java`
- `backend/src/main/java/com/personalaios/workspace/WorkspaceRepositories.java`
- `backend/src/main/java/com/personalaios/workspace/WorkspaceService.java`
- `backend/src/main/java/com/personalaios/workspace/WorkspaceFileSupport.java` (new)
- `backend/src/main/java/com/personalaios/storage/*` (new)
- `backend/src/main/resources/application.yml`
- `backend/src/main/resources/db/migration/V4__workspace_file_storage.sql` (new)
- `backend/src/test/java/com/personalaios/WorkspaceFileStorageIntegrationTest.java` (new)
- `backend/src/test/java/com/personalaios/WorkspaceStorageFailureIntegrationTest.java` (new)
- `backend/src/test/java/com/personalaios/storage/LocalFileStorageTest.java` (new)
- `backend/src/test/resources/application-test.yml`

Mobile:
- `package.json`, `package-lock.json`
- `src/api/client.ts`
- `src/api/contracts.ts`
- `src/api/workspace.ts`
- `src/repositories/workspace-repository.ts`
- `src/state/workspace-store.ts`
- `src/lib/workspace.ts`
- `src/components/workspace/WorkspaceModuleScreen.tsx`
- `src/components/workspace/WorkspaceSheets.tsx`
- `src/data/mock-data.ts`

Docs/config:
- `.env.example`
- `.gitignore`
- `docs/FILE_STORAGE_ARCHITECTURE.md` (new)
- `docs/FILE_STORAGE_INTEGRATION_AUDIT.md` (new)
- `docs/FILE_STORAGE_INTEGRATION_REPORT.md` (new)

## 7. Cleanup

- Stopped live backend process used for verification.
- Restored temporary PostgreSQL `pg_hba.conf` change from backup and reloaded/stopped PostgreSQL.
- Removed temporary live storage test root under `D:\Temp\opencode`.
- No secrets, `.env`, build outputs, or temp verification logs committed.
