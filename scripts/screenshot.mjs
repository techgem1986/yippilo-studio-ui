#!/usr/bin/env node
/**
 * Dev-only helper: boots headless Chrome over CDP, signs into the local demo workspace,
 * and captures a PNG of each prototype route.
 *
 *   node scripts/screenshot.mjs [baseUrl] [outDir]
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { delimiter, join } from 'node:path';

const BASE = process.argv[2] ?? 'http://localhost:3000';
const OUT = process.argv[3] ?? './.screenshots';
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
const PORT = 9333;

const ROUTES = [
  ['login', '/'],
  ['dashboard', '/'],
  ['providers', '/providers'],
  ['series', '/series'],
  ['scripts', '/scripts'],
  ['videos', '/videos'],
  ['editor', '/editor'],
  ['platforms', '/platforms'],
  ['calendar', '/calendar'],
  ['automation', '/automation'],
  ['billing', '/billing'],
  ['analytics', '/analytics'],
  ['settings', '/settings'],
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const chrome = spawn(CHROME, [
  '--headless=new',
  `--remote-debugging-port=${PORT}`,
  '--user-data-dir=/tmp/yippilo-studio-ui-chrome-profile',
  '--window-size=1600,1000',
  '--hide-scrollbars',
  '--no-first-run',
  '--disable-gpu',
  'about:blank',
]);

async function cdpTarget() {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      const targets = await res.json();
      const page = targets.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch {
      /* not up yet */
    }
    await sleep(250);
  }
  throw new Error('Chrome DevTools endpoint never came up');
}

async function main() {
  const wsUrl = await cdpTarget();
  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', () => resolve());
    ws.addEventListener('error', reject);
  });

  let id = 0;
  const pending = new Map();
  ws.addEventListener('message', (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
    }
  });
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const msgId = ++id;
      pending.set(msgId, { resolve, reject });
      ws.send(JSON.stringify({ id: msgId, method, params }));
    });

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false });

  mkdirSync(OUT, { recursive: true });

  // 1) unauthenticated screenshot of the login screen
  await send('Page.navigate', { url: `${BASE}/` });
  await sleep(1800);
  const login = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(`${OUT}/00-login.png`, Buffer.from(login.data, 'base64'));

  // 2) sign in (sessionStorage flag) then walk every route
  await send('Runtime.evaluate', { expression: "sessionStorage.setItem('yippilo-studio-ui.authed','1')" });

  for (const [name, route] of ROUTES.slice(1)) {
    await send('Page.navigate', { url: `${BASE}${route}` });
    await sleep(1600);
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(`${OUT}/${String(ROUTES.findIndex(([n]) => n === name)).padStart(2, '0')}-${name}.png`, Buffer.from(shot.data, 'base64'));
    // surface runtime errors in the console log
    const err = await send('Runtime.evaluate', { expression: 'document.querySelector("#root")?.innerText?.length ?? 0', returnByValue: true });
    console.log(`${route.padEnd(14)} rendered ${err.result.value} chars`);
  }

  ws.close();
}

main()
  .catch((err) => {
    console.error('screenshot failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => chrome.kill('SIGTERM'));
