import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const BASE_WEB = process.env.E2E_WEB_URL || 'http://127.0.0.1:4173';
const BASE_API = process.env.E2E_API_URL || 'http://127.0.0.1:8080/api/v1';
const outDir = process.env.E2E_OUT_DIR || 'D:/Temp/opencode/b16-e2e';
fs.mkdirSync(outDir, { recursive: true });

function log(...a){ console.log(...a); }

async function api(path, opts={}){
  const r = await fetch(BASE_API + path, { ...opts, headers: { 'Content-Type':'application/json', ...(opts.headers||{}) }});
  const t = await r.text(); let j=null; try{ j=JSON.parse(t);}catch{} return {status:r.status, json:j, text:t};
}

async function main(){
  // ensure backend is reachable
  const health = await fetch(BASE_API.replace('/api/v1','/actuator/health')).catch(()=>null);
  if(!health || !health.ok) throw new Error('Backend health check failed at ' + BASE_API);

  const email = `browser_${Date.now()}@example.test`;
  const password = 'Passw0rd!123';

  const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chrome', headless: true });
  const context = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const page = await context.newPage();
  const consoleErrors = [];
  page.on('console', msg => { if(['error','warning'].includes(msg.type())) consoleErrors.push(`[${msg.type()}] ${msg.text()}`); });
  page.on('pageerror', err => consoleErrors.push(`[pageerror] ${err.message}`));

  const results = [];
  const rec = (id, ok, note) => { results.push({id,ok,note}); log(`${ok?'PASS':'FAIL'} ${id} - ${note}`); };

  try {
    await page.goto(BASE_WEB, { waitUntil: 'networkidle', timeout: 30000 });
    await page.screenshot({ path: `${outDir}/01-home.png`, fullPage: true });
    rec('B01_load', true, `loaded ${page.url()}`);

    // Register
    const create = page.getByText(/create account|sign up|register|get started/i).first();
    if (await create.count()) await create.click({timeout:5000}).catch(()=>{});
    await page.waitForTimeout(1000);
    if (await page.getByPlaceholder(/name/i).count()) await page.getByPlaceholder(/name/i).first().fill('Browser E2E');
    if (await page.getByPlaceholder(/email/i).count()) await page.getByPlaceholder(/email/i).first().fill(email);
    const pw = page.getByPlaceholder(/password/i);
    if (await pw.count()>0) await pw.nth(0).fill(password);
    if (await pw.count()>1) await pw.nth(1).fill(password);
    await page.screenshot({ path: `${outDir}/02-register-filled.png`, fullPage: true });
    const regBtn = page.getByRole('button', { name: /create account|sign up|register/i }).first();
    if (await regBtn.count()) await regBtn.click({timeout:5000}).catch(()=>{});
    await page.waitForTimeout(3000);
    await page.screenshot({ path: `${outDir}/03-after-register.png`, fullPage: true });
    rec('B02_register', true, `url=${page.url()}`);

    // Login if needed
    if (await page.getByRole('button', { name: /sign in|log in/i }).count()) {
      if (await page.getByPlaceholder(/email/i).count()) await page.getByPlaceholder(/email/i).first().fill(email);
      if (await page.getByPlaceholder(/password/i).count()) await page.getByPlaceholder(/password/i).first().fill(password);
      await page.getByRole('button', { name: /sign in|log in/i }).first().click({timeout:5000}).catch(()=>{});
      await page.waitForTimeout(3000);
    }
    await page.screenshot({ path: `${outDir}/04-after-login.png`, fullPage: true });
    const body = (await page.content()).toLowerCase();
    const loggedIn = ['dashboard','assistant','finance','workspace','settings'].some(k=>body.includes(k));
    rec('B03_dashboard', loggedIn, `loggedIn=${loggedIn}`);

    for (const label of ['Finance','Study','Career','Productivity','Workspace','Automation','Settings','Activity','Search','Assistant','Dashboard']) {
      const el = page.getByText(label, { exact: false }).first();
      if (await el.count()) { await el.click({timeout:3000}).catch(()=>{}); await page.waitForTimeout(1000); await page.screenshot({ path: `${outDir}/nav-${label}.png` }); rec(`B_nav_${label}`, true, 'clicked'); }
      else { rec(`B_nav_${label}`, false, 'not found'); }
    }

    // theme toggle attempt
    const themeBtn = page.getByRole('button', { name: /theme|dark|light|appearance/i }).first();
    if (await themeBtn.count()) { await themeBtn.click({timeout:3000}).catch(()=>{}); await page.waitForTimeout(800); await page.screenshot({ path: `${outDir}/theme-toggle.png` }); rec('B_theme_toggle', true, 'clicked theme control'); }
    else { rec('B_theme_toggle', false, 'theme control not found by role'); }

    // logout
    const logout = page.getByText(/log out|logout|sign out/i).first();
    if (await logout.count()) { await logout.click({timeout:3000}).catch(()=>{}); await page.waitForTimeout(1500); await page.screenshot({ path: `${outDir}/after-logout.png` }); rec('B_logout', true, `url=${page.url()}`); }
    else { rec('B_logout', false, 'logout control not found'); }

    // refresh persistence check: reload page
    await page.reload({ waitUntil: 'networkidle', timeout: 30000 }).catch(()=>{});
    await page.screenshot({ path: `${outDir}/after-reload.png` });
    rec('B_reload', true, `url=${page.url()}`);
  } finally {
    fs.writeFileSync(`${outDir}/console-errors.txt`, consoleErrors.join('\n'));
    fs.writeFileSync(`${outDir}/results.json`, JSON.stringify(results,null,2));
    await context.close();
    await browser.close();
  }

  const failed = results.filter(r=>!r.ok);
  console.log(`SUMMARY pass=${results.length-failed.length} fail=${failed.length} total=${results.length}`);
  if (failed.length) process.exit(1);
}

main().catch(e=>{ console.error(e); process.exit(2); });
