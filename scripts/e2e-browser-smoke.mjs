/**
 * Personal AI OS - real-browser end-to-end verification (Batch 16C).
 *
 * Runs against the real Expo web export, the real Spring Boot backend, real
 * PostgreSQL data and a real Chrome installation. Nothing is mocked: every
 * mutation is issued through the app UI and observed on the backend API.
 *
 * Notes:
 * - The web build intentionally stores the refresh token in memory only.
 *   A browser reload therefore signs the user out; each module persistence
 *   check reloads, confirms `/welcome`, signs back in through the real UI and
 *   verifies the data created earlier is still present from PostgreSQL.
 * - Usage:
 *     node scripts/e2e-browser-smoke.mjs
 *   Env overrides:
 *     E2E_WEB_URL   (default http://localhost:4173)
 *     E2E_API_URL   (default http://localhost:8080/api/v1)
 *     E2E_OUT_DIR   (default D:/Temp/opencode/b16c-e2e-final)
 *     PW_CHANNEL    (default chrome)
 *     E2E_HEADED=1  (run headed)
 */
import { chromium } from 'playwright';
import { execSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const BASE_WEB = (process.env.E2E_WEB_URL || 'http://localhost:4173').replace(/\/$/, '');
const BASE_API = (process.env.E2E_API_URL || 'http://localhost:8080/api/v1').replace(/\/$/, '');
const HEALTH_URL = BASE_API.replace(/\/api\/v1$/, '') + '/actuator/health';
const OUT = process.env.E2E_OUT_DIR || 'D:/Temp/opencode/b16c-e2e-final';
const SHOTS = path.join(OUT, 'screenshots');
const DOWNLOADS = path.join(OUT, 'downloads');
const FIXTURES = path.join(OUT, 'fixtures');
for (const dir of [OUT, SHOTS, DOWNLOADS, FIXTURES]) fs.mkdirSync(dir, { recursive: true });

const TS = Date.now();
const EMAIL = `browser_e2e_${TS}@example.test`;
const PASSWORD = 'Passw0rd!123';
const FULL_NAME = 'Browser E2E';
const FULL_NAME_UPDATED = 'Browser E2E Updated';

const TX_TITLE_1 = 'E2E Grocery Run';
const TX_TITLE_2 = 'E2E Weekly Groceries';
const TASK_TITLE_1 = 'E2E Study Task';
const TASK_TITLE_2 = 'E2E Study Task Updated';
const STUDY_CODE = 'E2E-302';
const STUDY_TITLE_1 = 'E2E Architecture Basics';
const STUDY_TITLE_2 = 'E2E Architecture Advanced';
const SKILL_NAME_1 = 'E2E TypeScript';
const SKILL_NAME_2 = 'E2E TypeScript Advanced';
const FOLDER_NAME = 'E2E Folder';
const DOC_TITLE_1 = 'E2E Workspace Upload';
const DOC_TITLE_2 = 'E2E Workspace Renamed';
const AUTO_NAME_1 = 'E2E Deadline Guard';
const AUTO_NAME_2 = 'E2E Weekly Review Guard';
const NOTIF_TITLE = 'E2E Alert: budget threshold reached';
const SEARCH_MISS = 'zzz_no_match_e2e_16c';

const commit = (() => {
  try {
    return execSync('git rev-parse HEAD', { cwd: process.cwd() }).toString().trim();
  } catch {
    return 'unknown';
  }
})();

const results = [];
const consoleErrors = [];
const consoleWarnings = [];
const pageErrors = [];
const requestFailures = [];
const apiErrors = [];
const screenshots = [];

let browser;
let context;
let page;
let activeCheck = 'startup';
let apiSession = null;
let downloadedSha = '';

const vis = (locator) => locator.filter({ visible: true });
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function log(...args) {
  console.log(...args);
}

async function shot(name) {
  try {
    const file = path.join(SHOTS, `${name}.png`);
    await page.screenshot({ path: file });
    screenshots.push(path.basename(file));
    return file;
  } catch {
    return null;
  }
}

async function seeText(text, { exact = false, timeout = 10000 } = {}) {
  const loc =
    typeof text === 'string'
      ? vis(page.getByText(text, { exact }))
      : vis(page.getByText(text));
  await loc.first().waitFor({ state: 'visible', timeout });
}

async function seeButton(name, { exact = true, timeout = 10000 } = {}) {
  await vis(page.getByRole('button', { name, exact })).first().waitFor({ state: 'visible', timeout });
}

async function clickButton(name, { exact = true, timeout = 10000, which = 'first' } = {}) {
  const loc = vis(page.getByRole('button', { name, exact }));
  const target = which === 'last' ? loc.last() : loc.first();
  await target.waitFor({ state: 'visible', timeout });
  await target.click({ timeout });
}

async function clickSheetAction(name) {
  await clickButton(name, { exact: true, which: 'last' });
}

async function clickTab(name) {
  const loc = vis(page.getByRole('tab', { name, exact: true }));
  await loc.first().waitFor({ state: 'visible', timeout: 10000 });
  await loc.first().click();
}

async function expectNoVisible(locator, { timeout = 10000, context = 'element' } = {}) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if ((await locator.filter({ visible: true }).count()) === 0) return;
    await page.waitForTimeout(150);
  }
  throw new Error(`${context} is still visible`);
}

async function fillPh(placeholder, value, { timeout = 8000 } = {}) {
  const loc = vis(page.getByPlaceholder(placeholder, { exact: true })).last();
  await loc.waitFor({ state: 'visible', timeout });
  await loc.fill(value);
}

async function expectApi(method, pathRegex, action, okStatuses = [200, 201, 204]) {
  const respPromise = page.waitForResponse(
    (r) => {
      if (r.request().method() !== method) return false;
      let pathname;
      try {
        pathname = new URL(r.url()).pathname;
      } catch {
        return false;
      }
      return pathname.startsWith('/api/v1/') && pathRegex.test(pathname);
    },
    { timeout: 25000 },
  );
  // Avoid an unhandled rejection if the action itself fails before the response arrives.
  respPromise.catch(() => {});
  await action();
  const resp = await respPromise;
  if (!okStatuses.includes(resp.status())) {
    throw new Error(`API ${method} ${new URL(resp.url()).pathname} returned HTTP ${resp.status()}`);
  }
  return resp;
}

async function expectResponse(method, pathRegex, status, action) {
  const respPromise = page.waitForResponse(
    (r) => {
      if (r.request().method() !== method) return false;
      let pathname;
      try {
        pathname = new URL(r.url()).pathname;
      } catch {
        return false;
      }
      return pathname.startsWith('/api/v1/') && pathRegex.test(pathname);
    },
    { timeout: 25000 },
  );
  // Avoid an unhandled rejection if the action itself fails before the response arrives.
  respPromise.catch(() => {});
  await action();
  const resp = await respPromise;
  if (resp.status() !== status) {
    throw new Error(`API ${method} ${new URL(resp.url()).pathname} returned HTTP ${resp.status()} (expected ${status})`);
  }
  return resp;
}

async function waitBackendSynced(timeout = 20000) {
  await vis(page.getByText('Backend synced', { exact: true })).first().waitFor({ state: 'visible', timeout });
}

async function waitHomeReady(timeout = 20000) {
  await vis(page.getByRole('button', { name: /^Search your OS/ })).first().waitFor({ state: 'visible', timeout });
}

async function goTabRoot(tabName, pathname) {
  const back = vis(page.getByRole('button', { name: 'Go back', exact: true })).first();
  if (await back.count()) {
    await back.click({ timeout: 5000 }).catch(() => {});
    await page.waitForFunction((p) => new URL(location.href).pathname === p, '/modules', { timeout: 5000 }).catch(() => {});
  }
  await clickTab(tabName);
  await page.waitForURL((u) => new URL(u).pathname === pathname, { timeout: 15000 });
}

async function openModule(fullName) {
  await goTabRoot('Modules', '/modules');
  await seeText('MODULES');
  const card = vis(page.getByRole('button', { name: new RegExp(`^Open ${escapeRegex(fullName)},`) })).first();
  await card.waitFor({ state: 'visible', timeout: 10000 });
  await card.click();
  await page.waitForURL((u) => new URL(u).pathname.startsWith('/module/'), { timeout: 15000 });
}

