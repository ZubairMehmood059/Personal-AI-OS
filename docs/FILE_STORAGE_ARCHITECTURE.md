# Workspace File Storage Architecture (Batch 11)

Date: 2026-12-20
Repo: `D:\p`
Status: Proposed before implementation; implementation and verification results are
recorded in `docs/FILE_STORAGE_INTEGRATION_REPORT.md`.

## 1. Goal and scope

Replace the metadata-only Workspace document flow with real binary file storage
while preserving the existing Workspace UI, folder/document API surface, search,
and mobile sync architecture.

In scope:

- Authenticated multipart upload of real file bytes.
- Private storage outside PostgreSQL; PostgreSQL stores only metadata, a
  server-generated opaque storage key, provider name, size and SHA-256 checksum.
- Authenticated backend-proxied download, secure open/download on mobile and web,
  and deletion of both metadata and stored bytes.
- Provider-neutral storage abstraction with:
  - a local filesystem adapter for development and locally verified testing;
  - an S3-compatible private-object adapter for production deployments.
- Strict ownership, size/type validation, filename sanitization, path-traversal
  prevention, duplicate handling, and DB/storage failure compensation.

Out of scope: document content extraction/AI summarization, in-browser preview
rendering, file version replacement, sharing links, and antivirus scanning.
Legacy metadata-only Workspace APIs and seeded preview documents remain
readable for backwards compatibility.

## 2. Audit summary that drives the design

| Layer | Current state before Batch 11 | Consequence for design |
|---|---|---|
| `WorkspaceController` / `WorkspaceService` | Authenticated CRUD for folders and document JSON metadata; no binary endpoint. User id always comes from `CurrentUser`. | Add upload/download endpoints in the same controller; keep existing JSON endpoints and `GET /workspace/search` intact. |
| `workspace_documents` (V3) | Metadata columns only (`file_name`, `mime_type`, `size_bytes`, `content_state`, etc.). | Add a new Flyway migration for storage reference/checksum/provider; do not alter existing tables destructively. |
| Document metadata POST/PUT | Accepts client-supplied filename/MIME/size/content state. | Legacy endpoint remains metadata-only; it may never set `content_state = stored` or storage fields. Upload derives all file facts server-side. |
| `SecurityConfig` | All `/api/v1/workspace/**` requires authentication; CORS allows standard methods. | Both file endpoints inherit Bearer auth. Expose `Content-Disposition` to browser clients. No static file route is added. |
| Mobile API client | JSON-only fetch with Bearer/refresh, timeout, cancellation. | Add multipart upload (XHR for real progress) and binary download helpers that reuse auth/refresh/error normalization. |
| Sync engine / Workspace store | Store mutations are diffed and sent as sequential JSON create/update/delete calls. | A real upload cannot be represented by the JSON metadata `create`. Upload directly via API; insert the server-confirmed document via a non-notifying store setter; updates and deletes continue through the sync engine. |
| Document picker | `expo-document-picker` already installed; picker URI is only checked for metadata flow. | Enable cache copy for native upload; use the web `File` object on web. No storage credentials or provider SDKs in mobile. |
| Native open/download | No `expo-file-system`/`expo-sharing` direct dependencies. | Add SDK-58-compatible `expo-file-system` and `expo-sharing`; write downloaded bytes to app cache and open via the platform share/open sheet. Web uses an authenticated fetch + Blob download. |

## 3. Storage architecture decision

### 3.1 Provider-neutral port

`com.personalaios.storage.StorageProvider` is the only storage API the Workspace
service sees:

- `providerName()`
- `put(key, sourcePath, contentType, sizeBytes)`
- `open(key)` -> stream + size metadata
- `delete(key)`
- `exists(key)`

Storage keys are generated **server-side only** and contain no user filename,
extension, or user-controlled path segment:

```
users/<user-uuid>/documents/<random-uuid>
```

