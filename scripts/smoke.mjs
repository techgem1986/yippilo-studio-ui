#!/usr/bin/env node
/** Dev smoke test: drives real clicks through CDP and asserts the UI reacts. */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { delimiter, join } from 'node:path';

const BASE = process.argv[2] ?? 'http://localhost:3000';
const resolveExecutable = (candidate) => {
  if (!candidate) return undefined;
  if (existsSync(candidate)) return candidate;
  for (const dir of (process.env.PATH ?? '').split(delimiter)) {
    const resolved = join(dir, candidate);
    if (existsSync(resolved)) return resolved;
  }
  return undefined;
};
const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  process.env.LOCALAPPDATA ? join(process.env.LOCALAPPDATA, 'Google', 'Chrome', 'Application', 'chrome.exe') : undefined,
  process.env.PROGRAMFILES ? join(process.env.PROGRAMFILES, 'Google', 'Chrome', 'Application', 'chrome.exe') : undefined,
  process.env['PROGRAMFILES(X86)'] ? join(process.env['PROGRAMFILES(X86)'], 'Google', 'Chrome', 'Application', 'chrome.exe') : undefined,
  'google-chrome',
  'chromium',
  'chromium-browser',
  'chrome',
  'chrome.exe',
  'chromium.exe',
];
const CHROME = CHROME_CANDIDATES.map(resolveExecutable).find(Boolean);
if (!CHROME) {
  throw new Error('Chrome/Chromium not found. Install it or set CHROME_PATH to its executable.');
}
const PORT = 9344;
const PROFILE = `/tmp/yippilo-studio-ui-smoke-${process.pid}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`, '--window-size=1600,1000', '--no-first-run', '--disable-gpu', 'about:blank']);

async function wsUrl() {
  for (let i = 0; i < 40; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch {}
    await sleep(250);
  }
  throw new Error('no CDP target');
}

const ws = new WebSocket(await wsUrl());
await new Promise((res) => ws.addEventListener('open', res));
let id = 0;
const pending = new Map();
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) {
    const { resolve, reject } = pending.get(m.id);
    pending.delete(m.id);
    m.error ? reject(new Error(m.error.message)) : resolve(m.result);
  }
});
const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const i = ++id;
    pending.set(i, { resolve, reject });
    ws.send(JSON.stringify({ id: i, method, params }));
  });
const evaluate = async (expression) => {
  const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (res.exceptionDetails) throw new Error(res.exceptionDetails.text ?? 'eval error');
  return res.result.value;
};
const clickByText = (text) =>
  evaluate(`(() => {
    const el = [...document.querySelectorAll('button')].find((b) => b.textContent && b.textContent.includes(${JSON.stringify(text)}));
    if (!el) return 'missing';
    el.click();
    return 'clicked';
  })()`);

await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false });

let failures = 0;
const check = (label, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures++;
};

/* ---------- 1. login screen -> sign in ---------- */
await send('Page.navigate', { url: `${BASE}/` });
await sleep(500);
await evaluate("sessionStorage.removeItem('yippilo-studio-ui.authed'); localStorage.removeItem('yippilo-studio-ui.theme')");
await send('Page.navigate', { url: `${BASE}/` });
await sleep(1800);
check('login screen renders', (await evaluate('document.body.innerText')).includes('Sign in to your workspace'));
await clickByText('Sign in');
await sleep(1200);
check('dashboard greeting', (await evaluate('document.body.innerText')).includes('Welcome back'));

/* ---------- 2. editor: click Render, watch the job finish ---------- */
await send('Page.navigate', { url: `${BASE}/editor` });
await sleep(1600);
const clicked = await clickByText('Render video');
check('render button clickable', clicked === 'clicked', clicked);
await sleep(1400);
const during = await evaluate('document.body.innerText');
check('render shows progress state', /Rendering · \d+%/.test(during), (during.match(/Rendering · \d+%/) ?? ['no match'])[0]);
await sleep(7000);
let after = '';
for (let i = 0; i < 24 && !(after.includes('v3') && after.includes('Download MP4')); i++) {
  await sleep(700);
  after = await evaluate('document.body.innerText');
}
check('render completes (v3 SUCCEEDED)', after.includes('v3') && after.includes('SUCCEEDED'), 'render history grows');
check('download available', after.includes('Download MP4'));