async function signInFromWelcome(email, password) {
  await clickButton('Sign In');
  await page.waitForURL((u) => new URL(u).pathname === '/login', { timeout: 15000 });
  await fillPh('you@example.com', email);
  await fillPh('Your password', password);
  await clickButton('Sign In');
  await page.waitForURL((u) => new URL(u).pathname === '/', { timeout: 25000 });
  await waitHomeReady();
}

async function reloadExpectSignIn() {
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForURL((u) => new URL(u).pathname === '/welcome', { timeout: 25000 });
  await vis(page.getByRole('button', { name: 'Sign In', exact: true })).first().waitFor({ state: 'visible', timeout: 15000 });
}

async function reloadAndSignIn(email, password) {
  await reloadExpectSignIn();
  await signInFromWelcome(email, password);
}

async function webStorageSnapshot() {
  return page.evaluate(() => {
    const out = {};
    for (const storeName of ['localStorage', 'sessionStorage']) {
      const store = window[storeName];
      const entries = {};
      for (let i = 0; i < store.length; i += 1) {
        const key = store.key(i);
        entries[key] = store.getItem(key);
      }
      out[storeName] = entries;
    }
    return out;
  });
}

async function controlsSnapshot() {
  return page.locator('[role="button"], [role="tab"], [role="switch"], [role="checkbox"], [role="radio"], button, input, textarea').evaluateAll((els) =>
    els
      .filter((el) => {
        const r = el.getBoundingClientRect();
        const s = getComputedStyle(el);
        return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none';
      })
      .map((el) => ({
        role: el.getAttribute('role') || el.tagName.toLowerCase(),
        name:
          el.getAttribute('aria-label') ||
          el.innerText?.trim().slice(0, 60) ||
          el.getAttribute('placeholder') ||
          '',
        disabled: el.getAttribute('aria-disabled') === 'true' || el.disabled === true,
        value: typeof el.value === 'string' && el.value.length < 60 ? el.value : undefined,
      }))
      .slice(0, 80),
  );
}

async function diagnostics() {
  let bodyText = '';
  try {
    bodyText = (await page.locator('body').innerText()).slice(0, 1400).replace(/\n+/g, ' | ');
  } catch {}
  let controls = [];
  try {
    controls = await controlsSnapshot();
  } catch {}
  let url = '';
  try {
    url = page.url();
  } catch {}
  return `url=${url}\nbody=${bodyText}\ncontrols=${JSON.stringify(controls)}`;
}

async function safeShot(name) {
  if (!page) return;
  try {
    await shot(name);
  } catch {}
}

async function check(id, suite, fn, opts = {}) {
  activeCheck = id;
  const started = Date.now();
  try {
    const detail = await fn();
    results.push({
      id,
      suite,
      ok: true,
      detail: detail == null ? '' : String(detail),
      ms: Date.now() - started,
    });
    log(`PASS [${suite}] ${id}${detail ? ' - ' + detail : ''}`);
    return { ok: true, value: detail };
  } catch (error) {
    const message = error && error.message ? error.message : String(error);
    await safeShot(`fail-${id}`);
    let diag = '';
    try {
      diag = await diagnostics();
    } catch {}
    results.push({
      id,
      suite,
      ok: false,
      detail: message,
      diagnostics: diag,
      ms: Date.now() - started,
    });
    log(`FAIL [${suite}] ${id} - ${message}`);
    if (diag) log(diag);
    if (opts.critical) throw new Error(`Critical check failed (${id}): ${message}`);
    return { ok: false, error };
  }
}

/* ------------------------------------------------------------------ */
/* Workspace upload fixture (deterministic text, SHA-256 computed)    */
/* ------------------------------------------------------------------ */
const uploadFixturePath = path.join(FIXTURES, 'e2e-workspace-upload.txt');
const uploadFixtureContent = [
  'Personal AI OS Batch 16C real-browser E2E fixture.',
  `Run timestamp: ${TS}`,
  'This file is uploaded through the real Workspace UI, downloaded back through the authenticated backend endpoint, and compared by SHA-256.',
  '0123456789 abcdefghijklmnopqrstuvwxyz ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  '',
].join('\n');
fs.writeFileSync(uploadFixturePath, uploadFixtureContent, 'utf8');
const uploadFixtureSha = crypto.createHash('sha256').update(fs.readFileSync(uploadFixturePath)).digest('hex');
const uploadFixtureSize = fs.statSync(uploadFixturePath).size;