The provider implementation resolves keys inside its own namespace and rejects
absolute paths, backslashes, `.`/`..` segments, empty segments, and characters
outside `[A-Za-z0-9_-]`. The generated UUID provides an unpredictable key.

### 3.2 Development/local adapter (implemented, locally verified)

`LocalFileStorage` stores objects under configurable `STORAGE_LOCAL_ROOT`
(default `./data/workspace-uploads`). The directory is never mapped to a public
static resource or HTTP route.

- Upload writes to a temporary file in the destination directory, then moves it
  into place (atomic where the filesystem supports it); temporary files are
  removed on failure.
- Download opens the resolved file after the containment check.
- Delete is idempotent for missing files.
- Storage failures raise a sanitized `StorageException` (no filesystem paths or
  credentials in API responses).

### 3.3 Production S3-compatible adapter (implemented, not live-verified in this environment)

`S3ObjectStorage` uses AWS SDK for Java v2 with an endpoint override and
path-style access support, so it works with AWS S3 and S3-compatible providers
(MinIO, Cloudflare R2, Wasabi, etc.):

- Private objects only: uploads do not set a public ACL.
- Bucket default encryption / provider-side encryption should be enabled in
  deployment configuration; bucket public access must be blocked.
- Credentials are server-side only: optional static access key/secret from
  environment/secret manager, or the AWS default credentials chain (IAM role /
  workload identity) when keys are omitted.
- Objects are streamed through the backend; the mobile bundle never receives
  bucket names, endpoints, or credentials.

The adapter compiles and is wired behind `STORAGE_PROVIDER=s3`, but no cloud
bucket or S3-compatible service credentials are configured or available in this
environment. Local filesystem storage is the only provider actually exercised
by live upload/download tests; production S3 behavior must be validated against
the chosen provider before deployment.

### 3.4 Download delivery: backend-proxied vs signed URLs

Decision: **authenticated backend-proxied download** (`GET
/api/v1/workspace/documents/{id}/download`) for both providers.

| Option | Pros | Cons / risk | Decision |
|---|---|---|---|
| Public object URL | Simple CDN delivery | Exposes private files; impossible to enforce per-user ownership | Rejected |
| Provider signed URL returned to client | Offloads bandwidth; short-lived capability | URL is a bearer secret; leakage via logs/clipboard; mobile needs provider-specific handling; object key exposed; harder revocation | Deferred, not used |
| Backend-proxied stream with existing Bearer auth | Single ownership/authorization path, provider-neutral, no public bucket access, no provider details in mobile | Backend carries file bandwidth; must stream rather than buffer whole files | **Selected** |

Download response is `Content-Disposition: attachment` with a sanitized UTF-8
filename, stored canonical MIME type, `X-Content-Type-Options: nosniff`,
`Cache-Control: private, no-store`, and `Content-Length`. Legacy metadata-only
documents return an explicit error instead of an empty file.

If bandwidth later requires signed URLs, they must be added as short-lived,
single-object, user-authorized redirects with no-store responses; that change
is not part of this batch.

## 4. Database schema and migration

A schema change is justified: metadata rows need durable references to external
binary objects and integrity metadata. New Flyway migration
`V4__workspace_file_storage.sql` adds nullable columns to `workspace_documents`:

- `storage_key VARCHAR(255)` — server-generated opaque object key (never a path
  supplied by a client).
- `storage_provider VARCHAR(32)` — provider that owns the object (`local`,
  `s3`).
- `checksum_sha256 VARCHAR(64)` — lowercase SHA-256 of uploaded bytes.
- Index on `storage_key` for diagnostics/cleanup lookups.

`content_state` becomes `stored` for uploaded files. Existing rows keep their
metadata-only state and `NULL` storage columns. No table rewrite or destructive
migration is required.

Consistency model:

