# Database Backup & Restore

Date: 2026-12-20
Database: PostgreSQL 16
Scope: local procedures + production guidance (no managed cloud backup executed)

## Backup policy (recommended)

- **Full logical backup:** daily `pg_dump` (custom format), retain 30 days.
- **WAL/PITR:** enable managed PITR or WAL archiving for production (RPO minutes).
- **Before risky change:** manual backup before migrations/deployments.
- **Encryption:** encrypt backup artifacts at rest and in transit.
- **Access:** least-privilege backup identity; no backup files in git.

## Local/ops scripts

- `backend/scripts/backup-db.ps1` - `pg_dump` custom format.
- `backend/scripts/restore-db.ps1` - `pg_restore`.
- `backend/scripts/recreate-db.ps1` - drop/create empty target DB (controlled use only).

Example (PowerShell):

```powershell
# Backup
./backend/scripts/backup-db.ps1 `
  -DbUrl "postgresql://127.0.0.1:5432/personal_ai_os" `
  -DbUser "personal_ai_os_app" `
  -DbPassword "<from secret manager / env>" `
  -OutputFile "D:\backups\personal_ai_os_2026-12-20.dump" `
  -PgBin "C:\Program Files\PostgreSQL\16\bin"

# Restore into a NEW/empty DB after recreate
./backend/scripts/recreate-db.ps1 -DbName personal_ai_os_restore_test -DbHost 127.0.0.1 -DbPort 5432 -DbUser postgres -DbPassword "<admin pwd>" -PgBin "..."
./backend/scripts/restore-db.ps1 `
  -DbUrl "postgresql://127.0.0.1:5432/personal_ai_os_restore_test" `
  -DbUser "personal_ai_os_app" `
  -DbPassword "<from secret manager / env>" `
  -InputFile "D:\backups\personal_ai_os_2026-12-20.dump" `
  -PgBin "..."
```

## Flyway migration procedure

1. Take backup.
2. Deploy app with Flyway enabled (`spring.flyway.enabled=true`).
3. App validates schema (`ddl-auto=validate`) and applies pending migrations at startup.
4. Verify `/actuator/health` and smoke tests.
5. Rollback plan: restore DB backup to pre-migration snapshot (Flyway forward-only in practice).

## Backup/restore verification (executed)

Date: 2026-12-20 (local PostgreSQL 16.10 test instance)

- Source DB: `personal_ai_os_b13_clean` (real schema/data from clean migration + tests).
- Backup command: `pg_dump --format=custom --no-owner --no-privileges` -> `BACKUP_OK bytes=83604`.
- Restore target: fresh `personal_ai_os_b14_restore_test` (separate DB).
- Restore command: `pg_restore --no-owner --no-privileges` -> exit code 0.
- Verification query on restored DB:
  - `flyway_schema_history` = 5
  - `users` = 34
  - `refresh_tokens` = 40
  - `workspace_documents` = 10
- Cleanup: restored test DB dropped, temp backup removed.

Result: **PASS (local logical backup/restore)**.

## Production notes

- Use managed automated backups + PITR where possible.
- Test restores regularly (staging) and record RTO/RPO.
- Do not restore over a live production DB without a controlled maintenance procedure.