/* ---------- 2b. schedule publishing from the editor ---------- */
await clickByText('Schedule publishing');
await sleep(700);
check('publish modal lists destinations', (await evaluate('document.body.innerText')).toLowerCase().includes('destinations'));
await clickByText('Yippilo Studio Page');
await sleep(300);
await clickByText('Create publishing job');
await sleep(900);
check('publishing jobs created', /publishing jobs? created/.test(await evaluate('document.body.innerText')));

/* ---------- 3. social accounts: onboard a platform through the consent modal ---------- */
await send('Page.navigate', { url: `${BASE}/platforms` });
await sleep(1500);
const rowsBefore = await evaluate("document.querySelectorAll('table tbody tr').length");
const platformPage = (await evaluate('document.body.innerText')).toLowerCase();
check('platform onboarding cards render', platformPage.includes('connected accounts') && platformPage.includes('media delivery'));
check('readiness panel shows a ready destination', platformPage.includes('ready'));
await clickByText('Add another account');
await sleep(700);
const consent = await evaluate('document.body.innerText');
check('consent screen lists scopes', consent.includes('youtube.upload') && consent.includes('Authorize with Google'));
await evaluate("(() => { const i = document.querySelector('input'); if (i) { const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; setter.call(i, 'Yippilo Studio'); i.dispatchEvent(new Event('input', { bubbles: true })); } })()");
await clickByText('Authorize with Google');
await sleep(1600);
check('oauth completes', (await evaluate('document.body.innerText')).includes('account connected'));
await clickByText('Done');
await sleep(700);
check('second account added', (await evaluate("document.querySelectorAll('table tbody tr').length")) === rowsBefore + 1, 'FR-SOC-011 multi-account');
// reconnect an expired token (the seeded Yippilo Studio Lab page)
await clickByText('Reconnect');
await sleep(1200);
check('expired token reconnected', /refreshed|reconnected/.test(await evaluate('document.body.innerText')));

/* ---------- 4. providers: open drawer + validate ---------- */
await send('Page.navigate', { url: `${BASE}/providers` });
await sleep(1500);
await clickByText('Google Gemini');
await sleep(700);
const drawer = (await evaluate('document.body.innerText')).toLowerCase();
check('provider drawer opens', drawer.includes('credentials') && drawer.includes('models ('), 'drawer visible');
check('secrets masked', drawer.includes('aiza••') && !/aiza[a-z0-9]{10,}/.test(drawer));
await clickByText('Validate');
await sleep(1500);
check('credential validation toast', (await evaluate('document.body.innerText')).includes('Credential valid'));

/* ---------- 4. scripts: generate a hook ---------- */
await send('Page.navigate', { url: `${BASE}/scripts` });
await sleep(1500);
await clickByText('Generate hook');
await sleep(1200);
const scriptText = await evaluate("document.querySelector('textarea')?.value ?? ''");
check('hook generation applied', scriptText.includes('Nobody noticed the flip'));

/* ---------- 5. calendar: approve an approval-queue item ---------- */
await send('Page.navigate', { url: `${BASE}/calendar` });
await sleep(1500);
await clickByText('Approval queue');
await sleep(600);
const queue = await evaluate('document.body.innerText');
check('approval queue lists pending jobs', queue.includes('PENDING'));
await clickByText('Approve');
await sleep(1200);
check('approval toast', (await evaluate('document.body.innerText')).includes('approved'));

/* ---------- 6. theme toggle ---------- */
await send('Page.navigate', { url: `${BASE}/settings` });
await sleep(1300);
await evaluate("document.querySelector('button[role=switch][aria-label=\"Toggle theme\"]')?.click()");
await sleep(400);
check('light theme applied', (await evaluate('document.documentElement.dataset.theme')) === 'light');
await evaluate("document.querySelector('button[role=switch][aria-label=\"Toggle theme\"]')?.click()");

console.log(`\n${failures === 0 ? 'All smoke checks passed' : `${failures} check(s) failed`}`);
ws.close();
chrome.kill('SIGTERM');
process.exit(failures === 0 ? 0 : 1);
