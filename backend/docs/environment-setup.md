# Environment Setup

## Backend (D:packend)
Required:
- DB_URL=jdbc:postgresql://localhost:5432/personal_ai_os
- DB_USERNAME=...
- DB_PASSWORD=...
- ALLOWED_ORIGINS=http://localhost:8081,http://10.0.2.2:8081
- JWT_SECRET=... (>=32 bytes)

Optional (feature-gated):
- GOOGLE_CLIENT_ID
- AI_PROVIDER, AI_API_KEY, AI_MODEL, AI_BASE_URL
- MAIL_HOST/MAIL_PORT/MAIL_USERNAME/MAIL_PASSWORD/MAIL_FROM

## Run
- Ensure PostgreSQL 16 is running and database exists.
- Set env vars (see backend/.env.example).
- mvn spring-boot:run (from D:packend)

## Tests
- mvn test
- HealthIntegrationTest uses Testcontainers PostgreSQL (requires Docker). In this environment Docker was unavailable, so tests were skipped by Testcontainers.