- **Upload:** validate/sanitize and stage the file to a temporary file, compute
  SHA-256, detect MIME from content, write the object under a generated key, then
  insert metadata in an explicit DB transaction. If the DB transaction fails,
  the object is deleted (compensation) and no document is returned. If storage
  write fails, no metadata row is created and temporary files are removed.
- **Download:** lookup is scoped by `(id, user_id)`. A missing object or
  unfetchable storage yields an explicit error; provider mismatch (for example
  config switched before migrating objects) is rejected rather than silently
  reading the wrong backend.
- **Delete:** metadata delete + flush and object delete happen in the same
  transaction; a storage delete failure rolls the metadata delete back and
  returns `503`, so the user can retry without losing the pointer. Objects are
  never accessible without metadata/ownership checks. A DB commit failure after
  a successful object delete is a narrow residual inconsistency; checksum/size
  verification and the orphan/consistency procedure below cover recovery.
- **Orphan blobs:** if any crash occurs between object write and metadata
  commit, the object has an unpredictable key and is never publicly reachable.
  Operators can reconcile keys referenced in `workspace_documents.storage_key`
  against bucket/root contents during maintenance.

## 5. Upload contract and server-side validation

Endpoint: `POST /api/v1/workspace/documents/upload` (`multipart/form-data`,
Bearer required).

Parts/params:

- `file` (required): binary body.
- `title` (optional): trimmed, max 240 chars; defaults to sanitized filename
  without extension.
- `folderId` (optional): must be a UUID owned by the caller, otherwise `404`.
- `category` (optional): `PDF`, `NOTES`, `SLIDES`, `SHEETS`; defaults from the
  detected MIME type.

Server rules:

1. Empty file -> `400 EMPTY_FILE`; file over configured limit -> `413
   FILE_TOO_LARGE`. The streaming copy also counts bytes so a spoofed size
   cannot bypass the limit.
2. MIME type is derived from actual bytes, never from the multipart part
   content type or client filename:
   - `%PDF-` -> `application/pdf`
   - `{\rtf` -> `application/rtf`
   - ZIP container inspected without extraction to identify DOCX/XLSX/PPTX
     (OOXML content entries) or ODT/ODS/ODP (`mimetype` entry)
   - valid UTF-8 text (no NUL/control binary) combined with an allowed text hint
     extension (`.txt`, `.md`, `.markdown`, `.csv`) -> canonical text MIME
   - anything else -> `400 UNSUPPORTED_FILE_TYPE`
