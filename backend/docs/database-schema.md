# Database Schema (Flyway)

## Migrations
- V1__init_baseline.sql - scaffold baseline.
- V2__auth_users_settings.sql - users, user_settings, refresh_tokens, email_verification_tokens, password_reset_tokens.
- V3__domain_modules.sql - domain tables for finance, productivity, study, career, workspace, automation, assistant, activity, notifications.

## Key tables (V3)
- Finance: finance_accounts, finance_budgets, finance_goals, finance_transactions (NUMERIC(14,2) amounts)
- Productivity: productivity_tasks, productivity_simple_items(kind)
- Study: study_courses, study_assignments, study_exams, study_blocks
- Career: career_goals, career_skills, career_milestones, career_projects, career_applications
- Workspace: workspace_folders, workspace_documents
- Automation: automation_workflows, automation_logs
- Assistant: assistant_threads, assistant_messages, assistant_proposal_decisions
- Activity/notifications: activity_log, notifications

## Notes
- All user-owned tables include user_id FK to users(id) with ON DELETE CASCADE.
- Ownership enforced in service queries (findByIdAndUserId / user-scoped list queries).
- JSONB used for checklist/takeaways/permissions/follow-ups/proposal payloads where frontend stores structured JSON.
