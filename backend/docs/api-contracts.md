# API Contracts (Implemented)

All endpoints are under /api/v1 and require JWT Bearer auth except health and listed auth endpoints.

## Auth (public except where noted)
- POST /auth/register {email,password,fullName} -> {accessToken,refreshToken,accessTokenExpiresInSeconds,user}
- POST /auth/login {email,password} -> same
- POST /auth/refresh {refreshToken} -> same (rotation)
- POST /auth/logout {refreshToken} -> {message}
- POST /auth/forgot-password {email} -> {message} (token created; email delivery requires mail config)
- POST /auth/reset-password {token,newPassword} -> {message}
- POST /auth/verify-email {token} -> {message}
- POST /auth/google {idToken} -> 503/501 explicit config/implementation error (no fake auth)

## Users (auth required)
- GET /users/me
- PATCH /users/me {fullName}
- GET /users/me/settings
- PUT /users/me/settings

## Module snapshots + CRUD (auth required, user-owned)
- Finance: GET /finance; CRUD /finance/accounts|budgets|goals|transactions
- Productivity: GET /productivity; CRUD /productivity/tasks|reminders|routines|notes|goals
- Study: GET /study; CRUD /study/courses|assignments|exams|blocks
- Career: GET /career; CRUD /career/goals|skills|milestones|projects|applications
- Workspace: GET /workspace; GET /workspace/search?q=; CRUD /workspace/folders|documents
- Automation: GET /automation; CRUD /automation/workflows; POST /automation/workflows/{id}/run (records run; no external side effects without integration)
- Assistant: GET/POST /assistant/threads; GET/DELETE /assistant/threads/{id}; POST /assistant/threads/{id}/messages (calls configured AI provider or returns explicit AI_NOT_CONFIGURED)
- Activity/Notifications: GET /activity; GET/POST /notifications; PATCH /notifications/{id}/read; DELETE /notifications/{id}
- Dashboard/Search: GET /dashboard/summary; GET /search?q=
