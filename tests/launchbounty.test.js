/* LaunchBounty tests — Node built-ins only, no dependencies.
   Run: npm test   (or: node --test tests/launchbounty.test.js) */
'use strict';
const fs = require('fs');
const path = require('path');
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../core.js');

const ROOT = path.join(__dirname, '..');
function readJson(rel) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
}
function readText(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

const programs = readJson('data/programs.json');
const findings = readJson('data/findings.json');
const cases = readJson('data/cases.json');
const reports = readJson('data/reports.json');

test('programs: 3 demo programs with real scope and honest labels', () => {
  assert.equal(programs.programs.length, 3);
  const ids = programs.programs.map((p) => p.id).sort();
  assert.deepEqual(ids, ['proofoflaunch', 'safesend', 'shore']);
  for (const p of programs.programs) {
    assert.ok(p.name && p.chain && p.description, p.id);
    assert.ok(p.techfun.startsWith('https://tech.fun/p/'), p.id);
    assert.ok(p.github.startsWith('https://github.com/cezo484/'), p.id);
    assert.ok(Array.isArray(p.scope) && p.scope.length >= 3, p.id + ' scope');
    assert.ok(Array.isArray(p.outOfScope) && p.outOfScope.length >= 3, p.id + ' out of scope');
    assert.ok(Array.isArray(p.rewardBands) && p.rewardBands.length === 4, p.id + ' bands');
    assert.equal(p.rewardBandsDemo, true, p.id + ' bands must be labelled demo');
    assert.ok(p.rewardBandsNote.includes('DEMO'), p.id);
    assert.equal(typeof p.demoPoolUsdc, 'number');
  }
  // Chains labelled honestly: SafeSend + Shore are Robinhood Chain; ProofOfLaunch unverified.
  assert.equal(programs.programs.find((p) => p.id === 'safesend').chain, 'Robinhood Chain');
  assert.equal(programs.programs.find((p) => p.id === 'shore').chain, 'Robinhood Chain');
  assert.equal(programs.programs.find((p) => p.id === 'proofoflaunch').chain, 'Not stated on program page');
});

test('vault: demo address is a valid Solana address, labelled demo, no real funds claimed', () => {
  const v = programs.meta.vault;
  assert.equal(v.demo, true);
  assert.ok(C.isValidSolanaAddress(v.address), 'vault address must be valid base58 32-44 chars');
  assert.ok(v.note.includes('No real funds'), 'vault note must say no real funds');
  assert.ok(v.note.includes('private key was discarded'), 'vault note must say key discarded');
  assert.ok(v.solscan.includes(v.address));
  assert.ok(v.rpc.length >= 2);
});

test('findings: 30 real public incidents, unique ids, rekt.news sources', () => {
  assert.equal(findings.findings.length, 30);
  const ids = new Set();
  for (const f of findings.findings) {
    assert.ok(f.id && !ids.has(f.id), 'duplicate id ' + f.id);
    ids.add(f.id);
    assert.ok(f.title && f.summary && f.project && f.date, f.id);
    assert.ok(f.source.startsWith('https://rekt.news/'), f.id + ' source');
    assert.equal(typeof f.lostUsd, 'number');
    assert.ok(f.summary.length > 80, f.id + ' summary too short to match on');
  }
  assert.ok(findings.meta.note.toLowerCase().includes('verified live'), 'findings meta must state verification status');
});

test('cases: 3 TriageCourt demo cases, all labelled synthetic/demo', () => {
  assert.equal(cases.cases.length, 3);
  assert.ok(cases.meta.note.includes('SYNTHETIC'), 'cases meta must say synthetic');
  for (const c of cases.cases) {
    assert.ok(c.votesNote.includes('DEMO'), c.id);
    assert.ok(c.options.length === 3, c.id);
    assert.ok(['voting', 'decided'].includes(c.status), c.id);
  }
  assert.equal(cases.meta.rules.thresholdPercent, 55);
  assert.equal(cases.meta.rules.voteWindowHours, 48);
});

test('reports: demo hunters only, states cover the full state machine', () => {
  for (const h of reports.leaderboard) {
    assert.ok(h.hunter.startsWith('demo-'), 'leaderboard hunter must be a demo handle: ' + h.hunter);
    assert.ok(h.accuracy >= 0 && h.accuracy <= 100);
  }
  const states = new Set(reports.reports.map((r) => r.status));
  for (const s of ['New', 'Triaged', 'Resolved', 'Paid', 'Duplicate']) {
    assert.ok(states.has(s), 'missing state ' + s);
  }
  for (const r of reports.reports) {
    assert.ok(r.dupCheck && typeof r.dupScore === 'number', r.id);
  }
});

test('DupShield: a copied known finding scores red on itself', () => {
  const model = C.buildModel(findings.findings.map((f) => ({
    id: f.id, text: f.title + ' ' + f.summary + ' ' + f.project + ' ' + f.category + ' ' + f.chain,
  })));
  const wormhole = findings.findings.find((f) => f.id === 'F-001');
  const top = C.rank(model, wormhole.title + ' ' + wormhole.summary, 5);
  assert.equal(top[0].id, 'F-001');
  assert.ok(top[0].score > 0.55, 'copied Wormhole text scored ' + top[0].score);
  assert.equal(C.verdictFor(top[0].score), 'red');

  const mango = findings.findings.find((f) => f.id === 'F-006');
  const top2 = C.rank(model, mango.title + ' ' + mango.summary, 5);
  assert.equal(top2[0].id, 'F-006');
  assert.equal(C.verdictFor(top2[0].score), 'red');
});

test('DupShield: unrelated UI text scores green', () => {
  const model = C.buildModel(findings.findings.map((f) => ({
    id: f.id, text: f.title + ' ' + f.summary + ' ' + f.project + ' ' + f.category + ' ' + f.chain,
  })));
  const top = C.rank(model, 'The settings page button color is wrong and the footer link on the homepage is broken on mobile Safari', 5);
  assert.ok(top[0].score < 0.30, 'unrelated text scored ' + top[0].score);
  assert.equal(C.verdictFor(top[0].score), 'green');
});

test('DupShield: generic reentrancy wording is not a red match', () => {
  const model = C.buildModel(findings.findings.map((f) => ({
    id: f.id, text: f.title + ' ' + f.summary + ' ' + f.project + ' ' + f.category + ' ' + f.chain,
  })));
  const top = C.rank(model, 'Reentrancy in a lending market borrow function lets a caller withdraw twice before balances update', 5);
  assert.ok(top[0].score < 0.55, 'generic reentrancy text scored red: ' + top[0].score);
});

test('thresholds: verdict boundaries', () => {
  assert.equal(C.verdictFor(0.9), 'red');
  assert.equal(C.verdictFor(0.55), 'red');
  assert.equal(C.verdictFor(0.54), 'yellow');
  assert.equal(C.verdictFor(0.30), 'yellow');
  assert.equal(C.verdictFor(0.29), 'green');
  assert.equal(C.verdictFor(0), 'green');
});

test('no forbidden content: SafeSend developer wallet never appears; no guaranteed rewards', () => {
  const files = ['index.html', 'app.js', 'core.js', 'styles.css',
    'data/programs.json', 'data/findings.json', 'data/cases.json', 'data/reports.json',
    'README.md', 'ARCHITECTURE.md', 'SECURITY.md', 'DEMO_SCRIPT.md', 'SUBMISSION.md'];
  for (const f of files) {
    const text = readText(f);
    assert.ok(!text.includes('0x37cc81841ed35bd927d554dae5c56eec95a32b2b'), f + ' leaks SafeSend dev wallet');
    assert.ok(!/guaranteed?\s+\$?1,?000/i.test(text), f + ' claims a guaranteed reward');
  }
});

test('index.html: brand assets referenced, no external scripts', () => {
  const html = readText('index.html');
  assert.ok(html.includes('brand/logo.webp'));
  assert.ok(html.includes('brand/cover.png'));
  assert.ok(!/<script[^>]+src="https?:\/\//.test(html), 'no external scripts allowed');
  assert.ok(!/fonts\.googleapis/.test(html), 'no external fonts allowed');
  assert.ok(html.includes('Demo showcase'), 'demo disclaimer must be present');
});
