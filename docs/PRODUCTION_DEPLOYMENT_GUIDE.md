# Production Deployment Guide

Date: 2026-12-20
Project: Personal AI OS (`D:\p`)
Scope: backend deployment readiness (no public deployment performed)

## Recommended architecture (provider-independent)

- **Runtime:** Java 21 Spring Boot backend (`backend/Dockerfile`) as a stateless container/process.
- **Database:** managed PostgreSQL 16 (private network only, TLS enabled, automated snapshots + PITR if available).
- **Reverse proxy / TLS:** Caddy/Nginx/Traefik/managed LB in front of backend. HTTPS required publicly; backend listens on internal port only.
- **Object storage:** local persistent volume for small single-node deployments, or S3-compatible private bucket for production durability/multi-node.
- **Secrets:** platform secret manager / injected env vars (never in git, never in client bundle).
- **Email:** real SMTP provider (TLS, app password/API SMTP creds) for verification/reset.
- **Observability:** centralized logs + health checks + uptime/alerting.

No public cloud deployment was executed in this batch (no infrastructure authorization/credentials).

## What was added

- `backend/Dockerfile` - multi-stage build, non-root runtime user, healthcheck.
- `docker-compose.yml` - local/prod-like stack (PostgreSQL + backend + optional Caddy edge profile). DB bound to localhost.
- `deploy/Caddyfile` - HTTPS reverse proxy example (Caddy auto-TLS for real domain).
- `backend/src/main/resources/application-prod.yml` - prod profile defaults (no SQL show, health probes, no Swagger, no error details exposure).
- `backend/src/main/java/com/personalaios/config/ProductionStartupValidator.java` - startup validation for secret strength/placeholders, storage/mail/CORS/auth safety guards.
- `backend/.env.example` - placeholder-only env template.

## Production profile / startup

- Run with `SPRING_PROFILES_ACTIVE=prod`.
- Required env vars must be set (DB/JWT/CORS etc.). App fails fast on missing required config.
- Prod guardrails:
  - `JWT_SECRET` must be >= 32 bytes and not placeholder.
  - `DB_PASSWORD` must not be placeholder in prod.
  - Swagger disabled (`SWAGGER_ENABLED=false`).
  - Error details disabled (`EXPOSE_ERROR_DETAILS=false`).
  - Auth rate limiting must remain enabled.
  - CORS origins must be explicit; non-local HTTP origins rejected in prod.
  - S3 config validated when `STORAGE_PROVIDER=s3`.

## Reverse proxy / HTTPS

- Backend must not be public without HTTPS.
- Use `deploy/Caddyfile` (or equivalent Nginx/ALB config) to terminate TLS and forward to backend.
- Set `server.forward-headers-strategy=native` (prod profile) and configure `server.tomcat.remoteip.internal-proxies` via `TRUSTED_PROXIES` (comma-separated CIDR ranges, or Spring override `SERVER_TOMCAT_REMOTEIP_REMOTE_IP_HEADER` for a platform client-IP header such as Fly.io's `Fly-Client-IP`) so Tomcat `RemoteIpValve` honors forwarded proto/host/client-IP headers only from trusted proxy hops. (Updated 2026-12-24; previously used `framework`, which trusted forwarded headers independently of the Tomcat proxy allowlist. See `deliverables/PRODUCTION-DEPLOYMENT-PLAN.md`.)
- Keep only proxy ports 80/443 public; keep backend and PostgreSQL private.

## CORS

- Set `ALLOWED_ORIGINS` to explicit HTTPS app origins (comma-separated). No wildcard.
- Mobile native apps do not require browser CORS origins; web origins do.

## Docker (local/prod-like)

```bash
# 1) Create backend/.env from backend/.env.example and fill real secrets
# 2) Start stack
docker compose up -d --build

# Optional HTTPS edge (requires real domain/DNS)
docker compose --profile edge up -d
```

Notes:
- `docker-compose.yml` keeps PostgreSQL bound to `127.0.0.1` by default.
- Workspace uploads use named volume `workspace_uploads` mounted at `/app/data/workspace-uploads`.

## Verification evidence (local)

- Backend test suite (real PostgreSQL): PASS (31/31) after Batch 14 config/validator changes.
- DB backup/restore test (separate DB): PASS (see `DATABASE_BACKUP_RESTORE.md`).
- Docker image build / compose runtime: NOT EXECUTED (Docker runtime not validated in this session).
- Public deployment / TLS cert provisioning: NOT EXECUTED / BLOCKED (no infrastructure authorization).

## Remaining deployment blockers

- No real deployment target/IaC/runbook-approved environment.
- SMTP provider credentials/config not verified live.
- S3 provider credentials/bucket not verified live.
- Browser/Android E2E not executed.