3. Filename sanitization: strip directory components (both `/` and `\`),
   replace control/reserved characters, trim trailing dots/spaces, reject
   empty/`.`/`..`, bound length to 255, then canonicalize the extension to match
   the detected MIME type. The filename is display metadata only and is never
   used as a storage path.
4. Duplicate display filenames for the same user are resolved server-side with
   a deterministic suffix (`name (2).ext`, `name (3).ext`, ...) using a
   case-insensitive comparison. Multiple documents with the same original name
   remain independently stored and addressable.
5. Category is validated against the allowed set; detected MIME and detected
   category are authoritative for storage/checksum/state. The response does not
   expose `storage_key` or `storage_provider`.

Response: existing `DocumentResponse` plus additive `checksumSha256`; uploaded
documents return `contentState: "stored"`, canonical `fileName`, `mimeType`,
server-computed `sizeBytes`/`sizeLabel`, and an ISO `updatedAt` label.

Existing JSON `POST/PUT /api/v1/workspace/documents` remains for metadata-only
compatibility. It cannot create storage rows or set `contentState` to `stored`;
for stored documents, server-owned file fields (`fileName`, `mimeType`,
`sizeBytes`, `sizeLabel`, `contentState`, checksum, key, provider) are immutable
through metadata updates.

## 6. Security controls

- Authentication: all Workspace endpoints require a valid Bearer token; no
  storage endpoint is whitelisted.
- Authorization/IDOR: every query/delete/download uses repository methods scoped
  by `user_id`; cross-user document/folder IDs return `404` without revealing
  existence. No client user id is accepted.
- Path traversal: storage keys are server-generated and validated; display
  filenames are sanitized and never joined to filesystem paths.
- Private access: no static/root mapping; local files live under a non-served
  root; S3 objects are private and accessed only by backend credentials.
- Credentials: S3 secrets are backend environment/secret-manager values only and
  are never logged, returned in errors, or bundled in Expo `EXPO_PUBLIC_*` env.
- Input limits: configured upload cap enforced at multipart config, service copy
  loop and `Content-Length`/size checks; title/filename bounded; invalid UUIDs
  and missing parts map to `400`/`404` JSON errors.
- Error handling: storage errors map to sanitized `503` responses; no stack
  traces/credentials in responses. Mobile error mapping never logs headers or
  tokens.

## 7. Mobile integration design

1. **Upload sheet**
   - Picker uses cache copy on native and `base64: false`; on web uses the
     picked `File` object.
   - Client validation remains a UX pre-check (non-empty, supported type, 20 MB
     default) but the backend response is authoritative for name, MIME, size,
     checksum and state.
   - Upload uses multipart XHR with `onprogress` reporting real bytes sent;
     shows uploading percentage, success, failure, retry and cancel behavior.
   - Nothing is inserted into Workspace until the backend returns `201` with the
     stored document DTO. On failure/cancel the optimistic store is untouched.
   - In mock mode (developer preview), upload is explicitly unavailable rather
     than faking storage success.
2. **Server-confirmed insert**
   - After `201`, map the DTO and add it through a non-notifying store action so
     the sync engine does not issue a second metadata-only create. The returned
     document id is the server id, so subsequent update/delete sync calls target
     it directly.
3. **Listing/hydration**
   - Existing `GET /workspace` snapshot remains the listing source; DTO mapping
     accepts `contentState: "stored"` and maps `checksumSha256`.
4. **Open/download**
   - Preview shows an Open/Download action only for `stored` documents and sends
     an authenticated binary request via the shared API client (timeout/refresh/
     error normalization).
   - Web: create a Blob from bytes and trigger a browser download of the
     sanitized filename.
   - Native: write bytes to app cache and invoke the platform share/open sheet
     via `expo-sharing`; cancellation/errors surface inline with retry.
5. **Delete/edit**
   - Edit metadata continues via existing sync `PUT` (server preserves stored
     file fields).
   - Delete continues via sync `DELETE`; backend removes metadata and object.
     Delete confirmation copy distinguishes stored files from local previews.
6. **States/copy**
   - Add `contentState: 'stored'`; remove “metadata only / not uploaded” claims
     for real backend uploads. Preview/preview-sheet copy distinguishes stored
     files, seeded local previews, and legacy metadata-only rows; AI summary
     extraction is still explicitly described as not connected.

## 8. Configuration

Backend environment variables (defaults in `application.yml`):

| Variable | Default | Purpose |
|---|---|---|
| `STORAGE_PROVIDER` | `local` | `local` or `s3` |
| `STORAGE_LOCAL_ROOT` | `./data/workspace-uploads` | Private local storage root |
| `STORAGE_MAX_UPLOAD_BYTES` | `20971520` | Server upload size cap (20 MiB) |
| `STORAGE_MAX_REQUEST_BYTES` | `23068672` | Multipart request cap (file cap + overhead; raise with file cap) |
| `STORAGE_S3_ENDPOINT` | empty | Optional S3-compatible endpoint override |
| `STORAGE_S3_REGION` | empty | Required when provider is `s3` |
| `STORAGE_S3_BUCKET` | empty | Required when provider is `s3` |
| `STORAGE_S3_PREFIX` | empty | Optional key prefix inside bucket |
| `STORAGE_S3_ACCESS_KEY` | empty | Optional static key; empty uses default credentials chain |
| `STORAGE_S3_SECRET_KEY` | empty | Optional static secret; never logged/bundled |
| `STORAGE_S3_PATH_STYLE` | `false` | Enable path-style access for MinIO-like providers |

Startup fails fast if `STORAGE_PROVIDER=s3` without region/bucket, or if only one
of access key/secret is configured. Local root is created at startup. Local
development should point `STORAGE_LOCAL_ROOT` outside `src/main/resources` and
add it to `.gitignore` (`backend/data/`).

Mobile configuration: no new secrets. Existing `EXPO_PUBLIC_API_BASE_URL` and
`EXPO_PUBLIC_API_TIMEOUT_MS` apply; optional
`EXPO_PUBLIC_UPLOAD_TIMEOUT_MS` (default 120000, minimum 5000) controls large
upload timeouts. Only API origin and timeouts are bundled.

## 9. Migration, backup and recovery

### Local -> S3-compatible storage migration

1. Provision a private bucket (public access blocked, encryption enabled, TLS
   endpoint, least-privilege backend credentials for Get/Put/Delete/List on the
   configured prefix).
2. Keep the same opaque keys. Copy every object referenced by
   `workspace_documents.storage_key` from `STORAGE_LOCAL_ROOT` to the bucket
   (preserving bytes; verify SHA-256 equals `checksum_sha256`).
3. Freeze uploads/deletes briefly (maintenance window), repeat incremental copy,
   then update `storage_provider = 's3'` for migrated rows in the same
   transaction/window in which `STORAGE_PROVIDER=s3` is enabled. Because object
   keys do not change, no per-row key rewrite is needed.
4. Verify sample/all checksums and download through the API; keep the old local
   root read-only for rollback until the cutover is accepted.

Reverse migration follows the same steps with provider `local`. Provider
mismatch is rejected at download/delete time; do not switch config before
copying rows/objects.

### Backup and recovery

- Local development: back up PostgreSQL and `STORAGE_LOCAL_ROOT` together; keep
  checksums in DB to verify restored objects.
- Production S3: PostgreSQL backup/PITR plus bucket versioning/replication or
  provider backup. Restore the DB and object store to compatible points in time;
  verify keys/sizes/SHA-256, then run an orphan/missing-object reconciliation.
- Missing object: API returns `404 FILE_NOT_FOUND`/`503` without crashing the
  app. Orphan object: unreachable without metadata; delete during reconciliation.
- Never place backups in a publicly readable bucket or commit them.

### Deployment prerequisites

- HTTPS/TLS at the backend edge; reverse proxy body-size/timeouts at least the
  configured upload cap and upload timeout; persistent writable local volume if
  using local storage (not recommended for multi-instance production).
- S3 bucket private, versioning/backups configured, IAM scoped to prefix;
  secrets injected by the platform secret manager, never in source or mobile
  env.
- Database migration V4 applied by Flyway before serving traffic; monitor storage
  errors and disk/bucket capacity; exclude upload roots from static serving.

## 10. Verification plan

- Maven integration tests against real PostgreSQL with real binary multipart
  uploads (PDF/text/ZIP-based files generated in test code), hash equality,
  download bytes equality, list/hydration, restart persistence, cross-user and
  unauthenticated denial, invalid/oversized uploads, filename traversal,
  duplicate names, delete removes bytes, and storage-failure cleanup using a
  controlled failing `StorageProvider` bean.
- Live packaged-jar verification via PowerShell/Node: real binary upload/download
  hash, IDOR/unauthenticated checks, storage path/private exposure check,
  restart persistence, oversized/invalid files, deletion.
- TypeScript (`npx tsc --noEmit`) and Expo web export.
- Android device/emulator testing only if an emulator/device is available in
  the environment; otherwise reported as NOT TESTED/BLOCKED.
- S3-compatible cloud storage remains NOT LIVE-VERIFIED unless credentials and
  a provider endpoint are actually supplied and exercised.
