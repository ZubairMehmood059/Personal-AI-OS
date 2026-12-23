# Documentation Index

Personal AI OS documentation is grouped below by topic. Existing document filenames are preserved so historical evidence links stay stable.

## Start here
- [Project README](../README.md) — setup, local web preview, backend, Android build, checks
- [Architecture](ARCHITECTURE.md) — actual system/frontend/backend/storage architecture
- [Project Structure](PROJECT_STRUCTURE.md) — folder/file map and purpose
- [Development Guide](DEVELOPMENT_GUIDE.md) — local setup, run, test, build commands
- [API Documentation](API_DOCUMENTATION.md) — actual API routes and auth/error notes
- [E2E Test Results](E2E_TEST_RESULTS.md) — latest real-browser + backend verification and historical Batch 16B correction
- [Release Blockers](RELEASE_BLOCKERS.md) — current open/blocked items and production stance
- [Device Compatibility](DEVICE_COMPATIBILITY.md) — tested runtimes and device status
- [Android Release Build](ANDROID_RELEASE_BUILD.md) — fresh APK build evidence, metadata, verification commands
- [Browser E2E Setup](BROWSER_E2E_SETUP.md) — how to run the real-browser suite

## Testing & verification
- [E2E Test Plan](E2E_TEST_PLAN.md)
- [E2E Test Results](E2E_TEST_RESULTS.md)
- [Test Coverage Audit](TEST_COVERAGE_AUDIT.md)
- [Final Test Report (historical)](FINAL_TEST_REPORT.md)
- [Final Release Audit (not started)](FINAL_RELEASE_AUDIT.md)
- [PostgreSQL Verification Report](POSTGRESQL_VERIFICATION_REPORT.md)
- [Batch 9 Verification Recovery](BATCH9_VERIFICATION_RECOVERY.md)

## Architecture & module integration (audits + reports)
- [Full Integration Audit](FULL_INTEGRATION_AUDIT.md)
- [Mobile/Backend Integration Audit](MOBILE_BACKEND_INTEGRATION_AUDIT.md)
- [Backend Feature Matrix](BACKEND_FEATURE_MATRIX.md)
- Finance: [audit](FINANCE_INTEGRATION_AUDIT.md) · [report](FINANCE_INTEGRATION_REPORT.md)
- Productivity: [audit](PRODUCTIVITY_INTEGRATION_AUDIT.md) · [report](PRODUCTIVITY_INTEGRATION_REPORT.md)
- Study: [audit](STUDY_INTEGRATION_AUDIT.md) · [report](STUDY_INTEGRATION_REPORT.md)
- Career: [audit](CAREER_INTEGRATION_AUDIT.md) · [report](CAREER_INTEGRATION_REPORT.md)
- Workspace: [audit](WORKSPACE_INTEGRATION_AUDIT.md) · [report](WORKSPACE_INTEGRATION_REPORT.md)
- Automation: [audit](AUTOMATION_INTEGRATION_AUDIT.md) · [report](AUTOMATION_INTEGRATION_REPORT.md)
- Assistant: [audit](ASSISTANT_INTEGRATION_AUDIT.md) · [report](ASSISTANT_INTEGRATION_REPORT.md)
- Activity/Notifications: [audit](ACTIVITY_INTEGRATION_AUDIT.md) · [report](ACTIVITY_INTEGRATION_REPORT.md) · [consistency audit](ACTIVITY_CONSISTENCY_AUDIT.md) · [consistency report](ACTIVITY_CONSISTENCY_REPORT.md)
- Global Search: [audit](GLOBAL_SEARCH_INTEGRATION_AUDIT.md) · [report](GLOBAL_SEARCH_INTEGRATION_REPORT.md) · [search audit](SEARCH_INTEGRATION_AUDIT.md) · [search report](SEARCH_INTEGRATION_REPORT.md)
- Storage: [file storage architecture](FILE_STORAGE_ARCHITECTURE.md) · [audit](FILE_STORAGE_INTEGRATION_AUDIT.md) · [report](FILE_STORAGE_INTEGRATION_REPORT.md)

Backend-specific architecture/API/schema/security docs live under [`backend/docs/`](../backend/docs/):
- [Architecture](../backend/docs/architecture.md)
- [API Contracts](../backend/docs/api-contracts.md)
- [Database Schema](../backend/docs/database-schema.md)
- [Security](../backend/docs/security.md)
- [Integrations](../backend/docs/integrations.md)
- [Environment Setup](../backend/docs/environment-setup.md)

## Security & operations
- [Security Audit](SECURITY_AUDIT.md)
- [Security Operations](SECURITY_OPERATIONS.md)
- [Production Readiness Audit](PRODUCTION_READINESS_AUDIT.md)
- [Production Security Checklist](PRODUCTION_SECURITY_CHECKLIST.md)
- [Open Production Blockers](OPEN_PRODUCTION_BLOCKERS.md)
- [Environment Configuration](ENVIRONMENT_CONFIGURATION.md)

## Deployment, data & disaster recovery
- [Production Deployment Guide](PRODUCTION_DEPLOYMENT_GUIDE.md)
- [Database Backup & Restore](DATABASE_BACKUP_RESTORE.md)
- [Disaster Recovery](DISASTER_RECOVERY.md)
- `deploy/Caddyfile` — optional HTTPS reverse proxy profile in `docker-compose.yml`

## Platform (browser, Android, devices)
- [Browser E2E Setup](BROWSER_E2E_SETUP.md)
- [Android Release Build](ANDROID_RELEASE_BUILD.md)
- [Device Compatibility](DEVICE_COMPATIBILITY.md)

## Conventions
- Documents are point-in-time evidence. Dates and commits are stated in each file; do not rewrite historical results, add a newer batch record instead.
- No credentials, secrets, tokens or private environment values are recorded in docs.
- Only `.env.example` templates are tracked; real config lives in local environment variables or untracked `.env` files.
