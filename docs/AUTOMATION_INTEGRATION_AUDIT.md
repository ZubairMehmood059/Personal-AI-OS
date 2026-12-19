# Automation Integration Audit (Batch 8)

Date: 2026-03-13
Repo: D:\p
HEAD at start: 6058b70
Backend: Spring Boot / PostgreSQL (no backend/schema changes)

## Actual backend contract

Source:
- backend/src/main/java/com/personalaios/automation/AutomationController.java
- AutomationDtos.java
- AutomationService.java
- AutomationEntities.java
- V3__domain_modules.sql (automation_workflows, automation_logs)

### Endpoints (auth required, user-scoped)
| Method | Path | Body | Response |
|---|---|---|---|
| GET | /api/v1/automation | - | AutomationSnapshot {workflows[], logs[]} |
| POST | /api/v1/automation/workflows | WorkflowRequest | WorkflowResponse (201) |
| PUT | /api/v1/automation/workflows/{id} | WorkflowRequest | WorkflowResponse |
| DELETE | /api/v1/automation/workflows/{id} | - | 204 |
| POST | /api/v1/automation/workflows/{id}/run | - | WorkflowResponse |

### DTOs
- WorkflowRequest: name, trigger, condition?, action, enabled, permissionsJson?
- WorkflowResponse: id,name,trigger,condition,action,enabled,permissionsJson,lastRun
- LogResponse: id,workflowName,result,detail,time
- RunRequest exists but controller run() takes no body.

### Real execution behavior
- run() is ownership-checked and enabled-checked.
- If disabled => 409 WORKFLOW_DISABLED.
- run() does **not** execute external side effects. It sets lastRun, creates AutomationLogEntity with result="recorded" and detail "Run recorded. No external side effects executed (no configured integration/action executor)." then returns workflow.
- No action executor, no scheduler, no trigger engine, no external integration dispatch.

## Mobile before Batch 8
- Workflows/log snapshots were synced via automationSyncModule (backend CRUD/snapshot).
- Run was local-only (`runAutomationWorkflow`) applying side effects to local store (tasks/finance/workspace etc.), creating fake local "applied" logs and undo records. UI said "Runs are simulated locally...".
- Backend run endpoint existed but was unused.

## Decision
- Make backend authoritative for CRUD + run recording/logging.
- Call backend /run endpoint from mobile; refresh snapshot.
- Do NOT apply local side effects. Do NOT show fake "applied" execution.
- Mark execution as recorded/no executor configured.
- Undo unavailable for backend-recorded runs (no backend undo/side effects).