/* ------------------------------------------------------------------ */
/* Backend helpers (real API calls for seeding / evidence only)       */
/* ------------------------------------------------------------------ */
async function apiFetch(pathname, { method = 'GET', token, body } = {}) {
  const resp = await fetch(`${BASE_API}${pathname}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await resp.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {}
  return { status: resp.status, ok: resp.ok, json, text };
}

async function apiLogin() {
  const res = await apiFetch('/auth/login', {
    method: 'POST',
    body: { email: EMAIL, password: PASSWORD },
  });
  if (res.status !== 200 || !res.json?.accessToken) {
    throw new Error(`API login failed: HTTP ${res.status} ${res.text.slice(0, 160)}`);
  }
  return { accessToken: res.json.accessToken, refreshToken: res.json.refreshToken };
}

/* ------------------------------------------------------------------ */
/* Main                                                               */
/* ------------------------------------------------------------------ */
async function main() {
  const health = await fetch(HEALTH_URL).catch(() => null);
  if (!health || !health.ok) throw new Error(`Backend health check failed at ${HEALTH_URL}`);
  const webProbe = await fetch(BASE_WEB).catch(() => null);
  if (!webProbe || !webProbe.ok) throw new Error(`Web app not reachable at ${BASE_WEB}`);

  browser = await chromium.launch({
    channel: process.env.PW_CHANNEL || 'chrome',
    headless: process.env.E2E_HEADED !== '1',
  });
  context = await browser.newContext({
    viewport: { width: 1366, height: 900 },
    acceptDownloads: true,
  });
  await context.tracing.start({ screenshots: true, snapshots: true, sources: false });
  page = await context.newPage();
  page.setDefaultTimeout(15000);

  page.on('console', (msg) => {
    const type = msg.type();
    if (type !== 'error' && type !== 'warning') return;
    const loc = msg.location();
    const entry = {
      type,
      text: msg.text(),
      locationUrl: loc?.url || '',
      check: activeCheck,
    };
    if (type === 'error') consoleErrors.push(entry);
    else consoleWarnings.push(entry);
  });
  page.on('pageerror', (err) => {
    pageErrors.push({ message: err.message, stack: err.stack?.split('\n').slice(0, 5).join('\n') || '', check: activeCheck });
  });
  page.on('requestfailed', (req) => {
    requestFailures.push({
      method: req.method(),
      url: req.url(),
      failure: req.failure()?.errorText || 'unknown',
      check: activeCheck,
    });
  });
  page.on('response', (resp) => {
    if (resp.status() < 400) return;
    const url = resp.url();
    if (!url.includes('/api/v1/')) return;
    apiErrors.push({
      method: resp.request().method(),
      path: (() => {
        try {
          return new URL(url).pathname;
        } catch {
          return url;
        }
      })(),
      status: resp.status(),
      check: activeCheck,
    });
  });

  /* ============================ AUTH ============================ */
  await check(
    'S01_welcome_load',
    'smoke',
    async () => {
      await page.goto(BASE_WEB, { waitUntil: 'domcontentloaded', timeout: 40000 });
      await page.waitForURL((u) => new URL(u).pathname === '/welcome', { timeout: 25000 });
      await seeButton('Create Account');
      await seeButton('Sign In');
      await seeText(/PERSONAL AI OS/i);
      await shot('01-welcome');
      return `landed on ${new URL(page.url()).pathname}`;
    },
    { critical: true },
  );

  await check(
    'S02_unauthorized_deeplink_redirect',
    'smoke',
    async () => {
      await page.goto(`${BASE_WEB}/module/finance`, { waitUntil: 'domcontentloaded' });
      await page.waitForURL((u) => new URL(u).pathname === '/welcome', { timeout: 20000 });
      await seeButton('Create Account');
      return 'unauthenticated /module/finance redirected to /welcome';
    },
    { critical: true },
  );

  await check(
    'C01_register_validation_and_password_toggle',
    'comprehensive',
    async () => {
      await clickButton('Create Account');
      await page.waitForURL((u) => new URL(u).pathname === '/register', { timeout: 15000 });
      await clickButton('Continue to Setup');
      await seeText('Full name is required.');
      const passwordInput = () =>
        vis(page.getByPlaceholder('At least 8 characters', { exact: true })).first();
      await fillPh('At least 8 characters', 'VisibleCheck123');
      const initialType = await passwordInput().evaluate((el) => el.type);
      if (initialType !== 'password') throw new Error(`Password should start masked (type=${initialType})`);
      await clickButton('Show password');
      const shownType = await passwordInput().evaluate((el) => el.type);
      if (shownType !== 'text') throw new Error(`Show password did not reveal input (type=${shownType})`);
      await clickButton('Hide password');
      const hiddenType = await passwordInput().evaluate((el) => el.type);
      if (hiddenType !== 'password') throw new Error(`Hide password did not mask input (type=${hiddenType})`);
      await fillPh('At least 8 characters', '');
      await shot('02-register-validation');
      return 'empty submit blocked with inline validation; password visibility toggles';
    },
  );

  await check(
    'S03_register_submit',
    'smoke',
    async () => {
      await fillPh('Zain Alam', FULL_NAME);
      await fillPh('zain.alam@university.edu', EMAIL);
      await fillPh('National University of Sciences', 'E2E University');
      await fillPh('B.S. Software Engineering', 'Software Engineering');
      await fillPh('At least 8 characters', PASSWORD);
      const resp = await expectResponse(
        'POST',
        /^\/api\/v1\/auth\/register$/,
        201,
        () => clickButton('Continue to Setup'),
      );
      const body = await resp.json().catch(() => null);
      if (!body?.user?.email || body.user.email.toLowerCase() !== EMAIL.toLowerCase()) {
        throw new Error('Register response did not echo the created account email');
      }
      await page.waitForURL((u) => new URL(u).pathname === '/onboarding', { timeout: 20000 });
      await seeButton('Launch Personal AI OS');
      await shot('03-onboarding');
      return `registered ${EMAIL} via real UI -> /onboarding`;
    },
    { critical: true },
  );

  await check(
    'S04_onboarding_gate_and_launch',
    'smoke',
    async () => {
      const launch = vis(page.getByRole('button', { name: 'Launch Personal AI OS', exact: true })).first();
      const pillar = (name) => vis(page.getByRole('checkbox', { name, exact: true })).first();
      // The onboarding store pre-selects three focus pillars for new accounts.
      const defaultPillars = ['Academic Excellence', 'Budget Discipline', 'Internship Prep'];
      for (const name of defaultPillars) {
        // Selected pillar cards render the Check icon; unselected cards render an empty circle.
        const selectedIcons = await pillar(name).locator('svg').count();
        if (selectedIcons === 0) {
          throw new Error(`Default pillar "${name}" was not preselected`);
        }
        await pillar(name).click();
      }
      await seeText('Select at least one focus pillar to continue.');
      const disabledBefore = await launch.evaluate(
        (el) => el.disabled === true || el.getAttribute('aria-disabled') === 'true',
      );
      if (!disabledBefore) throw new Error('Launch button should be disabled when no pillar is selected');
      for (const name of ['Academic Excellence', 'Internship Prep', 'Deep Work']) {
        await pillar(name).click();
      }
      await vis(page.getByRole('radio', { name: 'Concise & Analytical', exact: true })).first().click();
      await page.waitForFunction(
        () => {
          const btn = [...document.querySelectorAll('[role="button"]')].find(
            (el) => el.getAttribute('aria-label') === 'Launch Personal AI OS',
          );
          return Boolean(btn) && btn.getAttribute('aria-disabled') !== 'true' && btn.disabled !== true;
        },
        { timeout: 5000 },
      );
      await expectApi(
        'PUT',
        /^\/api\/v1\/users\/me\/settings$/,
        () => launch.click(),
        [200],
      );
      await page.waitForURL((u) => new URL(u).pathname === '/', { timeout: 20000 });
      await waitHomeReady();
      await shot('04-home');
      return 'default pillars preselected; deselecting all disables Launch with inline hint; re-selecting pillars saves onboarding + tone via PUT /users/me/settings';
    },
    { critical: true },
  );

  await check(
    'S05_dashboard_home',
    'smoke',
    async () => {
      await seeText(new RegExp(`Good (Morning|Afternoon|Evening), ${FULL_NAME.split(' ')[0]}`));
      await seeText('AI COMMAND READY');
      await seeText("Today's tasks");
      await seeText('Monthly spend');
      await seeButton(/^Search your OS/);
      await seeButton(/^Notifications/);
      return 'greeting, AI COMMAND READY, quick actions and summary chips visible';
    },
  );

  await check(
    'S06_modules_hub',
    'smoke',
    async () => {
      await clickTab('Modules');
      await page.waitForURL((u) => new URL(u).pathname === '/modules', { timeout: 15000 });
      await seeText('MODULES');
      for (const fullName of [
        'AI Assistant',
        'Personal Finance',
        'Life & Productivity',
        'Study & Education',
        'Career & Growth',
        'Digital Workspace',
        'Automation Engine',
      ]) {
        await seeButton(new RegExp(`^Open ${escapeRegex(fullName)},`));
      }
      await shot('05-modules');
      return 'all 7 module entry points visible on Modules hub';
    },
  );

  await check(
    'S07_tab_navigation_all_tabs',
    'smoke',
    async () => {
      await clickTab('Activity');
      await page.waitForURL((u) => new URL(u).pathname === '/activity', { timeout: 15000 });
      await seeText('Backend-synced history and notifications for your account.');
      await clickTab('Profile');
      await page.waitForURL((u) => new URL(u).pathname === '/profile', { timeout: 15000 });
      await seeText('Identity & Control');
      await clickTab('Assistant');
      await page.waitForURL((u) => new URL(u).pathname === '/assistant', { timeout: 15000 });
      await seeText('AI Command Center');
      await clickTab('Home');
      await page.waitForURL((u) => new URL(u).pathname === '/', { timeout: 15000 });
      await waitHomeReady();
      return 'Home / Assistant / Modules / Activity / Profile tabs route correctly';
    },
  );

  /* ========================== FINANCE =========================== */
  await check('C02_finance_create', 'comprehensive', async () => {
    await openModule('Personal Finance');
    await page.waitForURL((u) => new URL(u).pathname === '/module/finance', { timeout: 15000 });
    await waitBackendSynced();
    await clickButton('Add transaction');
    await seeText('Add transaction');
    await fillPh('e.g. Grocery run', TX_TITLE_1);
    await fillPh('0.00', '42.50');
    await fillPh('e.g. Food & Dining', 'Food & Dining');
    await fillPh('Today', 'Today');
    await expectApi('POST', /^\/api\/v1\/finance\/transactions$/, () => clickSheetAction('Add'), [201]);
    await clickTab('History');
    await seeButton(`Edit ${TX_TITLE_1}`);
    await shot('10-finance-created');
    return `created "${TX_TITLE_1}" via UI; POST /finance/transactions 201`;
  });

  await check('C03_finance_reload_requires_signin_and_persists', 'comprehensive', async () => {
    await reloadExpectSignIn();
    await signInFromWelcome(EMAIL, PASSWORD);
    await openModule('Personal Finance');
    await waitBackendSynced();
    await clickTab('History');
    await seeButton(`Edit ${TX_TITLE_1}`);
    await shot('11-finance-persisted');
    return 'reload lost in-memory web session -> /welcome; re-login restored transaction from backend';
  });

  await check('C04_finance_update', 'comprehensive', async () => {
    await vis(page.getByRole('button', { name: `Edit ${TX_TITLE_1}`, exact: true })).first().click();
    await seeText('Edit transaction');
    await fillPh('e.g. Grocery run', TX_TITLE_2);
    await fillPh('0.00', '55.75');
    await expectApi('PUT', /^\/api\/v1\/finance\/transactions\/[^/]+$/, () => clickSheetAction('Save'), [200]);
    await seeButton(`Edit ${TX_TITLE_2}`);
    await expectNoVisible(page.getByRole('button', { name: `Edit ${TX_TITLE_1}`, exact: true }), {
      context: 'old finance row',
    });
    return `updated to "${TX_TITLE_2}" via UI; PUT 200`;
  });

  await check('C05_finance_delete', 'comprehensive', async () => {
    await clickButton(`Delete ${TX_TITLE_2}`);
    await seeText('Confirm delete');
    await expectApi('DELETE', /^\/api\/v1\/finance\/transactions\/[^/]+$/, () => clickSheetAction('Delete'), [204]);
    await expectNoVisible(page.getByRole('button', { name: `Edit ${TX_TITLE_2}`, exact: true }), {
      context: 'deleted finance row',
    });
    await shot('12-finance-deleted');
    return 'confirmed delete; DELETE 204; row removed from UI';
  });

  await check('C06_finance_tabs_render', 'comprehensive', async () => {
    // Verify each segmented tab renders its distinct content (cards do not expose aria-selected on web).
    await clickTab('Budgets');
    await seeText('No budgets yet. Create a budget to track spending limits.');
    await clickTab('Reports');
    await seeText('Cashflow forecast');
    await seeText('Category breakdown');
    await clickTab('History');
    await seeText('No transactions yet. Add your first transaction to see real history here.');
    await clickTab('Overview');
    await seeText('Spending by category');
    return 'Overview / History / Budgets / Reports segmented tabs each render their own content';
  });

  /* ======================== PRODUCTIVITY ======================== */
  await check('C07_productivity_create', 'comprehensive', async () => {
    await openModule('Life & Productivity');
    await page.waitForURL((u) => new URL(u).pathname === '/module/productivity', { timeout: 15000 });
    await waitBackendSynced();
    await clickTab('Tasks');
    await clickButton('Add item');
    await seeText('Add task');
    await fillPh('Task title', TASK_TITLE_1);
    await fillPh('Today / Tomorrow / Friday', 'Today');
    await fillPh('09:00', '09:00');
    await fillPh('SE-302', 'SE-302');
    await expectApi('POST', /^\/api\/v1\/productivity\/tasks$/, () => clickSheetAction('Add'), [201]);
    await seeButton(`Mark ${TASK_TITLE_1} complete`);
    await shot('20-productivity-created');
    return `created task "${TASK_TITLE_1}"; POST /productivity/tasks 201`;
  });

  await check('C08_productivity_persists_after_reload', 'comprehensive', async () => {
    await reloadAndSignIn(EMAIL, PASSWORD);
    await openModule('Life & Productivity');
    await waitBackendSynced();
    await clickTab('Tasks');
    await seeButton(`Mark ${TASK_TITLE_1} complete`);
    return 'task reloaded from backend after re-login';
  });

  await check('C09_productivity_update_and_complete', 'comprehensive', async () => {
    await vis(page.getByRole('button', { name: `Edit ${TASK_TITLE_1}`, exact: true })).first().click();
    await seeText('Edit task');
    await fillPh('Task title', TASK_TITLE_2);
    await expectApi('PUT', /^\/api\/v1\/productivity\/tasks\/[^/]+$/, () => clickSheetAction('Save'), [200]);
    await seeButton(`Mark ${TASK_TITLE_2} complete`);
    await expectApi(
      'PUT',
      /^\/api\/v1\/productivity\/tasks\/[^/]+$/,
      () => clickButton(`Mark ${TASK_TITLE_2} complete`),
      [200],
    );
    await seeButton(`Mark ${TASK_TITLE_2} incomplete`);
    return `renamed to "${TASK_TITLE_2}" and marked complete (two PUTs, both 200)`;
  });

  await check('C10_global_search_finds_task_and_empty_state', 'comprehensive', async () => {
    // Return to Home from the Productivity module screen.
    await clickButton('Go back');
    await page.waitForURL((u) => new URL(u).pathname === '/modules', { timeout: 15000 });
    await clickTab('Home');
    await page.waitForURL((u) => new URL(u).pathname === '/', { timeout: 15000 });
    await waitHomeReady();
    await clickButton(/^Search your OS/);
    await seeText('GLOBAL SEARCH');
    await fillPh('Search tasks, courses, files, rules…', SEARCH_MISS);
    await page.waitForResponse(
      (r) => {
        try {
          const u = new URL(r.url());
          return u.pathname === '/api/v1/search' && u.searchParams.get('q') === SEARCH_MISS;
        } catch {
          return false;
        }
      },
      { timeout: 15000 },
    );
    await seeText(new RegExp(`No matches for .${escapeRegex(SEARCH_MISS)}.`));
    await fillPh('Search tasks, courses, files, rules…', TASK_TITLE_2);
    await page.waitForResponse(
      (r) => {
        try {
          const u = new URL(r.url());
          return u.pathname === '/api/v1/search' && u.searchParams.get('q') === TASK_TITLE_2;
        } catch {
          return false;
        }
      },
      { timeout: 15000 },
    );
    const resultBtn = vis(page.getByRole('button', { name: new RegExp(`^${escapeRegex(TASK_TITLE_2)},`) })).first();
    await resultBtn.waitFor({ state: 'visible', timeout: 10000 });
    const label = await resultBtn.getAttribute('aria-label');
    await shot('21-global-search');
    await resultBtn.click();
    await page.waitForURL((u) => new URL(u).pathname === '/module/productivity', { timeout: 15000 });
    await seeButton(`Mark ${TASK_TITLE_2} incomplete`);
    return `empty state shown; result "${label}" navigated to /module/productivity`;
  });

  await check('C11_productivity_delete', 'comprehensive', async () => {
    await clickTab('Tasks');
    await clickButton(`Delete ${TASK_TITLE_2}`);
    await seeText('Confirm delete');
    await expectApi('DELETE', /^\/api\/v1\/productivity\/tasks\/[^/]+$/, () => clickSheetAction('Delete'), [204]);
    await expectNoVisible(page.getByRole('button', { name: `Edit ${TASK_TITLE_2}`, exact: true }), {
      context: 'deleted task row',
    });
    await shot('22-productivity-deleted');
    return 'confirmed delete; DELETE 204; task removed from UI';
  });

  /* ============================ STUDY =========================== */
  await check('C12_study_create', 'comprehensive', async () => {
    await openModule('Study & Education');
    await page.waitForURL((u) => new URL(u).pathname === '/module/study', { timeout: 15000 });
    await waitBackendSynced();
    await clickTab('Courses');
    await seeText('No courses yet. Add one to track GPA and schedule.');
    await clickButton('Add');
    await seeText('Add course');
    await fillPh('SE-302', STUDY_CODE);
    await fillPh('Software Architecture & Design', STUDY_TITLE_1);
    await fillPh('3', '3');
    await fillPh('A', 'A');
    await fillPh('Dr. Name', 'Dr. E2E');
    await fillPh('Eng-204', 'E2E-101');
    await expectApi('POST', /^\/api\/v1\/study\/courses$/, () => clickSheetAction('Add'), [201]);
    await seeButton(`Edit ${STUDY_CODE}`);
    await seeText(STUDY_TITLE_1);
    await shot('30-study-created');
    return `created course ${STUDY_CODE}; POST /study/courses 201`;
  });

  await check('C13_study_persists_after_reload', 'comprehensive', async () => {
    await reloadAndSignIn(EMAIL, PASSWORD);
    await openModule('Study & Education');
    await waitBackendSynced();
    await clickTab('Courses');
    await seeButton(`Edit ${STUDY_CODE}`);
    await seeText(STUDY_TITLE_1);
    return 'course reloaded from backend after re-login';
  });

  await check('C14_study_update', 'comprehensive', async () => {
    await clickButton(`Edit ${STUDY_CODE}`);
    await seeText(`Edit ${STUDY_CODE}`);
    await fillPh('Software Architecture & Design', STUDY_TITLE_2);
    await expectApi('PUT', /^\/api\/v1\/study\/courses\/[^/]+$/, () => clickSheetAction('Save'), [200]);
    await seeText(STUDY_TITLE_2);
    await expectNoVisible(page.getByText(STUDY_TITLE_1, { exact: true }), { context: 'old course title' });
    return `course title updated to "${STUDY_TITLE_2}" via UI; PUT 200`;
  });

  await check('C15_study_delete', 'comprehensive', async () => {
    await clickButton(`Delete ${STUDY_CODE}`);
    await seeText('Confirm delete');
    await expectApi('DELETE', /^\/api\/v1\/study\/courses\/[^/]+$/, () => clickSheetAction('Delete'), [204]);
    await expectNoVisible(page.getByRole('button', { name: `Edit ${STUDY_CODE}`, exact: true }), {
      context: 'deleted course row',
    });
    await seeText('No courses yet. Add one to track GPA and schedule.');
    await shot('31-study-deleted');
    return 'confirmed delete; DELETE 204; empty state restored';
  });

  /* ============================ CAREER ========================== */
  await check('C16_career_create', 'comprehensive', async () => {
    await openModule('Career & Growth');
    await page.waitForURL((u) => new URL(u).pathname === '/module/career', { timeout: 15000 });
    await waitBackendSynced();
    await clickTab('Skills');
    await seeText('No skills yet. Add a skill and set proficiency between 0 and 100%.');
    await clickButton('Add skill');
    await seeText('Add skill');
    await fillPh('TypeScript', SKILL_NAME_1);
    await fillPh('82', '82');
    await expectApi('POST', /^\/api\/v1\/career\/skills$/, () => clickSheetAction('Add'), [201]);
    await seeButton(`Edit skill ${SKILL_NAME_1}`);
    await shot('40-career-created');
    return `created skill "${SKILL_NAME_1}"; POST /career/skills 201`;
  });

  await check('C17_career_persists_after_reload', 'comprehensive', async () => {
    await reloadAndSignIn(EMAIL, PASSWORD);
    await openModule('Career & Growth');
    await waitBackendSynced();
    await clickTab('Skills');
    await seeButton(`Edit skill ${SKILL_NAME_1}`);
    return 'skill reloaded from backend after re-login';
  });

  await check('C18_career_update', 'comprehensive', async () => {
    await clickButton(`Edit skill ${SKILL_NAME_1}`);
    await seeText('Edit skill');
    await fillPh('TypeScript', SKILL_NAME_2);
    await fillPh('82', '91');
    await expectApi('PUT', /^\/api\/v1\/career\/skills\/[^/]+$/, () => clickSheetAction('Save'), [200]);
    await seeButton(`Edit skill ${SKILL_NAME_2}`);
    await expectNoVisible(page.getByRole('button', { name: `Edit skill ${SKILL_NAME_1}`, exact: true }), {
      context: 'old skill row',
    });
    return `renamed skill to "${SKILL_NAME_2}" with proficiency 91; PUT 200`;
  });

  await check('C19_career_delete', 'comprehensive', async () => {
    await expectApi('DELETE', /^\/api\/v1\/career\/skills\/[^/]+$/, () => clickButton(`Delete skill ${SKILL_NAME_2}`), [204]);
    await expectNoVisible(page.getByRole('button', { name: `Edit skill ${SKILL_NAME_2}`, exact: true }), {
      context: 'deleted skill row',
    });
    await seeText('No skills yet. Add a skill and set proficiency between 0 and 100%.');
    await shot('41-career-deleted');
    return 'immediate delete (no confirm in UI); DELETE 204; empty state restored';
  });

  /* ========================== WORKSPACE ========================= */
  await check('C20_workspace_create_folder_and_upload', 'comprehensive', async () => {
    await openModule('Digital Workspace');
    await page.waitForURL((u) => new URL(u).pathname === '/module/workspace', { timeout: 15000 });
    await waitBackendSynced();
    await clickTab('Explorer');
    await clickButton('Create folder');
    await seeText('New folder');
    await fillPh('e.g. Fall Semester', FOLDER_NAME);
    await expectApi('POST', /^\/api\/v1\/workspace\/folders$/, () => clickSheetAction('Create folder'), [201]);
    await seeButton(new RegExp(`^${escapeRegex(FOLDER_NAME)} \\(0\\)$`));

    await clickButton('Upload document');
    await seeText('Upload document');
    const chooserPromise = page.waitForEvent('filechooser', { timeout: 10000 });
    await clickButton('Choose file');
    const chooser = await chooserPromise;
    await chooser.setFiles(uploadFixturePath);
    await seeButton('Choose a different file');
    await seeText('e2e-workspace-upload.txt');
    // Picking a file seeds the title from the file name, so set the explicit title afterwards.
    await fillPh('e.g. SE-302 Component Stack', DOC_TITLE_1);
    await expectApi('POST', /^\/api\/v1\/workspace\/documents\/upload$/, () => clickSheetAction('Upload file'), [201]);
    await seeText(`Uploaded "${DOC_TITLE_1}" to your private Workspace storage.`);
    await clickTab('Explorer');
    await seeButton(new RegExp(`^Open ${escapeRegex(DOC_TITLE_1)},`));
    await shot('50-workspace-created');
    return `created folder "${FOLDER_NAME}" and uploaded real file (${uploadFixtureSize} bytes) through document picker`;
  });

  await check('C21_workspace_download_sha256', 'comprehensive', async () => {
    await vis(page.getByRole('button', { name: new RegExp(`^Open ${escapeRegex(DOC_TITLE_1)},`) })).first().click();
    await seeButton('Open / Download file');
    const downloadPromise = page.waitForEvent('download', { timeout: 30000 });
    await clickButton('Open / Download file');
    const download = await downloadPromise;
    const suggested = download.suggestedFilename();
    const target = path.join(DOWNLOADS, `${TS}-${suggested}`);
    await download.saveAs(target);
    const bytes = fs.readFileSync(target);
    downloadedSha = crypto.createHash('sha256').update(bytes).digest('hex');
    if (downloadedSha !== uploadFixtureSha) {
      throw new Error(`SHA-256 mismatch: uploaded=${uploadFixtureSha} downloaded=${downloadedSha}`);
    }
    if (bytes.length !== uploadFixtureSize) {
      throw new Error(`Size mismatch: uploaded=${uploadFixtureSize} downloaded=${bytes.length}`);
    }
    // The sheet exposes its close label on both the backdrop Pressable and the header X button;
    // the header button is rendered last and is the clickable one.
    await clickButton('Close document preview', { which: 'last' });
    await shot('51-workspace-downloaded');
    return `downloaded "${suggested}" (${bytes.length} bytes); SHA-256 matches ${downloadedSha}`;
  });

  await check('C22_workspace_persists_after_reload', 'comprehensive', async () => {
    await reloadAndSignIn(EMAIL, PASSWORD);
    await openModule('Digital Workspace');
    await waitBackendSynced();
    await clickTab('Explorer');
    await seeButton(new RegExp(`^${escapeRegex(FOLDER_NAME)} \\(1\\)$`));
    await seeButton(new RegExp(`^Open ${escapeRegex(DOC_TITLE_1)},`));
    await shot('52-workspace-persisted');
    return 'folder and uploaded document reloaded from backend after re-login';
  });

  await check('C23_workspace_update_metadata', 'comprehensive', async () => {
    await vis(page.getByRole('button', { name: new RegExp(`^Open ${escapeRegex(DOC_TITLE_1)},`) })).first().click();
    await seeButton('Edit metadata');
    await clickButton('Edit metadata');
    await seeText('Edit document details');
    await fillPh('Document title', DOC_TITLE_2);
    await expectApi('PUT', /^\/api\/v1\/workspace\/documents\/[^/]+$/, () => clickSheetAction('Save changes'), [200]);
    // Saving returns to the document preview sheet with the new title.
    await seeText(DOC_TITLE_2);
    await clickButton('Close document preview', { which: 'last' });
    await seeButton(new RegExp(`^Open ${escapeRegex(DOC_TITLE_2)},`));
    await expectNoVisible(page.getByRole('button', { name: new RegExp(`^Open ${escapeRegex(DOC_TITLE_1)},`) }), {
      context: 'old document card',
    });
    return `renamed document to "${DOC_TITLE_2}"; PUT 200`;
  });

  await check('C24_workspace_delete', 'comprehensive', async () => {
    await vis(page.getByRole('button', { name: new RegExp(`^Open ${escapeRegex(DOC_TITLE_2)},`) })).first().click();
    await seeButton('Delete');
    await clickButton('Delete');
    await seeText('Delete document metadata?');
    await expectApi('DELETE', /^\/api\/v1\/workspace\/documents\/[^/]+$/, () => clickSheetAction('Delete metadata'), [204]);
    await expectNoVisible(page.getByRole('button', { name: new RegExp(`^Open ${escapeRegex(DOC_TITLE_2)},`) }), {
      context: 'deleted document card',
    });
    await shot('53-workspace-deleted');
    return 'confirmed delete; DELETE 204; uploaded document removed from UI and backend';
  });

  /* ========================== AUTOMATION ======================== */
  await check('C25_automation_create', 'comprehensive', async () => {
    await openModule('Automation Engine');
    await page.waitForURL((u) => new URL(u).pathname === '/module/automation', { timeout: 15000 });
    await seeText('Active Rule');
    await clickButton('Create automation rule');
    await seeText('Visual Rule Builder');
    await fillPh('e.g. Assignment Deadline Guard', AUTO_NAME_1);
    await clickButton('Select Exam due within 48h');
    await clickButton('Next');
    await clickButton('Select Status != Completed');
    await clickButton('Next');
    await clickButton('Select Create reminder 2h before deadline');
    await expectApi('POST', /^\/api\/v1\/automation\/workflows$/, () => clickButton('Create Rule'), [201]);
    await seeButton(`Edit ${AUTO_NAME_1}`);
    await seeButton(`Delete ${AUTO_NAME_1}`);
    await shot('60-automation-created');
    return `created automation rule "${AUTO_NAME_1}" (3-step builder); POST /automation/workflows 201`;
  });

  await check('C26_automation_persists_after_reload', 'comprehensive', async () => {
    await reloadAndSignIn(EMAIL, PASSWORD);
    await openModule('Automation Engine');
    await seeButton(`Edit ${AUTO_NAME_1}`, { timeout: 20000 });
    await shot('61-automation-persisted');
    return 'automation rule reloaded from backend after re-login';
  });

  await check('C27_automation_update_and_toggle', 'comprehensive', async () => {
    await clickButton(`Edit ${AUTO_NAME_1}`);
    await seeText('Visual Rule Builder');
    const prefilled = await vis(page.getByPlaceholder('e.g. Assignment Deadline Guard', { exact: true })).first().inputValue();
    if (prefilled !== AUTO_NAME_1) throw new Error(`Edit builder was not prefilled (value="${prefilled}")`);
    await fillPh('e.g. Assignment Deadline Guard', AUTO_NAME_2);
    await clickButton('Select Sunday at 18:00');
    await clickButton('Next');
    await clickButton('Next');
    await expectApi('PUT', /^\/api\/v1\/automation\/workflows\/[^/]+$/, () => clickButton('Save Changes'), [200]);
    await seeButton(`Edit ${AUTO_NAME_2}`);
    await expectNoVisible(page.getByRole('button', { name: `Edit ${AUTO_NAME_1}`, exact: true }), {
      context: 'old automation rule',
    });

    const toggle = vis(page.getByRole('switch', { name: `Pause ${AUTO_NAME_2}`, exact: true })).first();
    await toggle.waitFor({ state: 'visible' });
    await expectApi('PUT', /^\/api\/v1\/automation\/workflows\/[^/]+$/, () => toggle.click(), [200]);
    await vis(page.getByRole('switch', { name: `Enable ${AUTO_NAME_2}`, exact: true })).first().waitFor({ state: 'visible' });
    await expectApi(
      'PUT',
      /^\/api\/v1\/automation\/workflows\/[^/]+$/,
      () => vis(page.getByRole('switch', { name: `Enable ${AUTO_NAME_2}`, exact: true })).first().click(),
      [200],
    );
    await vis(page.getByRole('switch', { name: `Pause ${AUTO_NAME_2}`, exact: true })).first().waitFor({ state: 'visible' });
    return `edited rule to "${AUTO_NAME_2}" (trigger changed) and toggled pause/enable via UI; PUTs 200`;
  });

  await check('C28_automation_run_and_history', 'comprehensive', async () => {
    await expectResponse(
      'POST',
      /^\/api\/v1\/automation\/workflows\/[^/]+\/run$/,
      200,
      () => clickButton('Run (Record)'),
    );
    await seeText(/Run recorded on backend/i);
    await clickTab('History');
    await seeText('Execution History');
    await seeText(AUTO_NAME_2);
    await shot('62-automation-history');
    return 'run recorded on backend (POST .../run 200); execution visible in History';
  });

  await check('C29_automation_delete', 'comprehensive', async () => {
    await clickTab('Active');
    await clickButton(`Delete ${AUTO_NAME_2}`);
    await seeText('Delete automation rule?');
    await expectApi('DELETE', /^\/api\/v1\/automation\/workflows\/[^/]+$/, () => clickButton('Delete rule'), [204]);
    await expectNoVisible(page.getByRole('button', { name: `Edit ${AUTO_NAME_2}`, exact: true }), {
      context: 'deleted automation rule',
    });
    await seeText('No rules yet');
    await shot('63-automation-deleted');
    return 'confirmed delete; DELETE 204; Active tab shows empty state';
  });

  /* =========================== ACTIVITY ========================= */
  await check('C30_activity_empty_and_seeded_notification', 'comprehensive', async () => {
    await goTabRoot('Activity', '/activity');
    await seeText('Backend-synced history and notifications for your account.');
    await seeText('No activity yet');
    // Use the Activity screen's exact "Notifications" filter chip; the Home bell is still mounted behind it.
    await clickButton('Notifications');
    await seeText('No notifications');

    apiSession = await apiLogin();
    const seeded = await apiFetch('/notifications', {
      method: 'POST',
      token: apiSession.accessToken,
      body: {
        code: 'E2E_ALERT',
        title: NOTIF_TITLE,
        body: 'Seeded through the authenticated notifications API for real-browser verification.',
        moduleCode: 'finance',
        route: '/module/finance',
        timeLabel: 'Just now',
      },
    });
    if (seeded.status !== 201) throw new Error(`Notification seed failed: HTTP ${seeded.status}`);

    await expectApi(
      'GET',
      /^\/api\/v1\/notifications$/,
      () => clickButton('Refresh activity'),
      [200],
    );
    await seeText(NOTIF_TITLE);
    await shot('70-activity-notification');
    return 'Activity log empty state + notifications empty state verified; seeded real notification shown after Refresh';
  });

  await check('C31_activity_mark_read_unread_dismiss', 'comprehensive', async () => {
    await expectApi(
      'PATCH',
      /^\/api\/v1\/notifications\/[^/]+\/read$/,
      () => clickButton('Mark read'),
      [200],
    );
    await seeButton('Mark unread');
    await expectApi(
      'PATCH',
      /^\/api\/v1\/notifications\/[^/]+\/read$/,
      () => clickButton('Mark unread'),
      [200],
    );
    await seeButton('Mark read');
    await expectApi(
      'DELETE',
      /^\/api\/v1\/notifications\/[^/]+$/,
      () => clickButton('Dismiss'),
      [204],
    );
    await expectNoVisible(page.getByText(NOTIF_TITLE, { exact: true }), { context: 'dismissed notification' });
    await seeText('No notifications');
    await shot('71-activity-dismissed');
    return 'Mark read -> Mark unread -> Dismiss round-tripped through real API (PATCH/PATCH/DELETE)';
  });

  /* ========================== ASSISTANT ========================= */
  await check('C32_assistant_real_thread_and_provider_error', 'comprehensive', async () => {
    await clickTab('Assistant');
    await page.waitForURL((u) => new URL(u).pathname === '/assistant', { timeout: 15000 });
    await seeText('AI Command Center');
    await seeText('Start a real conversation', { timeout: 20000 });
    await expectApi('POST', /^\/api\/v1\/assistant\/threads$/, () => clickButton('New conversation'), [201]);
    const input = vis(page.getByLabel('Assistant message', { exact: true })).first();
    await input.waitFor({ state: 'visible' });
    await input.fill('Hello E2E assistant');
    const respPromise = page.waitForResponse(
      (r) => {
        try {
          return (
            r.request().method() === 'POST' &&
            /^\/api\/v1\/assistant\/threads\/[^/]+\/messages$/.test(new URL(r.url()).pathname)
          );
        } catch {
          return false;
        }
      },
      { timeout: 20000 },
    );
    await clickButton('Send message');
    const resp = await respPromise;
    if (resp.status() !== 503) {
      throw new Error(`Expected real 503 from unconfigured AI provider, got HTTP ${resp.status()}`);
    }
    await seeText(/AI provider is not configured/i);
    await seeText(/No fake AI response was generated/i);
    await seeButton('Retry');
    await shot('80-assistant-provider-error');
    return 'auto-created + new thread via UI (POST 201); send returned real 503 provider error with no fake reply';
  });

  await check('C33_assistant_threads_persist_and_delete', 'comprehensive', async () => {
    await reloadAndSignIn(EMAIL, PASSWORD);
    await clickTab('Assistant');
    await page.waitForURL((u) => new URL(u).pathname === '/assistant', { timeout: 15000 });
    await seeText('AI Command Center');
    await clickButton('Conversations');
    const openThreads = vis(page.getByRole('button', { name: /^Open thread / }));
    await openThreads.first().waitFor({ state: 'visible', timeout: 20000 });
    const before = await openThreads.count();
    if (before < 2) throw new Error(`Expected 2 persisted threads in drawer, found ${before}`);
    const deleteThreads = vis(page.getByRole('button', { name: /^Delete thread / }));
    const delBefore = await deleteThreads.count();
    await expectApi(
      'DELETE',
      /^\/api\/v1\/assistant\/threads\/[^/]+$/,
      () => deleteThreads.first().click(),
      [204],
    );
    await page.waitForFunction(
      (expected) => {
        const visible = (el) => {
          const r = el.getBoundingClientRect();
          const s = getComputedStyle(el);
          return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none';
        };
        return [...document.querySelectorAll('[role="button"]')].filter(
          (el) => visible(el) && /^Delete thread /.test(el.getAttribute('aria-label') || ''),
        ).length === expected;
      },
      delBefore - 1,
      { timeout: 10000 },
    );
    await clickButton('Close threads');
    await shot('81-assistant-threads');
    return `threads persisted after reload (${before} open); DELETE thread 204; drawer now ${delBefore - 1} thread(s)`;
  });

  /* ====================== PROFILE & THEME ======================= */
  await check('C34_profile_account_settings_update', 'comprehensive', async () => {
    await goTabRoot('Profile', '/profile');
    await seeText('Identity & Control');
    await clickButton('Open Account Settings');
    await vis(page.getByPlaceholder('Zain Alam', { exact: true })).first().waitFor({ state: 'visible' });
    await fillPh('Zain Alam', FULL_NAME_UPDATED);
    await expectApi('PATCH', /^\/api\/v1\/users\/me$/, () => clickSheetAction('Save Changes'), [200]);
    await seeText(FULL_NAME_UPDATED);
    return `updated account full name to "${FULL_NAME_UPDATED}" (PATCH /users/me 200)`;
  });

  await check('C35_profile_privacy_and_no_tokens_in_web_storage', 'comprehensive', async () => {
    await clickButton('Open Privacy & Security');
    await seeText('Refresh token storage');
    await seeText(/Memory-only on web/);
    await seeText('Session mode');
    await clickButton('Done');
    const storage = await webStorageSnapshot();
    const sensitive = /(refreshToken|refresh_token|accessToken|access_token|authorization|"password"|Bearer\s)/i;
    const hits = [];
    for (const [storeName, entries] of Object.entries(storage)) {
      for (const [key, value] of Object.entries(entries)) {
        if (sensitive.test(key) || sensitive.test(String(value))) hits.push(`${storeName}:${key}`);
      }
    }
    if (hits.length > 0) throw new Error(`Sensitive token material found in web storage: ${hits.join(', ')}`);
    const keys = Object.values(storage).flatMap((entries) => Object.keys(entries));
    return `privacy sheet confirms memory-only web refresh storage; scanned ${keys.length} localStorage/sessionStorage keys, no token material`;
  });

  await check('C36_profile_ai_and_help_sheets', 'comprehensive', async () => {
    await clickButton('Open AI Preferences');
    await seeText('Auto-confirm low-risk actions');
    await clickButton('Done');
    await clickButton('Open Help & Architecture');
    await seeText('Help & Architecture');
    // The dev-only "Open component gallery" entry is intentionally absent from a production export.
    await seeText('Release');
    await seeText('Architecture');
    await seeText(/7 modules .* Expo \+ React Native/);
    await seeText('Data');
    await clickButton('Done');
    return 'AI Preferences and Help & Architecture sheets open with expected production content and close cleanly';
  });

  await check('C37_theme_toggle_backend_and_persisted_dark', 'comprehensive', async () => {
    await seeText(/Frosted daylight/);
    await expectApi(
      'PUT',
      /^\/api\/v1\/users\/me\/settings$/,
      () => clickTab('Dark'),
      [200],
    );
    await seeText(/Deep Midnight Sapphire/);
    await shot('89-profile-dark');

    await clickTab('Home');
    await page.waitForURL((u) => new URL(u).pathname === '/', { timeout: 15000 });
    await waitHomeReady();
    const darkToggle = vis(page.getByRole('button', { name: 'Switch to light appearance', exact: true })).first();
    await darkToggle.waitFor({ state: 'visible', timeout: 8000 });
    const colorOf = async () => {
      const loc = page.getByText(/AI COMMAND READY/).first();
      return loc.evaluate((el) => getComputedStyle(el).color);
    };
    const darkColor = await colorOf();
    await darkToggle.click();
    await vis(page.getByRole('button', { name: 'Switch to dark appearance', exact: true })).first().waitFor({ state: 'visible' });
    const lightColor = await colorOf();
    if (darkColor === lightColor) throw new Error(`Theme toggle did not change heading color (${darkColor})`);
    await vis(page.getByRole('button', { name: 'Switch to dark appearance', exact: true })).first().click();
    await darkToggle.waitFor({ state: 'visible' });
    await shot('90-home-dark');
    const colorAfterReturn = await colorOf();
    if (colorAfterReturn !== darkColor) throw new Error('Toggling back to dark did not restore heading color');

    // Reload: session is lost (memory-only), theme persists in web storage.
    await reloadExpectSignIn();
    const welcomeDarkToggle = vis(page.getByRole('button', { name: 'Switch to light appearance', exact: true })).first();
    await welcomeDarkToggle.waitFor({ state: 'visible', timeout: 8000 });
    await signInFromWelcome(EMAIL, PASSWORD);
    await vis(page.getByRole('button', { name: 'Switch to light appearance', exact: true })).first().waitFor({ state: 'visible' });
    await shot('91-home-dark-after-reload');
    await clickTab('Profile');
    await page.waitForURL((u) => new URL(u).pathname === '/profile', { timeout: 15000 });
    await seeText(FULL_NAME_UPDATED);
    await seeText(/Deep Midnight Sapphire/);
    return `heading color ${darkColor} <-> ${lightColor} toggled via header control; dark theme + updated full name persisted across reload and re-login`;
  });

  await check('S38_logout_redirects_and_protects_routes', 'smoke', async () => {
    await clickButton('Sign Out');
    await page.waitForURL((u) => new URL(u).pathname === '/welcome', { timeout: 20000 });
    await seeButton('Create Account');
    await page.goto(`${BASE_WEB}/module/workspace`, { waitUntil: 'domcontentloaded' });
    await page.waitForURL((u) => new URL(u).pathname === '/welcome', { timeout: 20000 });
    await seeButton('Sign In');
    await shot('92-logged-out');
    return 'Sign Out returned to /welcome; protected /module/workspace redirected to /welcome';
  });

  await check(
    'C39_login_invalid_credentials_then_success',
    'smoke',
    async () => {
      await clickButton('Sign In');
      await page.waitForURL((u) => new URL(u).pathname === '/login', { timeout: 15000 });
      await fillPh('you@example.com', EMAIL);
      await fillPh('Your password', 'WrongPass!123');
      await expectResponse('POST', /^\/api\/v1\/auth\/login$/, 401, () => clickButton('Sign In'));
      await seeText(/Invalid email or password/i);
      await fillPh('Your password', PASSWORD);
      await expectResponse('POST', /^\/api\/v1\/auth\/login$/, 200, () => clickButton('Sign In'));
      await page.waitForURL((u) => new URL(u).pathname === '/', { timeout: 25000 });
      await waitHomeReady();
      return 'wrong password shows real 401 error in UI; correct password signs in to Home';
    },
    { critical: true },
  );

  await check('C40_responsive_mobile_and_tablet', 'comprehensive', async () => {
    const overflow = () =>
      page.evaluate(() => {
        const width = window.innerWidth;
        const docWidth = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth);
        return { width, docWidth, overflow: docWidth > width + 2 };
      });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(600);
    await waitHomeReady();
    const homeMobile = await overflow();
    if (homeMobile.overflow) throw new Error(`Mobile Home horizontal overflow: ${JSON.stringify(homeMobile)}`);
    for (const tab of ['Home', 'Assistant', 'Modules', 'Activity', 'Profile']) {
      await vis(page.getByRole('tab', { name: tab, exact: true })).first().waitFor({ state: 'visible' });
    }
    await shot('93-mobile-home');
    await clickTab('Modules');
    await page.waitForURL((u) => new URL(u).pathname === '/modules', { timeout: 15000 });
    const modulesMobile = await overflow();
    if (modulesMobile.overflow) throw new Error(`Mobile Modules horizontal overflow: ${JSON.stringify(modulesMobile)}`);
    await shot('94-mobile-modules');
    await vis(page.getByRole('button', { name: /^Open Personal Finance,/ })).first().click();
    await page.waitForURL((u) => new URL(u).pathname === '/module/finance', { timeout: 15000 });
    await waitBackendSynced();
    await seeButton('Add transaction');
    const financeMobile = await overflow();
    if (financeMobile.overflow) throw new Error(`Mobile Finance horizontal overflow: ${JSON.stringify(financeMobile)}`);
    await shot('95-mobile-finance');
    await clickButton('Go back');
    await page.waitForURL((u) => new URL(u).pathname === '/modules', { timeout: 15000 });
    await page.setViewportSize({ width: 820, height: 1180 });
    await page.waitForTimeout(500);
    await clickTab('Home');
    await page.waitForURL((u) => new URL(u).pathname === '/', { timeout: 15000 });
    await waitHomeReady();
    const tablet = await overflow();
    if (tablet.overflow) throw new Error(`Tablet Home horizontal overflow: ${JSON.stringify(tablet)}`);
    await shot('96-tablet-home');
    await page.setViewportSize({ width: 1366, height: 900 });
    await page.waitForTimeout(300);
    return `390x844 Home/Modules/Finance and 820x1180 Home render without horizontal overflow and tabs stay usable`;
  });

  await check('S41_console_and_network_audit', 'smoke', async () => {
    const isExpectedConsole = (entry) => {
      const loc = entry.locationUrl || '';
      if (/\/api\/v1\/auth\/login$/.test(loc) && /\b401\b/.test(entry.text)) return 'expected 401 invalid-credentials probe';
      if (/\/api\/v1\/assistant\/threads\/[^/]+\/messages$/.test(loc) && /\b503\b/.test(entry.text)) {
        return 'expected 503 AI provider not configured';
      }
      return null;
    };
    const expectedConsole = [];
    const unexpectedConsole = [];
    for (const entry of consoleErrors) {
      const reason = isExpectedConsole(entry);
      if (reason) expectedConsole.push({ ...entry, expectedReason: reason });
      else unexpectedConsole.push(entry);
    }
    const fatalRequestFailures = requestFailures.filter((f) => !/ERR_ABORTED/i.test(f.failure));
    const abortedRequests = requestFailures.filter((f) => /ERR_ABORTED/i.test(f.failure));
    const unexpectedApiErrors = apiErrors.filter((e) => {
      if (e.method === 'POST' && e.path === '/api/v1/auth/login' && e.status === 401) return false;
      if (e.method === 'POST' && /^\/api\/v1\/assistant\/threads\/[^/]+\/messages$/.test(e.path) && e.status === 503) return false;
      return true;
    });
    const summary =
      `consoleErrors=${consoleErrors.length} (expected=${expectedConsole.length}, unexpected=${unexpectedConsole.length}), ` +
      `pageErrors=${pageErrors.length}, requestFailed=${requestFailures.length} (aborted=${abortedRequests.length}, fatal=${fatalRequestFailures.length}), ` +
      `apiErrors=${apiErrors.length} (unexpected=${unexpectedApiErrors.length}), consoleWarnings=${consoleWarnings.length}`;
    if (unexpectedConsole.length || pageErrors.length || fatalRequestFailures.length || unexpectedApiErrors.length) {
      throw new Error(
        `${summary}\nunexpectedConsole=${JSON.stringify(unexpectedConsole)}\npageErrors=${JSON.stringify(pageErrors)}\n` +
          `fatalRequestFailures=${JSON.stringify(fatalRequestFailures)}\nunexpectedApiErrors=${JSON.stringify(unexpectedApiErrors)}`,
      );
    }
    return summary;
  });
}

/* ------------------------------------------------------------------ */
/* Run + evidence output                                              */
/* ------------------------------------------------------------------ */
let fatalError = null;
try {
  await main();
} catch (error) {
  fatalError = error;
  log('FATAL', error && error.stack ? error.stack : error);
} finally {
  try {
    if (apiSession?.refreshToken) {
      await apiFetch('/auth/logout', {
        method: 'POST',
        token: apiSession.accessToken,
        body: { refreshToken: apiSession.refreshToken },
      }).catch(() => {});
    }
  } catch {}
  let savedTrace = null;
  try {
    if (context) {
      const failed = results.some((r) => !r.ok) || Boolean(fatalError);
      if (failed) {
        savedTrace = path.join(OUT, 'trace.zip');
        await context.tracing.stop({ path: savedTrace });
      } else {
        await context.tracing.stop();
      }
    }
  } catch {}
  try {
    await context?.close();
  } catch {}
  try {
    await browser?.close();
  } catch {}

  const isExpectedConsoleForReport = (entry) => {
    const loc = entry.locationUrl || '';
    if (/\/api\/v1\/auth\/login$/.test(loc) && /\b401\b/.test(entry.text)) return 'expected 401 invalid-credentials probe';
    if (/\/api\/v1\/assistant\/threads\/[^/]+\/messages$/.test(loc) && /\b503\b/.test(entry.text)) {
      return 'expected 503 AI provider not configured';
    }
    return null;
  };
  const consoleClassified = consoleErrors.map((entry) => ({
    ...entry,
    expected: isExpectedConsoleForReport(entry) || null,
  }));
  const smoke = results.filter((r) => r.suite === 'smoke');
  const comprehensive = results.filter((r) => r.suite === 'comprehensive');
  const failed = results.filter((r) => !r.ok);
  const summary = {
    commit,
    webUrl: BASE_WEB,
    apiUrl: BASE_API,
    startedAt: new Date(TS).toISOString(),
    finishedAt: new Date().toISOString(),
    user: EMAIL,
    browser: 'Chrome (Playwright channel=chrome, headless)',
    total: results.length,
    passed: results.length - failed.length,
    failed: failed.length,
    smoke: { total: smoke.length, passed: smoke.filter((r) => r.ok).length, failed: smoke.filter((r) => !r.ok).length },
    comprehensive: {
      total: comprehensive.length,
      passed: comprehensive.filter((r) => r.ok).length,
      failed: comprehensive.filter((r) => !r.ok).length,
    },
    fatalError: fatalError ? String(fatalError.message || fatalError) : null,
    uploadFixtureSha256: uploadFixtureSha,
    downloadedSha256: downloadedSha || null,
    consoleErrors: consoleClassified,
    consoleWarnings,
    pageErrors,
    requestFailures,
    apiErrors,
    screenshots,
    trace: savedTrace,
    checks: results,
  };
  fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(summary, null, 2));
  fs.writeFileSync(
    path.join(OUT, 'console-errors.txt'),
    consoleClassified.map((e) => `[${e.check}] [${e.expected ? 'EXPECTED' : 'UNEXPECTED'}] ${e.text} (${e.locationUrl || 'no-url'})`).join('\n'),
  );
  fs.writeFileSync(path.join(OUT, 'network-errors.txt'), JSON.stringify({ apiErrors, requestFailures }, null, 2));
  log(`Results written to ${path.join(OUT, 'results.json')}`);
  log(`SMOKE pass=${summary.smoke.passed} fail=${summary.smoke.failed} total=${summary.smoke.total}`);
  log(`COMPREHENSIVE pass=${summary.comprehensive.passed} fail=${summary.comprehensive.failed} total=${summary.comprehensive.total}`);
  log(`TOTAL pass=${summary.passed} fail=${summary.failed} total=${summary.total}`);
  if (summary.consoleErrors.length) {
    log('Console errors:');
    for (const e of consoleClassified) {
      log(`  [${e.expected ? 'expected' : 'UNEXPECTED'}] (${e.check}) ${e.text} ${e.locationUrl || ''}`);
    }
  }
  if (failed.length) {
    log('Failed checks:');
    for (const f of failed) log(`  - ${f.id}: ${f.detail}`);
  }
  if (summary.fatalError) log(`FATAL: ${summary.fatalError}`);
  process.exitCode = failed.length || fatalError ? 1 : 0;
}
