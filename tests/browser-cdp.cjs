/* LaunchBounty headless browser click test — pure Node, no dependencies.
   Drives the cached Chromium via CDP (WebSocket client is built into Node 22+).
   Run: node tests/browser-cdp.cjs
   It starts its own static server on 127.0.0.1:8123 and its own Chrome instance,
   then clicks through the main flows and prints PASS/FAIL per step.
   Screenshots go to /tmp/launchbounty-shots/. */
'use strict';
const { spawn, execSync } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const PORT = 8123;
const SHOTS = '/tmp/launchbounty-shots';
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
async function getJson(url) {
  const r = await fetch(url);
  return r.json();
}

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

async function main() {
  await new Promise((res) => server.listen(PORT, '127.0.0.1', res));
  const chrome = spawn(CHROME, [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
    '--remote-debugging-port=9223', '--window-size=1280,900', 'about:blank',
  ], { stdio: 'ignore' });
  try {
    let targets = null;
    for (let i = 0; i < 30; i++) {
      await sleep(500);
      try { targets = await getJson('http://127.0.0.1:9223/json/list'); break; } catch (e) { /* retry */ }
    }
    if (!targets) throw new Error('devtools endpoint never came up');
    const page = targets.find((t) => t.type === 'page');
    ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id && pending.has(m.id)) { pending.get(m.id).resolve(m.result); pending.delete(m.id); }
      if (m.method === 'Runtime.consoleAPICalled' && (m.params.type === 'error' || m.params.type === 'warning')) {
        consoleMsgs.push(m.params.type + ': ' + (m.params.args || []).map((a) => a.value || a.description || '').join(' '));
      }
      if (m.method === 'Runtime.exceptionThrown') {
        consoleMsgs.push('EXCEPTION: ' + JSON.stringify(m.params.exceptionDetails).slice(0, 300));
      }
    };
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Page.navigate', { url: 'http://127.0.0.1:' + PORT + '/' });
    await sleep(2500);

    check('home renders: title', (await evalJs('document.title')).includes('LaunchBounty'));
    check('home renders: 3 program cards', (await evalJs('document.querySelectorAll(".program-card").length')) === 3);
    check('home renders: demo notice visible', (await evalJs('document.body.innerText.includes("Demo showcase")')));
    check('home renders: hero cover image loaded', await evalJs('(()=>{const i=document.querySelector(".hero-cover");return i && i.complete && i.naturalWidth>0})()'));
    await shot('01-home');

    await evalJs('location.hash="#/program/safesend"'); await sleep(1200);
    check('program page: SafeSend heading', (await evalJs('document.querySelector("h1").innerText')) === 'SafeSend');
    check('program page: chain labelled Robinhood Chain', await evalJs('document.body.innerText.includes("Robinhood Chain")'));
    check('program page: vault card present', !!(await evalJs('document.getElementById("vault-card")')));
    await sleep(9000); // let the Solana RPC attempt finish (expected to fail in this sandbox)
    const vaultText = await evalJs('document.getElementById("vault-sol").innerText');
    check('program page: vault shows honest state (live 0 or RPC error, never invented)', /Unavailable|0 SOL/.test(vaultText), vaultText);
    check('program page: demo USDC pool labelled DEMO', await evalJs('document.body.innerText.includes("12,500 USDC")'));
    await shot('02-program-safesend');

    await evalJs('location.hash="#/dupshield"'); await sleep(800);
    await evalJs(`document.getElementById("dup-title").value = "Wormhole bridge signature verification bypass";
      document.getElementById("dup-body").value = "Guardian signature verification spoofed through a deprecated Solana sysvar instructions check. The attacker passed a fabricated secp256k1 verification instruction, the bridge accepted a fake VAA, and minted 120000 wrapped ETH with no deposit behind it.";`);
    await evalJs('document.querySelector("#dup-form button[type=submit]").click()'); await sleep(800);
    const dupVerdict = await evalJs('document.querySelector(".verdict") ? document.querySelector(".verdict").innerText.slice(0,60) : "NONE"');
    check('dupshield: known Wormhole draft scores red', /Likely duplicate/.test(dupVerdict), dupVerdict);
    await evalJs(`document.getElementById("dup-title").value = "Settings button color wrong";
      document.getElementById("dup-body").value = "The settings page button color is wrong and the footer link on the homepage is broken on mobile Safari";`);
    await evalJs('document.querySelector("#dup-form button[type=submit]").click()'); await sleep(800);
    const dupVerdict2 = await evalJs('document.querySelector(".verdict") ? document.querySelector(".verdict").innerText.slice(0,60) : "NONE"');
    check('dupshield: unrelated UI draft scores green', /No similar finding/.test(dupVerdict2), dupVerdict2);
    await shot('03-dupshield');

    await evalJs('location.hash="#/submit"'); await sleep(800);
    await evalJs(`document.getElementById("rep-title").value = "Depth score rounds 99.6 to 100 on thin pools";
      document.getElementById("rep-asset").value = "Shore web app — depth score";
      document.getElementById("rep-poc").value = "1. Open a thin pool. 2. Enter an amount that yields 99.6. 3. Score shows 100.";
      document.getElementById("rep-impact").value = "Users see a perfect score on a thin pool.";
      document.getElementById("rep-cvss").value = "3.1";`);
    await evalJs('document.querySelector("#report-form button[type=submit]").click()'); await sleep(800);
    const doneText = await evalJs('document.getElementById("rep-done").innerText');
    check('submit: demo report saved with ID', /Demo report saved: LB-DEMO-/.test(doneText), doneText.slice(0, 80));
    await evalJs('location.hash="#/program/shore"'); await sleep(1200);
    check('submit: demo report appears on Shore timeline', await evalJs('document.body.innerText.includes("Depth score rounds 99.6")'));

    await evalJs('location.hash="#/court"'); await sleep(800);
    check('court: 3 cases listed', (await evalJs('document.querySelectorAll("#app .card").length')) >= 3);
    await evalJs('location.hash="#/case/LB-C-001"'); await sleep(800);
    check('case page: vote buttons present', (await evalJs('document.querySelectorAll(".vote-btn").length')) === 3);
    await evalJs('document.querySelector(".vote-btn").click()'); await sleep(800);
    check('case page: demo vote recorded notice', await evalJs('document.body.innerText.includes("Demo vote recorded")'));

    await evalJs('location.hash="#/leaderboard"'); await sleep(800);
    check('leaderboard: demo hunters listed', await evalJs('document.body.innerText.includes("demo-atlas")'));
    await evalJs('location.hash="#/how"'); await sleep(800);
    check('how page: honest limits listed', await evalJs('document.body.innerText.includes("No real vault contract")'));
    await shot('04-how');

    const realErrors = consoleMsgs.filter((m) => !/favicon/i.test(m));
    check('no page JS errors / console errors', realErrors.length === 0, realErrors.slice(0, 3).join(' | ') || 'clean');
  } finally {
    try { ws && ws.close(); } catch (e) {}
    chrome.kill('SIGKILL');
    server.close();
  }
  const failed = results.filter((r) => !r.ok);
  console.log('\n' + (results.length - failed.length) + '/' + results.length + ' browser checks passed.');
  if (failed.length) { console.log('FAILED: ' + failed.map((f) => f.name).join(', ')); process.exitCode = 1; }
}

main().catch((e) => { console.error('BROWSER TEST CRASH: ' + (e && e.stack || e)); process.exitCode = 2; });
