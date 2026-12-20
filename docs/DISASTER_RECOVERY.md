# Disaster Recovery

Date: 2026-12-20

## Scope

Backend API + PostgreSQL + workspace file storage. No public production environment was deployed in this batch.

## Recovery objectives (recommended)

- **RPO:** <= 24h with daily logical backups; better with managed PITR.
- **RTO:** <= 2h for single-region restore (depends on provider/DB size).

## Dependencies

- PostgreSQL database (source of truth for app data and file metadata).
- Workspace object storage (local persistent volume or S3-compatible bucket).
- SMTP provider (for verification/reset emails).
- Secret manager/env configuration.

## Backup strategy

- PostgreSQL: daily `pg_dump` custom backups + managed PITR/snapshots in production.
- Workspace files: persistent volume snapshots or S3 bucket versioning/replication.
- Config/secrets: stored in secret manager with audited access.

## Restore procedure (database)

1. Provision empty PostgreSQL 16 instance/database.
2. Restore latest verified backup (`pg_restore`).
3. Configure backend env vars (`DB_URL/USERNAME/PASSWORD`, JWT, CORS, SMTP/storage).
4. Start backend (Flyway validates/applies as needed).
5. Verify `/actuator/health/readiness` and smoke login/read flow.

Local restore test evidence: PASS on 2026-12-20 (separate DB restore; Flyway history + core tables verified). See `DATABASE_BACKUP_RESTORE.md`.

## Restore procedure (workspace files)

- **Local provider:** restore persistent volume/snapshot to `STORAGE_LOCAL_ROOT`; keep file permissions for app user.
- **S3 provider:** restore bucket/versioned objects; keep bucket private; verify object keys exist for `workspace_documents.storage_key`.

## Application restart / rollback

- Restart backend container/process after config/secret rotation.
- If release fails: roll back app version; restore DB only when schema/data corruption occurred (forward-only migration caution).
- Keep previous image/artifact available.

## Communication / verification checklist

- Confirm DB connectivity and migration state.
- Confirm login/refresh, workspace download, and email delivery (if configured).
- Confirm no public exposure of DB/storage/actuator details.

## Blocked / unverified

- Managed cloud backup/PITR - BLOCKED (no infra).
- Real SMTP failover/live provider test - BLOCKED (no credentials).
- S3 backup/restore live test - BLOCKED (no credentials/bucket).
