# Backend Feature Matrix

Date: 2026-03-13
Repo: D:\p
HEAD: ea263ca (master, clean)
Baseline reviewed: commits since 28672ca (Batch 0 audit) through ea263ca

## Classification legend
- REAL_BACKEND: UI/data path uses real Spring Boot + PostgreSQL backend contract.
- LOCAL_ONLY: runs on local device/store only; no real backend persistence/integration.
- PARTIALLY_INTEGRATED: some backend contract exists/used, but key behavior remains local, stubbed, or not wired end-to-end.
- NOT_IMPLEMENTED: no real backend-backed feature.

## Matrix

| Area | Classification | Evidence | Notes |
|---|---|---|---|
| Authentication (register/login/refresh/logout/session restore) | REAL_BACKEND | `src/api/client.ts`, `src/services/session.ts`, `src/state/auth-store.ts`, `app/(auth)/*`, backend `/auth/*` | Real JWT access+refresh. Google sign-in blocked by backend config (honest UI). Web token storage is memory-only (reload loses session). |
| Profile | REAL_BACKEND | `src/api/users.ts`, profile screens/store usage, backend `/users/me` | Read/update profile via backend. |
| Settings | REAL_BACKEND | `src/api/users.ts`, settings repo/screen, backend `/users/me/settings` | Real GET/PUT settings. |
| Home Dashboard | PARTIALLY_INTEGRATED | `src/api/dashboard.ts`, `src/components/home/*`, backend `/dashboard/summary` | Dashboard summary endpoint exists and is used; many home cards still derive from locally hydrated/module-local state. Not a full server-computed dashboard. |
| AI Assistant | PARTIALLY_INTEGRATED | Backend has `/assistant/threads*` and mobile `src/api/assistant.ts`; `app/(tabs)/assistant.tsx` has no backend calls | Backend endpoints exist; mobile assistant UI is local/demo behavior, not wired to backend thread/message APIs. |
| Personal Finance | REAL_BACKEND | `src/api/finance.ts`, `src/repositories/finance-repository.ts`, finance screen, backend `/finance/*` | Accounts/budgets/goals/transactions CRUD + snapshot. No contribution endpoint; balance/budget side effects are client-orchestrated. |
| Productivity (Tasks/Reminders/Routines/Notes/Goals) | REAL_BACKEND | `src/api/productivity.ts`, `src/repositories/productivity-repository.ts`, backend `/productivity/*` | Task CRUD + completion; simple-entry CRUD. Routine "done today"/streak is local-only (no backend field). |
| Study | REAL_BACKEND | `src/api/study.ts`, `src/repositories/study-repository.ts`, backend `/study/*` | Courses/assignments/exams/blocks CRUD + snapshot. GPA override and Pomodoro are local-only. |
| Career | REAL_BACKEND | `src/api/career.ts`, `src/repositories/career-repository.ts`, backend `/career/*` | Goals/skills/milestones/projects/applications CRUD. No resume upload/job API/AI recs. |
| Digital Workspace | REAL_BACKEND (metadata only) | `src/api/workspace.ts`, `src/repositories/workspace-repository.ts`, backend `/workspace/*` | Folder/document metadata CRUD + snapshot. No real file upload/download/storage. |
| Global Search | PARTIALLY_INTEGRATED | `src/lib/search.ts` local over hydrated store; backend only has `GET /workspace/search?q=` | No global backend search endpoint. UI searches hydrated backend-authoritative local store; workspace title search endpoint exists but not used by global overlay. |
| Activity History | NOT_IMPLEMENTED (mobile) / PARTIALLY_INTEGRATED (backend only) | Backend `/activity` exists; mobile `src/api/activity.ts` exists; no UI usage found | Backend endpoint exists but no mobile screen/wiring uses it. |
| Notifications | NOT_IMPLEMENTED (mobile) / PARTIALLY_INTEGRATED (backend only) | Backend `/notifications*` exists; mobile API exists; no UI usage found | No real notification center wired in mobile. |
| Automation Engine | PARTIALLY_INTEGRATED | `src/repositories/automation-repository.ts` syncs workflows/logs; `runBackendWorkflow` unused; store runs local `runAutomationWorkflow` | Workflow/log snapshot sync exists, but execution/evaluation/undo/permissions are local-engine behavior; backend run endpoint not wired into execution path. |
| AI provider / external AI | NOT_IMPLEMENTED / BLOCKED | Backend config supports provider but env not configured; mobile assistant not wired | No real AI provider configured in this environment. |

## Summary counts (mobile reality)
- REAL_BACKEND: Auth, Profile, Settings, Finance, Productivity, Study, Career, Workspace (metadata)
- PARTIALLY_INTEGRATED: Dashboard, Assistant, Global Search, Automation, Activity/Notifications backend-only APIs
- LOCAL_ONLY: routine streak done-today, GPA override, Pomodoro, some dashboard composition, assistant local demo behavior
- NOT_IMPLEMENTED: real file storage, real global search backend, real AI provider, mobile activity/notification UI, real automation execution wiring
