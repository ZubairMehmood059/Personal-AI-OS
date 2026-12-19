#!/usr/bin/env node
/**
 * Live HTTP verification against a running Personal AI OS backend + real PostgreSQL.
 *
 * Usage:
 *   node scripts/live-api-verification.mjs seed   <state-file>
 *   (restart the backend process)
 *   node scripts/live-api-verification.mjs verify <state-file>
 *
 * Environment:
 *   LIVE_BASE_URL   default http://127.0.0.1:8080
 *   PSQL_BIN        optional path to psql.exe; when set during seed, an activity_log
 *                   row is inserted directly because there is no public activity-write API.
 *   DB_USERNAME / DB_PASSWORD  used only for that psql seed step.
 *
 * The script never prints passwords or tokens.
 */
import fs from 'node:fs';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const mode = process.argv[2];
const statePath = process.argv[3];
if (!['seed', 'verify'].includes(mode) || !statePath) {
  console.error('Usage: node live-api-verification.mjs <seed|verify> <state-file>');
  process.exit(2);
}
const BASE = (process.env.LIVE_BASE_URL || 'http://127.0.0.1:8080').replace(/\/$/, '');
// Ephemeral per-run password for throwaway users; stored only in the external state file.
const PASSWORD = `Live-${crypto.randomBytes(12).toString('base64url')}!9aA`;

