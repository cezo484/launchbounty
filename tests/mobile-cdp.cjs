/* LaunchBounty mobile-viewport test — pure Node, no dependencies.
   Drives the cached Chromium via CDP at phone widths (360 and 390).
   Run: node tests/mobile-cdp.cjs
   Checks horizontal overflow on every main route and saves screenshots
   to /tmp/launchbounty-shots-mobile/. */
'use strict';
const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const PORT = 8124;
const SHOTS = '/tmp/launchbounty-shots-mobile';
const CHROME = process.env.CHROME_BIN ||
  path.join(process.env.HOME, '.cache/ms-playwright/chromium-1255/chrome-linux64/chrome');

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: !!ok, detail: detail || '' });
  console.log((ok ? 'PASS' : 'FAIL') + '  ' + name + (detail ? ' — ' + detail : ''));
}

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(req.url.split('?')[0]);
  const file = path.join(ROOT, p === '/' ? 'index.html' : p);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404); res.end('not found'); return;
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }
async function getJson(url) { const r = await fetch(url); return r.json(); }

let ws; let msgId = 0; const pending = new Map();
const consoleMsgs = [];
function send(method, params) {
  return new Promise((resolve, reject) => {
    const id = ++msgId;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params: params || {} }));
  });
}
async function evalJs(expression) {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error('page JS error: ' + JSON.stringify(r.exceptionDetails).slice(0, 400));
  return r.result ? r.result.value : undefined;
}
async function shot(name) {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  fs.mkdirSync(SHOTS, { recursive: true });
  fs.writeFileSync(path.join(SHOTS, name + '.png'), Buffer.from(r.data, 'base64'));
}

const ROUTES = [
  ['home', '#/'],
  ['programs', '#/programs'],
  ['program-safesend', '#/program/safesend'],
  ['program-shore', '#/program/shore'],
  ['dupshield', '#/dupshield'],
  ['submit', '#/submit'],
  ['court', '#/court'],
  ['case', '#/case/LB-C-001'],
  ['leaderboard', '#/leaderboard'],
  ['how', '#/how'],
];

async function runWidth(width) {
  const chrome = spawn(CHROME, [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
    '--remote-debugging-port=9224', '--window-size=' + width + ',844', 'about:blank',
  ], { stdio: 'ignore' });
  try {
    let targets = null;
    for (let i = 0; i < 30; i++) {
      await sleep(500);
      try { targets = await getJson('http://127.0.0.1:9224/json/list'); break; } catch (e) { /* retry */ }
    }
    if (!targets) throw new Error('devtools endpoint never came up');
    const page = targets.find((t) => t.type === 'page');
    ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id && pending.has(m.id)) { pending.get(m.id).resolve(m.result); pending.delete(m.id); }
      if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
        consoleMsgs.push(m.params.type + ': ' + (m.params.args || []).map((a) => a.value || a.description || '').join(' '));
      }
      if (m.method === 'Runtime.exceptionThrown') {
        consoleMsgs.push('EXCEPTION: ' + JSON.stringify(m.params.exceptionDetails).slice(0, 300));
      }
    };
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride', {
      width, height: 844, deviceScaleFactor: 2, mobile: true,
    });
    await send('Page.navigate', { url: 'http://127.0.0.1:' + PORT + '/' });
    await sleep(2500);
    check(width + 'px: viewport meta present', await evalJs('!!document.querySelector("meta[name=viewport]")'));
    for (const [name, hash] of ROUTES) {
      await evalJs('location.hash="' + hash + '"');
      await sleep(900);
      const m = await evalJs('({sw: document.documentElement.scrollWidth, iw: window.innerWidth, sh: document.documentElement.scrollHeight})');
      // strict: the viewport itself must not grow past the emulated width
      const ok = m.sw <= width + 1 && m.iw <= width + 1;
      check(width + 'px: no horizontal overflow on ' + name, ok, 'scrollWidth=' + m.sw + ' innerWidth=' + m.iw + ' (emulated ' + width + ')');
      // find widest overflowing element for diagnosis
      if (!ok) {
        const wide = await evalJs('(()=>{const els=[...document.querySelectorAll("body *")].filter(e=>e.getBoundingClientRect().right > window.innerWidth + 1); return els.slice(0,5).map(e=>e.tagName+"."+(e.className&&e.className.baseVal===undefined?String(e.className).split(" ")[0]:"")+" right="+Math.round(e.getBoundingClientRect().right)).join(" | ")})()');
        console.log('   overflowing: ' + wide);
      }
      await shot(width + '-' + name);
    }
    const realErrors = consoleMsgs.filter((m) => !/favicon/i.test(m));
    check(width + 'px: no page JS errors', realErrors.length === 0, realErrors.slice(0, 3).join(' | ') || 'clean');
  } finally {
    try { ws && ws.close(); } catch (e) {}
    chrome.kill('SIGKILL');
  }
}

async function main() {
  await new Promise((res) => server.listen(PORT, '127.0.0.1', res));
  await runWidth(390);
  await runWidth(360);
  server.close();
  const failed = results.filter((r) => !r.ok);
  console.log('\n' + (results.length - failed.length) + '/' + results.length + ' mobile checks passed.');
  if (failed.length) { console.log('FAILED: ' + failed.map((f) => f.name).join(', ')); process.exitCode = 1; }
}

main().catch((e) => { console.error('MOBILE TEST CRASH: ' + (e && e.stack || e)); process.exitCode = 2; });
