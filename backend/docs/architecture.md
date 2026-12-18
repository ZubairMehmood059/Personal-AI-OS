# Backend Architecture (Implemented)

- Stack: Java 21, Spring Boot, Maven, PostgreSQL, Spring Data JPA/Hibernate, Flyway, Spring Security, JWT, Bean Validation.
- Package-by-domain: `auth, user, finance, productivity, study, career, workspace, automation, assistant, activity, dashboard, common, config`.
- Layers per module: Controller (REST DTOs) -> Service (@Transactional, ownership checks) -> Repository (Spring Data, user-scoped queries) -> JPA Entity.
- Security: stateless JWT filter, protected-by-default endpoints, auth endpoints allowlisted, BCrypt passwords, refresh tokens hashed+rotated+revoked.
- Errors: centralized `@RestControllerAdvice` returning API error payload.

## Implemented API groups
- /api/v1/health
- /api/v1/auth/*
- /api/v1/users/me, /api/v1/users/me/settings
- /api/v1/finance (+ accounts/budgets/goals/transactions CRUD)
- /api/v1/productivity (+ tasks/reminders/routines/notes/goals CRUD)
- /api/v1/study (+ courses/assignments/exams/blocks CRUD)
- /api/v1/career (+ goals/skills/milestones/projects/applications CRUD)
- /api/v1/workspace (+ folders/documents CRUD, search)
- /api/v1/automation (+ workflows CRUD, run)
- /api/v1/assistant/threads (+ messages)
- /api/v1/activity, /api/v1/notifications
- /api/v1/dashboard/summary, /api/v1/search

## Not fully complete
- Full pagination/filtering on all endpoints, idempotency keys, rate limiting, email delivery, real Google ID-token verification, full AI conversation/proposal workflows, full integration tests against PostgreSQL.