let pass = 0;
let fail = 0;
const failures = [];
function check(name, condition, detail = '') {
  if (condition) {
    pass += 1;
    console.log(`PASS  ${name}`);
  } else {
    fail += 1;
    failures.push(name);
    console.log(`FAIL  ${name}${detail ? ` :: ${detail}` : ''}`);
  }
}
function section(title) {
  console.log(`\n== ${title} ==`);
}
async function api(method, path, { token, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  let res;
  try {
    res = await fetch(BASE + path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch (err) {
    return { status: 0, json: null, text: String(err), networkError: true };
  }
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { /* non-JSON */ }
  return { status: res.status, json, text };
}
const register = (email, fullName) => api('POST', '/api/v1/auth/register', { body: { email, password: PASSWORD, fullName } });
const login = (email, password = PASSWORD) => api('POST', '/api/v1/auth/login', { body: { email, password } });

function finish() {
  console.log(`\nSUMMARY mode=${mode} pass=${pass} fail=${fail}`);
  if (failures.length) console.log('FAILED: ' + failures.join(' | '));
  process.exit(fail === 0 ? 0 : 1);
}

if (mode === 'seed') {
  await seed();
} else {
  await verify();
}

async function seed() {
  const run = crypto.randomUUID();
  const state = { run, base: BASE, password: PASSWORD, ids: {}, uniques: {} };
  const emailA = `live-a-${run}@example.test`;
  const emailB = `live-b-${run}@example.test`;
  const emailC = `live-c-${run}@example.test`;
  state.a = { email: emailA };
  state.b = { email: emailB };

  section('Health & auth');
  const health = await api('GET', '/api/v1/health');
  check('GET /health 200 UP', health.status === 200 && health.json?.status === 'UP', `status=${health.status}`);
  const actuator = await api('GET', '/actuator/health');
  check('GET /actuator/health 200 UP', actuator.status === 200 && actuator.json?.status === 'UP', `status=${actuator.status}`);

  const regA = await register(emailA, 'Live Alice');
  check('register user A 201', regA.status === 201 && !!regA.json?.accessToken, `status=${regA.status}`);
  const regB = await register(emailB, 'Live Bob');
  check('register user B 201', regB.status === 201 && !!regB.json?.accessToken, `status=${regB.status}`);
  let tokenA = regA.json.accessToken;
  const tokenB = regB.json.accessToken;
  state.a.userId = regA.json.user.id;
  state.b.userId = regB.json.user.id;

  const dup = await register(emailA, 'Live Alice Duplicate');
  check('duplicate email register 409 EMAIL_ALREADY_EXISTS', dup.status === 409 && dup.json?.code === 'EMAIL_ALREADY_EXISTS', `status=${dup.status}`);

  const badLogin = await api('POST', '/api/v1/auth/login', { body: { email: emailA, password: 'WrongPassword!99' } });
  check('login wrong password 401 INVALID_CREDENTIALS', badLogin.status === 401 && badLogin.json?.code === 'INVALID_CREDENTIALS', `status=${badLogin.status}`);

  const loginA = await login(emailA);
  check('login user A 200', loginA.status === 200 && !!loginA.json?.accessToken, `status=${loginA.status}`);

  const noAuth = await api('GET', '/api/v1/users/me');
  check('protected endpoint without token rejected', [401, 403].includes(noAuth.status), `status=${noAuth.status}`);
  const badJwt = await api('GET', '/api/v1/users/me', { token: 'invalid.jwt.token' });
  check('protected endpoint with invalid JWT rejected', [401, 403].includes(badJwt.status), `status=${badJwt.status}`);
  const meA = await api('GET', '/api/v1/users/me', { token: tokenA });
  check('GET /users/me returns A', meA.status === 200 && meA.json?.email === emailA, `status=${meA.status}`);

  const validation = await api('POST', '/api/v1/auth/register', { body: { email: 'bad-email', password: 'x', fullName: '' } });
  check('register validation 400 VALIDATION_ERROR', validation.status === 400 && validation.json?.code === 'VALIDATION_ERROR', `status=${validation.status}`);

  const google = await api('POST', '/api/v1/auth/google', { body: { idToken: 'fake-google-token' } });
  check('Google auth explicit non-fake error', [501, 503].includes(google.status) && String(google.json?.code || '').startsWith('GOOGLE_AUTH'), `status=${google.status} code=${google.json?.code}`);

  // Refresh rotation for A: r1 -> r2 (keep r2 for post-restart check)
  const r1 = regA.json.refreshToken;
  const refresh1 = await api('POST', '/api/v1/auth/refresh', { body: { refreshToken: r1 } });
  check('refresh rotation r1 -> r2', refresh1.status === 200 && refresh1.json?.refreshToken && refresh1.json.refreshToken !== r1, `status=${refresh1.status}`);
  const r2 = refresh1.json?.refreshToken;
  const reused = await api('POST', '/api/v1/auth/refresh', { body: { refreshToken: r1 } });
  check('reusing rotated refresh token rejected 401', reused.status === 401 && reused.json?.code === 'INVALID_REFRESH_TOKEN', `status=${reused.status}`);
  tokenA = refresh1.json.accessToken;
  state.a.refreshToken = r2;

  // Logout / revocation check with user C
  const regC = await register(emailC, 'Live Carol');
  const cRefresh1 = regC.json.refreshToken;
  const cRefreshResponse = await api('POST', '/api/v1/auth/refresh', { body: { refreshToken: cRefresh1 } });
  const cRefresh2 = cRefreshResponse.json?.refreshToken;
  const logoutC = await api('POST', '/api/v1/auth/logout', { token: cRefreshResponse.json?.accessToken, body: { refreshToken: cRefresh2 } });
  check('logout user C 200', logoutC.status === 200, `status=${logoutC.status}`);
  const cAfterLogout = await api('POST', '/api/v1/auth/refresh', { body: { refreshToken: cRefresh2 } });
  check('refresh after logout rejected 401', cAfterLogout.status === 401 && cAfterLogout.json?.code === 'INVALID_REFRESH_TOKEN', `status=${cAfterLogout.status}`);

  section('Finance');
  const account = await api('POST', '/api/v1/finance/accounts', { token: tokenA, body: { name: 'Live Checking', kind: 'bank', balance: 1000.5 } });
  check('create finance account 201', account.status === 201 && account.json?.name === 'Live Checking', `status=${account.status}`);
  const budget = await api('POST', '/api/v1/finance/budgets', { token: tokenA, body: { category: 'Food', spent: 100, limit: 500 } });
  check('create finance budget 201', budget.status === 201, `status=${budget.status}`);
  const goal = await api('POST', '/api/v1/finance/goals', { token: tokenA, body: { name: 'Laptop', saved: 200, target: 1500 } });
  check('create finance goal 201', goal.status === 201, `status=${goal.status}`);
  const tx = await api('POST', '/api/v1/finance/transactions', { token: tokenA, body: { title: 'Live Groceries', category: 'Food', amount: 42.75, type: 'expense', dateLabel: 'Today' } });
  check('create finance transaction 201', tx.status === 201, `status=${tx.status}`);
  const accountId = account.json.id;
  const updatedAccount = await api('PUT', `/api/v1/finance/accounts/${accountId}`, { token: tokenA, body: { name: 'Live Checking Updated', kind: 'bank', balance: 1250 } });
  check('update finance account 200', updatedAccount.status === 200 && updatedAccount.json?.name === 'Live Checking Updated', `status=${updatedAccount.status}`);
  const updatedTx = await api('PUT', `/api/v1/finance/transactions/${tx.json.id}`, { token: tokenA, body: { title: 'Live Groceries Updated', category: 'Food', amount: 50, type: 'expense', dateLabel: 'Yesterday' } });
  check('update finance transaction 200', updatedTx.status === 200 && updatedTx.json?.title === 'Live Groceries Updated', `status=${updatedTx.status}`);
  const finance = await api('GET', '/api/v1/finance', { token: tokenA });
  check('finance snapshot has 1 of each', finance.status === 200 && finance.json.accounts.length === 1 && finance.json.budgets.length === 1 && finance.json.goals.length === 1 && finance.json.transactions.length === 1, `status=${finance.status}`);
  Object.assign(state.ids, { accountId, budgetId: budget.json.id, goalId: goal.json.id, txId: tx.json.id });

  section('Productivity');
  const task = await api('POST', '/api/v1/productivity/tasks', { token: tokenA, body: { title: 'Live task LIVE101', dueLabel: 'Today', time: '09:00', priority: 'high', completed: false, courseCode: 'LIVE101' } });
  check('create task 201', task.status === 201, `status=${task.status}`);
  const reminder = await api('POST', '/api/v1/productivity/reminders', { token: tokenA, body: { title: 'Live reminder', meta: '10:00' } });
  const routine = await api('POST', '/api/v1/productivity/routines', { token: tokenA, body: { title: 'Live routine', meta: 'daily' } });
  const note = await api('POST', '/api/v1/productivity/notes', { token: tokenA, body: { title: 'Live note', meta: 'meta' } });
  const prodGoal = await api('POST', '/api/v1/productivity/goals', { token: tokenA, body: { title: 'Live prod goal', meta: 'week' } });
  check('create reminder/routine/note/goal 201', [reminder, routine, note, prodGoal].every(r => r.status === 201), `${reminder.status},${routine.status},${note.status},${prodGoal.status}`);
  const taskDone = await api('PUT', `/api/v1/productivity/tasks/${task.json.id}`, { token: tokenA, body: { title: 'Live task LIVE101', dueLabel: 'Today', time: '09:00', priority: 'high', completed: true, courseCode: 'LIVE101' } });
  check('update task completed 200', taskDone.status === 200 && taskDone.json?.completed === true, `status=${taskDone.status}`);
  const delRoutine = await api('DELETE', `/api/v1/productivity/routines/${routine.json.id}`, { token: tokenA });
  check('delete routine 204', delRoutine.status === 204, `status=${delRoutine.status}`);
  const productivity = await api('GET', '/api/v1/productivity', { token: tokenA });
  check('productivity snapshot counts', productivity.status === 200 && productivity.json.tasks.length === 1 && productivity.json.reminders.length === 1 && productivity.json.routines.length === 0 && productivity.json.notes.length === 1 && productivity.json.goals.length === 1, `status=${productivity.status}`);
  Object.assign(state.ids, { taskId: task.json.id, reminderId: reminder.json.id, noteId: note.json.id, prodGoalId: prodGoal.json.id });

  section('Study & Career');
  const course = await api('POST', '/api/v1/study/courses', { token: tokenA, body: { code: 'LIVE101', title: 'Live Course', credits: 3, grade: 'A', professor: 'Prof', schedule: 'Mon', room: 'R1' } });
  const assignment = await api('POST', '/api/v1/study/assignments', { token: tokenA, body: { title: 'Live Assignment', courseCode: 'LIVE101', dueLabel: 'Friday', weight: '10%', progress: 0.25, checklistJson: '[]' } });
  const exam = await api('POST', '/api/v1/study/exams', { token: tokenA, body: { courseCode: 'LIVE101', title: 'Live Exam', daysAway: 10, dateLabel: 'In 10 days', room: 'R1', readiness: 40 } });
  const block = await api('POST', '/api/v1/study/blocks', { token: tokenA, body: { title: 'Live Block', courseCode: 'LIVE101', day: 'Monday', time: '18:00', durationMin: 60, status: 'queued' } });
  check('create study course/assignment/exam/block 201', [course, assignment, exam, block].every(r => r.status === 201), `${course.status},${assignment.status},${exam.status},${block.status}`);
  const courseUpdated = await api('PUT', `/api/v1/study/courses/${course.json.id}`, { token: tokenA, body: { code: 'LIVE101', title: 'Live Course Updated', credits: 3, grade: 'A', professor: 'Prof', schedule: 'Mon', room: 'R1' } });
  check('update study course 200', courseUpdated.status === 200 && courseUpdated.json?.title === 'Live Course Updated', `status=${courseUpdated.status}`);
  const delBlock = await api('DELETE', `/api/v1/study/blocks/${block.json.id}`, { token: tokenA });
  check('delete study block 204', delBlock.status === 204, `status=${delBlock.status}`);

  const careerGoal = await api('POST', '/api/v1/career/goals', { token: tokenA, body: { title: 'Live Career Goal', focus: 'Backend', horizon: '6 months', progress: 0.2 } });
  const skill = await api('POST', '/api/v1/career/skills', { token: tokenA, body: { name: 'Java', proficiency: 0.75 } });
  const milestone = await api('POST', '/api/v1/career/milestones', { token: tokenA, body: { title: 'Live Milestone', done: false } });
  const project = await api('POST', '/api/v1/career/projects', { token: tokenA, body: { name: 'Live Project', summary: 'Summary', stack: 'Java, PostgreSQL' } });
  const application = await api('POST', '/api/v1/career/applications', { token: tokenA, body: { role: 'Backend Intern', company: 'Acme', status: 'applied', updatedLabel: 'Today', nextStep: 'Wait', activityDate: '2026-01-15' } });
  check('create career goal/skill/milestone/project/application 201', [careerGoal, skill, milestone, project, application].every(r => r.status === 201), `${careerGoal.status},${skill.status},${milestone.status},${project.status},${application.status}`);
  const appUpdated = await api('PUT', `/api/v1/career/applications/${application.json.id}`, { token: tokenA, body: { role: 'Backend Intern', company: 'Acme', status: 'interview', updatedLabel: 'Tomorrow', nextStep: 'Prepare', activityDate: '2026-01-16' } });
  check('update career application 200', appUpdated.status === 200 && appUpdated.json?.status === 'interview', `status=${appUpdated.status}`);
  const delSkill = await api('DELETE', `/api/v1/career/skills/${skill.json.id}`, { token: tokenA });
  check('delete career skill 204', delSkill.status === 204, `status=${delSkill.status}`);
  Object.assign(state.ids, { courseId: course.json.id, assignmentId: assignment.json.id, examId: exam.json.id, applicationId: application.json.id });

  section('Workspace');
  const folder = await api('POST', '/api/v1/workspace/folders', { token: tokenA, body: { name: 'Live Research' } });
  check('create workspace folder 201', folder.status === 201, `status=${folder.status}`);
  const docUnique = `live-doc-${run}`;
  const docBody = { title: `Notes LIVE101 ${docUnique}`, category: 'note', folderId: folder.json.id, fileName: 'notes.md', mimeType: 'text/markdown', sizeBytes: 1234, sizeLabel: '1.2 KB', updatedAt: 'Today', favorite: false, contentState: 'metadata-only', summary: 'Summary', takeawaysJson: '[]' };
  const document = await api('POST', '/api/v1/workspace/documents', { token: tokenA, body: docBody });
  check('create workspace document 201 with folder', document.status === 201 && document.json?.folderId === folder.json.id, `status=${document.status}`);
  const wsSearch = await api('GET', `/api/v1/workspace/search?q=${encodeURIComponent(docUnique)}`, { token: tokenA });
  check('workspace search finds document', wsSearch.status === 200 && wsSearch.json?.length === 1, `status=${wsSearch.status}`);
  const docUpdated = await api('PUT', `/api/v1/workspace/documents/${document.json.id}`, { token: tokenA, body: { ...docBody, favorite: true, summary: 'Updated summary' } });
  check('update workspace document 200', docUpdated.status === 200 && docUpdated.json?.favorite === true, `status=${docUpdated.status}`);
  Object.assign(state.ids, { folderId: folder.json.id, documentId: document.json.id });
  state.uniques = { ...state.uniques, docUnique };

  section('Automation');
  const wfBody = { name: `Live Workflow ${run}`, trigger: 'manual', condition: 'always', action: 'notify', enabled: false, permissionsJson: '[]' };
  const workflow = await api('POST', '/api/v1/automation/workflows', { token: tokenA, body: wfBody });
  check('create disabled workflow 201', workflow.status === 201 && workflow.json?.enabled === false, `status=${workflow.status}`);
  const blockedRun = await api('POST', `/api/v1/automation/workflows/${workflow.json.id}/run`, { token: tokenA });
  check('run disabled workflow blocked 409 WORKFLOW_DISABLED', blockedRun.status === 409 && blockedRun.json?.code === 'WORKFLOW_DISABLED', `status=${blockedRun.status}`);
  const wfEnabled = await api('PUT', `/api/v1/automation/workflows/${workflow.json.id}`, { token: tokenA, body: { ...wfBody, enabled: true } });
  check('enable workflow 200', wfEnabled.status === 200 && wfEnabled.json?.enabled === true, `status=${wfEnabled.status}`);
  const runOk = await api('POST', `/api/v1/automation/workflows/${workflow.json.id}/run`, { token: tokenA });
  check('run enabled workflow records execution 200', runOk.status === 200 && runOk.json?.lastRun && runOk.json.lastRun !== 'Never', `status=${runOk.status}`);
  const automation = await api('GET', '/api/v1/automation', { token: tokenA });
  check('automation snapshot has workflow + log with no external side effects', automation.status === 200 && automation.json.workflows.length === 1 && automation.json.logs.length === 1 && automation.json.logs[0].detail.includes('No external side effects'), `status=${automation.status}`);
  state.ids.workflowId = workflow.json.id;

  section('Assistant');
  const thread = await api('POST', '/api/v1/assistant/threads', { token: tokenA, body: { title: 'New thread' } });
  check('create assistant thread 201', thread.status === 201, `status=${thread.status}`);
  const send = await api('POST', `/api/v1/assistant/threads/${thread.json.id}/messages`, { token: tokenA, body: { message: 'Hello live assistant' } });
  check('assistant send without provider fails explicitly 503 AI_NOT_CONFIGURED', send.status === 503 && send.json?.code === 'AI_NOT_CONFIGURED', `status=${send.status} code=${send.json?.code}`);
  const threadDetail = await api('GET', `/api/v1/assistant/threads/${thread.json.id}`, { token: tokenA });
  check('user message persisted despite provider failure; no assistant message fabricated', threadDetail.status === 200 && threadDetail.json.messages.length === 1 && threadDetail.json.messages[0].role === 'user' && threadDetail.json.messages[0].text === 'Hello live assistant', `status=${threadDetail.status}`);
  state.ids.threadId = thread.json.id;

  section('Activity & Notifications');
  const notif1 = await api('POST', '/api/v1/notifications', { token: tokenA, body: { code: 'N1', title: 'Live Budget Alert', body: 'Body', moduleCode: 'M1', route: '/module/finance', timeLabel: 'now' } });
  const notif2 = await api('POST', '/api/v1/notifications', { token: tokenA, body: { code: 'N2', title: 'Live Dismiss Me', body: 'Body', moduleCode: 'M2', route: '/module/productivity', timeLabel: 'now' } });
  check('create notifications 201 unread', notif1.status === 201 && notif2.status === 201 && notif1.json?.read === false, `${notif1.status},${notif2.status}`);
  const marked = await api('PATCH', `/api/v1/notifications/${notif1.json.id}/read`, { token: tokenA, body: { read: true } });
  check('mark notification read 200', marked.status === 200 && marked.json?.read === true, `status=${marked.status}`);
  const dismiss = await api('DELETE', `/api/v1/notifications/${notif2.json.id}`, { token: tokenA });
  check('dismiss notification 204', dismiss.status === 204, `status=${dismiss.status}`);
  const notifList = await api('GET', '/api/v1/notifications', { token: tokenA });
  check('notification list reflects read + dismissed', notifList.status === 200 && notifList.json.length === 2 && notifList.json.find(n => n.id === notif1.json.id)?.read === true && notifList.json.find(n => n.id === notif2.json.id)?.dismissed === true, `status=${notifList.status}`);
  state.ids.readNotificationId = notif1.json.id;
  state.ids.dismissedNotificationId = notif2.json.id;

  if (process.env.PSQL_BIN && process.env.DB_USERNAME && process.env.DB_PASSWORD) {
    const activityTitle = `LiveActivity-${run}`;
    execFileSync(process.env.PSQL_BIN, [
      '-h', '127.0.0.1', '-p', process.env.DB_PORT || '5432',
      '-U', process.env.DB_USERNAME, '-d', process.env.DB_NAME || 'personal_ai_os_test',
      '-v', 'ON_ERROR_STOP=1',
      '-c', `INSERT INTO activity_log (user_id, module_code, module_label, title, detail) VALUES ('${state.a.userId}', 'M1', 'Finance', '${activityTitle}', 'seeded for read-path verification');`
    ], { env: { ...process.env, PGPASSWORD: process.env.DB_PASSWORD }, stdio: ['ignore', 'ignore', 'pipe'] });
    state.activityTitle = activityTitle;
    const activity = await api('GET', '/api/v1/activity', { token: tokenA });
    check('activity endpoint returns seeded persisted row', activity.status === 200 && activity.json.some(a => a.title === activityTitle), `status=${activity.status}`);
  } else {
    const activity = await api('GET', '/api/v1/activity', { token: tokenA });
    check('activity endpoint reachable', activity.status === 200 && Array.isArray(activity.json), `status=${activity.status}`);
  }

  section('Settings');
  const defaults = await api('GET', '/api/v1/users/me/settings', { token: tokenA });
  check('default settings', defaults.status === 200 && defaults.json?.assistantTone === 'concise' && defaults.json?.themeMode === 'system' && defaults.json?.glassIntensity === 65, `status=${defaults.status}`);
  const settingsUpdated = await api('PUT', '/api/v1/users/me/settings', { token: tokenA, body: { assistantTone: 'friendly', assistantAutoConfirmLowRisk: true, themeMode: 'dark', glassIntensity: 150, onboardingCompleted: true, selectedPillars: 'academic' } });
  check('update settings clamps glassIntensity to 100', settingsUpdated.status === 200 && settingsUpdated.json?.assistantTone === 'friendly' && settingsUpdated.json?.themeMode === 'dark' && settingsUpdated.json?.glassIntensity === 100 && settingsUpdated.json?.onboardingCompleted === true, `status=${settingsUpdated.status}`);

  section('User isolation & dashboard/search');
  const bFinance = await api('GET', '/api/v1/finance', { token: tokenB });
  check('B sees no A finance data', bFinance.status === 200 && bFinance.json.accounts.length === 0, `status=${bFinance.status}`);
  const bUpdateA = await api('PUT', `/api/v1/finance/accounts/${state.ids.accountId}`, { token: tokenB, body: { name: 'Hijacked', kind: 'bank', balance: 1 } });
  check('B cannot update A account (404 NOT_FOUND)', bUpdateA.status === 404 && bUpdateA.json?.code === 'NOT_FOUND', `status=${bUpdateA.status}`);
  const bDeleteA = await api('DELETE', `/api/v1/study/courses/${state.ids.courseId}`, { token: tokenB });
  check('B cannot delete A study course (404)', bDeleteA.status === 404, `status=${bDeleteA.status}`);
  const bThread = await api('GET', `/api/v1/assistant/threads/${state.ids.threadId}`, { token: tokenB });
  check('B cannot read A assistant thread (404)', bThread.status === 404, `status=${bThread.status}`);
  const bNotif = await api('PATCH', `/api/v1/notifications/${state.ids.readNotificationId}/read`, { token: tokenB, body: { read: false } });
  check('B cannot modify A notification (404)', bNotif.status === 404, `status=${bNotif.status}`);
  const bSearch = await api('GET', `/api/v1/search?q=${encodeURIComponent(docUnique)}`, { token: tokenB });
  check('B search does not return A documents', bSearch.status === 200 && bSearch.json?.results?.length === 0, `status=${bSearch.status}`);
  const summaryA = await api('GET', '/api/v1/dashboard/summary', { token: tokenA });
  check('dashboard summary A is database-backed', summaryA.status === 200 && summaryA.json?.productivity?.tasksDone === 1 && summaryA.json?.productivity?.tasksOpen === 0 && summaryA.json?.workspace?.documents === 1 && summaryA.json?.workspace?.folders === 1 && summaryA.json?.automation?.active === 1 && summaryA.json?.automation?.total === 1, `status=${summaryA.status}`);
  const summaryB = await api('GET', '/api/v1/dashboard/summary', { token: tokenB });
  check('dashboard summary B has none of A data', summaryB.status === 200 && summaryB.json?.productivity?.tasksDone === 0 && summaryB.json?.workspace?.documents === 0 && summaryB.json?.automation?.active === 0, `status=${summaryB.status}`);
  const searchToken = `LIVE101`;
  const search = await api('GET', `/api/v1/search?q=${encodeURIComponent(searchToken)}`, { token: tokenA });
  check('global search returns A task/course/document', search.status === 200 && search.json.results.some(r => r.type === 'task') && search.json.results.some(r => r.type === 'course') && search.json.results.some(r => r.type === 'document'), `status=${search.status} count=${search.json?.results?.length}`);

  fs.writeFileSync(statePath, JSON.stringify(state, null, 2));
  console.log(`\nState written to ${statePath}`);
  finish();
}

async function verify() {
  const state = JSON.parse(fs.readFileSync(statePath, 'utf8'));
  const ids = state.ids;

  section('Restart persistence: auth');
  const loginA = await login(state.a.email, state.password);
  check('user A login after restart 200', loginA.status === 200 && !!loginA.json?.accessToken, `status=${loginA.status}`);
  if (loginA.status !== 200) { finish(); return; }
  const tokenA = loginA.json.accessToken;
  const refreshOld = await api('POST', '/api/v1/auth/refresh', { body: { refreshToken: state.a.refreshToken } });
  check('pre-restart refresh token still valid and rotates after restart', refreshOld.status === 200 && refreshOld.json?.refreshToken !== state.a.refreshToken, `status=${refreshOld.status}`);
  const refreshReuse = await api('POST', '/api/v1/auth/refresh', { body: { refreshToken: state.a.refreshToken } });
  check('rotated pre-restart refresh token rejected on reuse', refreshReuse.status === 401, `status=${refreshReuse.status}`);
  state.a.refreshToken = refreshOld.json?.refreshToken || state.a.refreshToken;

  const loginB = await login(state.b.email, state.password);
  check('user B login after restart 200', loginB.status === 200 && !!loginB.json?.accessToken, `status=${loginB.status}`);
  const tokenB = loginB.json?.accessToken;

  section('Restart persistence: finance/productivity/study/career');
  const finance = await api('GET', '/api/v1/finance', { token: tokenA });
  const acc = finance.json?.accounts?.find(a => a.id === ids.accountId);
  check('finance account persisted with updated values', finance.status === 200 && acc?.name === 'Live Checking Updated' && Number(acc?.balance) === 1250, `status=${finance.status}`);
  const txn = finance.json?.transactions?.find(t => t.id === ids.txId);
  check('finance transaction persisted with updated values', txn?.title === 'Live Groceries Updated' && Number(txn?.amount) === 50, JSON.stringify(txn));
  check('finance budget and goal persisted', finance.json?.budgets?.some(b => b.id === ids.budgetId) && finance.json?.goals?.some(g => g.id === ids.goalId));

  const productivity = await api('GET', '/api/v1/productivity', { token: tokenA });
  check('productivity task persisted completed', productivity.status === 200 && productivity.json.tasks.find(t => t.id === ids.taskId)?.completed === true, `status=${productivity.status}`);
  check('productivity reminders/notes/goals persisted and routine deletion persisted', productivity.json.reminders.length === 1 && productivity.json.routines.length === 0 && productivity.json.notes.length === 1 && productivity.json.goals.length === 1, JSON.stringify({ r: productivity.json.reminders?.length, ro: productivity.json.routines?.length, n: productivity.json.notes?.length, g: productivity.json.goals?.length }));

  const study = await api('GET', '/api/v1/study', { token: tokenA });
  check('study course persisted updated; assignment/exam persisted; block deletion persisted', study.status === 200 && study.json.courses.find(c => c.id === ids.courseId)?.title === 'Live Course Updated' && study.json.assignments.length === 1 && study.json.exams.length === 1 && study.json.blocks.length === 0, `status=${study.status}`);

  const career = await api('GET', '/api/v1/career', { token: tokenA });
  check('career data persisted (application updated, skill deleted)', career.status === 200 && career.json.applications.find(a => a.id === ids.applicationId)?.status === 'interview' && career.json.skills.length === 0 && career.json.goals.length === 1 && career.json.milestones.length === 1 && career.json.projects.length === 1, `status=${career.status}`);

  section('Restart persistence: workspace/automation/assistant');
  const workspace = await api('GET', '/api/v1/workspace', { token: tokenA });
  check('workspace folder + document persisted with favorite=true', workspace.status === 200 && workspace.json.folders.some(f => f.id === ids.folderId) && workspace.json.documents.find(d => d.id === ids.documentId)?.favorite === true, `status=${workspace.status}`);
  const wsSearch = await api('GET', `/api/v1/workspace/search?q=${encodeURIComponent(state.uniques.docUnique)}`, { token: tokenA });
  check('workspace search after restart finds document', wsSearch.status === 200 && wsSearch.json.length === 1, `status=${wsSearch.status}`);

  const automation = await api('GET', '/api/v1/automation', { token: tokenA });
  check('automation workflow + run log persisted', automation.status === 200 && automation.json.workflows.find(w => w.id === ids.workflowId)?.lastRun !== 'Never' && automation.json.logs.length === 1, `status=${automation.status}`);

  const thread = await api('GET', `/api/v1/assistant/threads/${ids.threadId}`, { token: tokenA });
  check('assistant thread + user message persisted after restart', thread.status === 200 && thread.json.messages.length === 1 && thread.json.messages[0].role === 'user' && thread.json.messages[0].text === 'Hello live assistant', `status=${thread.status}`);

  section('Restart persistence: notifications/activity/settings');
  const notifications = await api('GET', '/api/v1/notifications', { token: tokenA });
  check('notifications persisted read + dismissed flags', notifications.status === 200 && notifications.json.find(n => n.id === ids.readNotificationId)?.read === true && notifications.json.find(n => n.id === ids.dismissedNotificationId)?.dismissed === true, `status=${notifications.status}`);
  if (state.activityTitle) {
    const activity = await api('GET', '/api/v1/activity', { token: tokenA });
    check('activity row persisted and returned after restart', activity.status === 200 && activity.json.some(a => a.title === state.activityTitle), `status=${activity.status}`);
  }
  const settings = await api('GET', '/api/v1/users/me/settings', { token: tokenA });
  check('settings persisted after restart', settings.status === 200 && settings.json.assistantTone === 'friendly' && settings.json.themeMode === 'dark' && settings.json.glassIntensity === 100 && settings.json.onboardingCompleted === true, `status=${settings.status}`);

  section('Restart: isolation + dashboard/search');
  if (tokenB) {
    const bFinance = await api('GET', '/api/v1/finance', { token: tokenB });
    check('B still sees no A finance data after restart', bFinance.status === 200 && bFinance.json.accounts.length === 0, `status=${bFinance.status}`);
    const bUpdate = await api('PUT', `/api/v1/finance/accounts/${ids.accountId}`, { token: tokenB, body: { name: 'Hijacked', kind: 'bank', balance: 1 } });
    check('B still cannot mutate A account after restart', bUpdate.status === 404, `status=${bUpdate.status}`);
    const bSearch = await api('GET', `/api/v1/search?q=${encodeURIComponent(state.uniques.docUnique)}`, { token: tokenB });
    check('B search after restart returns no A data', bSearch.status === 200 && bSearch.json.results.length === 0, `status=${bSearch.status}`);
  }
  const summary = await api('GET', '/api/v1/dashboard/summary', { token: tokenA });
  check('dashboard summary after restart', summary.status === 200 && summary.json.workspace.documents === 1 && summary.json.workspace.folders === 1 && summary.json.automation.active === 1 && summary.json.productivity.tasksDone === 1 && summary.json.productivity.tasksOpen === 0, `status=${summary.status}`);
  const search = await api('GET', `/api/v1/search?q=LIVE101`, { token: tokenA });
  check('global search after restart', search.status === 200 && search.json.results.some(r => r.type === 'task') && search.json.results.some(r => r.type === 'course') && search.json.results.some(r => r.type === 'document'), `status=${search.status}`);

  fs.writeFileSync(statePath, JSON.stringify(state, null, 2));
  finish();
}
