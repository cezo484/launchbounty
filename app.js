/* LaunchBounty — static SPA. No build step, no dependencies, no wallet, no signing.
   Data comes from data/*.json. All reports, votes and submissions in this MVP are
   DEMO data stored only in the visitor's own browser (localStorage). Nothing is sent
   anywhere. Vault balances are read live from the public Solana RPC when reachable;
   USDC pool figures are SAMPLE amounts, labelled DEMO. */
(function () {
  'use strict';
  var C = window.LaunchBountyCore;
  var DATA = { programs: null, findings: null, cases: null, reports: null };
  var MODEL = null;
  var app = document.getElementById('app');
  var SOL_RPC = ['https://api.mainnet-beta.solana.com', 'https://solana-rpc.publicnode.com'];
  var VAULT_CACHE = null;

  /* ---------- data loading ---------- */
  function loadJson(path) {
    return fetch(path).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status + ' for ' + path);
      return r.json();
    });
  }

  function loadAll() {
    return Promise.all([
      loadJson('data/programs.json'),
      loadJson('data/findings.json'),
      loadJson('data/cases.json'),
      loadJson('data/reports.json')
    ]).then(function (res) {
      DATA.programs = res[0];
      DATA.findings = res[1];
      DATA.cases = res[2];
      DATA.reports = res[3];
      MODEL = C.buildModel(DATA.findings.findings.map(function (f) {
        return { id: f.id, text: f.title + ' ' + f.summary + ' ' + f.project + ' ' + f.category + ' ' + f.chain };
      }));
      return true;
    });
  }

  /* ---------- helpers ---------- */
  function esc(s) { return C.escapeHtml(s); }
  function programById(id) {
    return DATA.programs.programs.find(function (p) { return p.id === id; });
  }
  function caseById(id) {
    return DATA.cases.cases.find(function (c) { return c.id === id; });
  }
  function findingById(id) {
    return DATA.findings.findings.find(function (f) { return f.id === id; });
  }
  function demoReports() {
    try { return JSON.parse(localStorage.getItem('lb_reports_demo') || '[]'); } catch (e) { return []; }
  }
  function saveDemoReport(r) {
    var list = demoReports();
    list.unshift(r);
    try { localStorage.setItem('lb_reports_demo', JSON.stringify(list)); } catch (e) {}
  }
  function myVotes() {
    try { return JSON.parse(localStorage.getItem('lb_votes_demo') || '{}'); } catch (e) { return {}; }
  }
  function saveVote(caseId, option) {
    var v = myVotes();
    v[caseId] = option;
    try { localStorage.setItem('lb_votes_demo', JSON.stringify(v)); } catch (e) {}
  }

  function fetchWithTimeout(url, options, ms) {
    return new Promise(function (resolve, reject) {
      var t = setTimeout(function () { reject(new Error('timeout')); }, ms || 8000);
      fetch(url, options).then(function (r) { clearTimeout(t); resolve(r); },
        function (e) { clearTimeout(t); reject(e); });
    });
  }

  /* Real Solana RPC read: getBalance of the demo vault address.
     Returns {ok, sol, rpc} or {ok:false, error}. The balance is REAL on-chain data
     (expected 0 — the demo vault never received funds). USDC pool figures are DEMO.
     Both public endpoints are tried in parallel with a 6s timeout each, so a dead
     RPC fails fast instead of leaving the card on "Checking…" for 16s. */
  function readVaultBalance() {
    if (VAULT_CACHE) return Promise.resolve(VAULT_CACHE);
    var addr = DATA.programs.meta.vault.address;
    var body = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getBalance', params: [addr] });
    var attempts = SOL_RPC.map(function (rpc) {
      return fetchWithTimeout(rpc, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: body
      }, 6000).then(function (r) { return r.json(); }).then(function (j) {
        if (j.error) throw new Error(j.error.message || 'rpc error');
        return { ok: true, sol: j.result.value / 1e9, rpc: rpc };
      });
    });
    return Promise.all(attempts.map(function (p) {
      return p.then(function (v) { return { ok: true, value: v }; },
        function (e) { return { ok: false, value: e }; });
    })).then(function (results) {
      var good = results.find(function (r) { return r.ok; });
      VAULT_CACHE = good ? good.value : { ok: false, error: String(results[0].value && results[0].value.message || results[0].value) };
      return VAULT_CACHE;
    });
  }

  /* ---------- shared bits ---------- */
  function demoBadge() {
    return '<span class="badge badge-demo">DEMO</span>';
  }
  function demoNotice(text) {
    return '<div class="notice notice-demo"><strong>Demo showcase.</strong> ' + esc(text) +
      ' No real program, no real payment, no real vote. Nothing here sends a transaction.</div>';
  }
  function severityBadge(s) {
    var cls = { Critical: 'sev-critical', High: 'sev-high', Medium: 'sev-medium', Low: 'sev-low' }[s] || 'sev-low';
    return '<span class="badge ' + cls + '">' + esc(s) + '</span>';
  }
  function statusBadge(s) {
    return '<span class="badge badge-status">' + esc(s) + '</span>';
  }
  function chainBadge(chain) {
    var cls = chain === 'Solana (mainnet-beta)' || chain === 'Solana' ? 'badge-sol' :
      (chain.indexOf('Not stated') === 0 ? 'badge-unknown' : 'badge-chain');
    return '<span class="badge ' + cls + '">' + esc(chain) + '</span>';
  }

  function vaultCardHTML(program) {
    var v = DATA.programs.meta.vault;
    return '' +
      '<div class="card vault-card" id="vault-card">' +
      '<div class="card-head"><h3>Reward vault — Solana</h3>' + demoBadge() + '</div>' +
      '<p class="muted">The vault locks the reward pool on Solana (USDC). The SOL balance below is read live from the public Solana RPC. ' +
      'The USDC pool figure is a <strong>sample amount</strong> — no real vault contract exists in this MVP and no real funds were deposited.</p>' +
      '<div class="vault-rows">' +
      '<div class="vault-row"><span>Vault account</span><code>' + esc(v.address) + '</code> ' +
      '<a class="link" href="' + esc(v.solscan) + '" target="_blank" rel="noopener">View on Solscan ↗</a></div>' +
      '<div class="vault-row"><span>On-chain SOL balance (live RPC)</span><strong id="vault-sol">Checking…</strong></div>' +
      '<div class="vault-row"><span>Demo USDC pool for ' + esc(program.name) + '</span><strong>' + C.formatUsd(program.demoPoolUsdc) + ' USDC ' + demoBadge() + '</strong></div>' +
      '<div class="vault-row"><span>RPC</span><code id="vault-rpc">—</code></div>' +
      '</div>' +
      '<p class="fineprint" id="vault-note">Reading the live balance… if the RPC is unreachable, the demo figure stays labelled DEMO and no balance is invented.</p>' +
      '</div>';
  }

  function fillVaultCard() {
    var solEl = document.getElementById('vault-sol');
    var rpcEl = document.getElementById('vault-rpc');
    var noteEl = document.getElementById('vault-note');
    if (!solEl) return;
    readVaultBalance().then(function (res) {
      if (res.ok) {
        solEl.textContent = res.sol + ' SOL (live, expected 0 — demo vault never funded)';
        rpcEl.textContent = res.rpc;
        noteEl.textContent = 'Live read succeeded. The demo USDC pool figure above is still a sample amount, not a real deposit.';
      } else {
        solEl.textContent = 'Unavailable — RPC unreachable from this browser';
        rpcEl.textContent = 'both public endpoints failed';
        noteEl.textContent = 'Live read failed (' + res.error + '). No balance was invented; the demo USDC figure stays labelled DEMO.';
      }
    });
  }

  /* ---------- views ---------- */
  function viewHome() {
    var progs = DATA.programs.programs;
    var cards = progs.map(function (p) {
      return '<article class="card program-card">' +
        '<div class="card-head"><h3><a href="#/program/' + p.id + '">' + esc(p.name) + '</a></h3>' + chainBadge(p.chain) + '</div>' +
        '<p>' + esc(p.tagline) + '</p>' +
        '<p class="muted">Demo pool ' + C.formatUsd(p.demoPoolUsdc) + ' USDC ' + demoBadge() + ' · ' + esc(p.techfunStatus) + ' on tech.fun</p>' +
        '<a class="btn btn-small" href="#/program/' + p.id + '">Open program →</a>' +
        '</article>';
    }).join('');
    return '' +
      '<section class="hero">' +
      '<img class="hero-cover" src="brand/cover.png" alt="LaunchBounty — Bug Bounty on Solana">' +
      '<div class="hero-body">' +
      '<h1>Every Solana launch ships with a bug bounty.</h1>' +
      '<p class="lead">LaunchBounty bakes the bounty program into the launch flow: locked vault on Solana, free submission, a duplicate check <em>before</em> you submit, and $TECH-vote mediation instead of a £7,500 arbitration bill.</p>' +
      '<div class="hero-cta"><a class="btn btn-primary" href="#/programs">Browse demo programs</a> ' +
      '<a class="btn" href="#/dupshield">Try DupShield →</a></div>' +
      '<p class="fineprint">Solana-first. Robinhood Chain programs are shown as-is and labelled honestly. ' +
      'Immunefi is not copied: submission is free, the penalty is an accuracy score, and mediation is a community vote.</p>' +
      '</div></section>' +
      demoNotice('This is a showcase MVP. The three programs below are real tech.fun projects with real scope data, but their reward bands and vault figures are demo values. No real bounty program exists yet.') +
      '<section><h2>How it is different</h2><div class="grid3">' +
      '<div class="card"><h3>Free submission</h3><p>Immunefi charges 10–150 USDC per report. LaunchBounty charges nothing. Spam is punished with an accuracy score, not a fee — a low score slows your next submission.</p></div>' +
      '<div class="card"><h3>Duplicate check first</h3><p>DupShield compares your draft against public findings <em>before</em> you submit. A red verdict means "likely duplicate" with the source link, so you do not pay with hours of PoC work.</p></div>' +
      '<div class="card"><h3>$TECH mediation</h3><p>Disagree with a triage call? $TECH holders vote in 48 hours at a 55% threshold. The outcome is recorded as precedent. No £7,500 arbitration, no 3-week mediation that goes nowhere.</p></div>' +
      '</div></section>' +
      '<section><h2>Demo programs</h2><div class="grid3">' + cards + '</div>' +
      '<p class="muted">Scope, links and descriptions are real, taken from the projects’ own tech.fun pages and repos. Reward bands and vault figures are demo values.</p></section>' +
      '<section><h2>How a report flows</h2>' +
      '<ol class="flow"><li><strong>Pick a program</strong> — read the scope, bands and vault first.</li>' +
      '<li><strong>Check duplicates</strong> — DupShield gives a red / yellow / green verdict with sources.</li>' +
      '<li><strong>Submit free</strong> — title, asset, CWE, CVSS, steps, impact. No fee, no wallet.</li>' +
      '<li><strong>Triage in the open</strong> — New → Triaged → Resolved / Paid, on a public timeline.</li>' +
      '<li><strong>Disagree?</strong> — appeal to TriageCourt; $TECH holders vote in 48 hours.</li>' +
      '<li><strong>Disclosure clock</strong> — fixed in 30 days, the report is disclosed. No silent burial.</li></ol></section>';
  }

  function programCard(p) {
    return '<article class="card program-card">' +
      '<div class="card-head"><h3><a href="#/program/' + p.id + '">' + esc(p.name) + '</a></h3>' + chainBadge(p.chain) + '</div>' +
      '<p>' + esc(p.tagline) + '</p>' +
      '<p class="muted">' + esc(p.category) + ' · Demo pool ' + C.formatUsd(p.demoPoolUsdc) + ' USDC ' + demoBadge() + '</p>' +
      '<p class="muted">tech.fun: ' + esc(p.techfunStatus) + '</p>' +
      '<a class="btn btn-small" href="#/program/' + p.id + '">Open program →</a></article>';
  }

  function viewPrograms() {
    return '<h1>Programs</h1>' +
      demoNotice('Three demo programs. Scope, links and descriptions are real. Reward bands and vault figures are demo values — none of these projects has a published bounty program yet.') +
      '<div class="grid3">' + DATA.programs.programs.map(programCard).join('') + '</div>' +
      '<p class="muted">Want your launch listed? In the real product, ticking “open a bounty program” in the tech.fun launch form creates the program page automatically. In this MVP, programs are a fixed demo set.</p>';
  }

  function viewProgram(id) {
    var p = programById(id);
    if (!p) return '<h1>Program not found</h1><p><a href="#/programs">← Back to programs</a></p>';
    var bands = p.rewardBands.map(function (b) {
      return '<tr><td>' + severityBadge(b.severity) + '</td><td>' + C.formatUsd(b.min) + ' – ' + C.formatUsd(b.max) + ' ' + esc(b.currency) + '</td></tr>';
    }).join('');
    var scope = p.scope.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('');
    var oos = p.outOfScope.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('');
    var mine = DATA.reports.reports.filter(function (r) { return r.program === p.id; });
    var timeline = mine.map(function (r) {
      return '<tr><td><a href="#/submit">' + esc(r.id) + '</a></td><td>' + esc(r.title) + '</td><td>' + severityBadge(r.severity) + '</td><td>' + statusBadge(r.status) + '</td><td>' + esc(r.submitted) + '</td></tr>';
    }).join('');
    var myDemo = demoReports().filter(function (r) { return r.program === p.id; });
    var myRows = myDemo.map(function (r) {
      return '<tr><td>' + esc(r.id) + '</td><td>' + esc(r.title) + '</td><td>' + severityBadge(r.severity) + '</td><td>' + statusBadge('New') + ' ' + demoBadge() + '</td><td>' + esc(r.submitted) + '</td></tr>';
    }).join('');
    return '<p><a href="#/programs">← Programs</a></p>' +
      '<div class="program-head"><img class="program-logo" src="brand/logo.webp" alt="LaunchBounty logo">' +
      '<div><h1>' + esc(p.name) + '</h1><p class="lead">' + esc(p.tagline) + '</p>' +
      '<p>' + chainBadge(p.chain) + ' <span class="badge">' + esc(p.category) + '</span> ' +
      (p.ticker ? '<span class="badge">Ticker ' + esc(p.ticker) + '</span>' : '') + '</p></div></div>' +
      demoNotice('Reward bands below are DEMO values. ' + esc(p.name) + ' has no published bounty program; the bands show what the platform would display.') +
      '<p>' + esc(p.description) + '</p>' +
      '<p class="muted">Chain note: ' + esc(p.chainNote) + ' · Launched: ' + esc(p.launched) + ' · tech.fun status: ' + esc(p.techfunStatus) + '</p>' +
      '<p><a class="link" href="' + esc(p.techfun) + '" target="_blank" rel="noopener">tech.fun page ↗</a> · ' +
      '<a class="link" href="' + esc(p.github) + '" target="_blank" rel="noopener">GitHub ↗</a>' +
      (p.demo ? ' · <a class="link" href="' + esc(p.demo) + '" target="_blank" rel="noopener">Live demo ↗</a>' : ' · <span class="muted">No public demo URL verified</span>') + '</p>' +
      '<div class="grid2"><div class="card"><h3>In scope</h3><ul>' + scope + '</ul></div>' +
      '<div class="card"><h3>Out of scope</h3><ul>' + oos + '</ul></div></div>' +
      '<div class="card"><h3>Reward bands ' + demoBadge() + '</h3><div class="table-wrap"><table class="table"><tr><th>Severity</th><th>Band</th></tr>' + bands + '</table></div>' +
      '<p class="fineprint">' + esc(p.rewardBandsNote) + '</p></div>' +
      vaultCardHTML(p) +
      '<div class="card"><h3>Known issues</h3><p class="muted">' + esc(p.knownIssuesNote) + '</p></div>' +
      '<div class="card"><h3>Report timeline ' + demoBadge() + '</h3>' +
      '<div class="table-wrap"><table class="table"><tr><th>ID</th><th>Title</th><th>Severity</th><th>Status</th><th>Submitted</th></tr>' + myRows + timeline + '</table></div>' +
      '<p class="fineprint">Demo reports only. Real reports would appear here after triage.</p></div>' +
      '<p><a class="btn btn-primary" href="#/submit?program=' + p.id + '">Submit a report (free, demo)</a></p>';
  }

  function dupCheckHTML(result) {
    if (!result) return '';
    var v = result.verdict;
    var cls = v === 'red' ? 'verdict-red' : v === 'yellow' ? 'verdict-yellow' : 'verdict-green';
    var rows = result.top.map(function (t) {
      var f = findingById(t.id);
      return '<tr><td>' + (t.score * 100).toFixed(0) + '%</td><td><strong>' + esc(f.title) + '</strong><br><span class="muted">' +
        esc(f.project) + ' · ' + esc(f.date) + ' · ' + C.formatUsd(f.lostUsd) + ' lost · ' + esc(f.category) + '</span><br>' +
        '<a class="link" href="' + esc(f.source) + '" target="_blank" rel="noopener">Source ↗</a></td></tr>';
    }).join('');
    var advice = v === 'red' ? 'High similarity to a known finding. Read the source before submitting — if the root cause matches, this is likely a duplicate. Your accuracy score is not hurt if you stop here.' :
      v === 'yellow' ? 'Partial overlap. Explain clearly how your finding differs from the matches above, or it may close as a duplicate.' :
      'No similar finding in the 30-finding public seed set. That is a probability, not a guarantee — private known issues are invisible to this check.';
    return '<div class="verdict ' + cls + '"><strong>' + C.verdictLabel(v) + ' — top similarity ' + (result.topScore * 100).toFixed(0) + '%</strong><p>' + advice + '</p></div>' +
      '<div class="table-wrap"><table class="table"><tr><th>Similarity</th><th>Closest known findings</th></tr>' + rows + '</table></div>' +
      '<p class="fineprint">DupShield compares your draft with ' + DATA.findings.findings.length + ' public findings (rekt.news record + official post-mortems). Similarity is not duplication — the verdict is a probability, labelled as such.</p>';
  }

  function runDupCheck(title, body) {
    var query = (title || '') + ' ' + (body || '');
    var top = C.rank(MODEL, query, 5);
    var verdict = C.verdictFor(top.length ? top[0].score : 0);
    return { verdict: verdict, top: top, topScore: top.length ? top[0].score : 0 };
  }

  function viewDupShield() {
    return '<h1>DupShield — pre-submit duplicate check</h1>' +
      '<p class="lead">Paste your draft before you submit. DupShield compares it with ' + DATA.findings.findings.length + ' public findings and tells you whether it looks new — <em>before</em> you spend hours on a PoC.</p>' +
      demoNotice('The seed set is 30 real public incidents. Private known issues are invisible to this check — a green verdict is a probability, not a guarantee.') +
      '<form id="dup-form" class="card form">' +
      '<label>Title<input name="title" id="dup-title" required maxlength="140" placeholder="e.g. Reentrancy in the vault withdraw function"></label>' +
      '<label>Draft (what is the bug, where, why it matters)<textarea name="body" id="dup-body" rows="7" required placeholder="Describe the root cause, the affected function/contract, and the impact…"></textarea></label>' +
      '<button class="btn btn-primary" type="submit">Check for duplicates</button></form>' +
      '<div id="dup-result"></div>' +
      '<h2>How it works</h2><p>Client-side TF-IDF + cosine similarity. No server, no API key, no data leaves your browser. ' +
      'Thresholds: ≥55% similar = likely duplicate (red), 30–55% = partial overlap (yellow), below 30% = no similar finding (green). ' +
      'A green check that later closes as a duplicate costs no accuracy penalty — that is the point of checking first.</p>';
  }

  function viewSubmit() {
    var params = new URLSearchParams(location.hash.split('?')[1] || '');
    var pre = params.get('program') || '';
    var options = DATA.programs.programs.map(function (p) {
      return '<option value="' + p.id + '"' + (p.id === pre ? ' selected' : '') + '>' + esc(p.name) + ' (' + esc(p.chain) + ')</option>';
    }).join('');
    return '<h1>Submit a report</h1>' +
      '<p class="lead">Free submission. No fee, no wallet, no signature. A low-accuracy history slows future submissions instead of charging you.</p>' +
      demoNotice('Demo form. Reports are stored only in your own browser (localStorage) and shown on the program timeline as demo reports. Nothing is sent to any server.') +
      '<form id="report-form" class="card form">' +
      '<label>Program<select name="program" id="rep-program">' + options + '</select></label>' +
      '<label>Title<input name="title" id="rep-title" required maxlength="140" placeholder="Short, specific title"></label>' +
      '<label>Affected asset / contract<input name="asset" id="rep-asset" required maxlength="140" placeholder="e.g. Shore web app — depth score, or contract address"></label>' +
      '<div class="grid2"><label>CWE<input name="cwe" id="rep-cwe" placeholder="e.g. CWE-362"></label>' +
      '<label>CVSS (0.0 – 10.0)<input name="cvss" id="rep-cvss" type="number" min="0" max="10" step="0.1" placeholder="e.g. 6.5"></label></div>' +
      '<label>Severity<select name="severity" id="rep-severity"><option>Critical</option><option>High</option><option selected>Medium</option><option>Low</option></select></label>' +
      '<label>Proof of concept — steps to reproduce<textarea name="poc" id="rep-poc" rows="6" required placeholder="1. … 2. … 3. …"></textarea></label>' +
      '<label>Impact<textarea name="impact" id="rep-impact" rows="3" required placeholder="What can an attacker do, and what does it cost the project?"></textarea></label>' +
      '<div class="form-actions"><button class="btn" type="button" id="rep-check">Check duplicates first</button> ' +
      '<button class="btn btn-primary" type="submit">Submit report (demo)</button></div></form>' +
      '<div id="rep-dup"></div><div id="rep-done"></div>';
  }

  function viewCourt() {
    var list = DATA.cases.cases.map(function (c) {
      var p = programById(c.program);
      return '<article class="card"><div class="card-head"><h3><a href="#/case/' + c.id + '">' + esc(c.title) + '</a></h3>' +
        statusBadge(c.status === 'voting' ? 'Voting open (demo)' : 'Decided (demo)') + '</div>' +
        '<p>' + esc(c.reportSummary) + '</p>' +
        '<p class="muted">' + esc(p ? p.name : c.program) + ' · Claimed ' + esc(c.severityClaimed) + ' · Project says ' + esc(c.severityProject) + '</p>' +
        '<a class="btn btn-small" href="#/case/' + c.id + '">Open case →</a></article>';
    }).join('');
    return '<h1>TriageCourt — community mediation</h1>' +
      '<p class="lead">When a hunter disagrees with a triage call, $TECH holders vote in 48 hours at a 55% threshold. The outcome is recorded as precedent. Free to appeal — one appeal per report; a baseless appeal lowers your accuracy score.</p>' +
      demoNotice('DEMO ONLY: the votes and outcomes below are synthetic demo data. No real $TECH vote took place, and a vote outcome here does not move any money — a binding outcome needs the vault contract to execute the vote, which does not exist yet.') +
      '<div class="grid2">' + list + '</div>' +
      '<h2>Rules</h2><ul><li>Appeal is free. One appeal per report.</li><li>Vote window: 48 hours. Threshold: 55% (same as tech.fun launch votes, 1 $TECH = 1 vote).</li>' +
      '<li>Options: hunter is right / project is right / partial (lower band).</li>' +
      '<li>Every decided case stays public as precedent for future disputes.</li>' +
      '<li>Whale and low-turnout risks are open problems — noted honestly, not solved in this MVP.</li></ul>';
  }

  function viewCase(id) {
    var c = caseById(id);
    if (!c) return '<h1>Case not found</h1><p><a href="#/court">← Back to cases</a></p>';
    var p = programById(c.program);
    var votes = c.votesDemo;
    var mine = myVotes()[c.id];
    var total = votes.hunter + votes.project + votes.partial;
    function pct(n) { return total ? Math.round(100 * n / total) : 0; }
    var opts = c.options.map(function (o) {
      var key = o.id;
      var count = votes[key] + (mine === key ? 1 : 0);
      return '<div class="vote-row"><span>' + esc(o.label) + '</span><div class="vote-bar"><div style="width:' + pct(count) + '%"></div></div><strong>' + pct(count) + '% (' + count + ')</strong></div>';
    }).join('');
    var buttons = c.status === 'voting' ? c.options.map(function (o) {
      return '<button class="btn btn-small vote-btn" data-case="' + c.id + '" data-opt="' + o.id + '">' + esc(o.label) + '</button>';
    }).join(' ') : '';
    return '<p><a href="#/court">← Cases</a></p><h1>' + esc(c.title) + '</h1>' +
      demoNotice('DEMO case — synthetic scenario written for the UI demo. Not based on any real dispute; no real researcher, project decision or vote is represented here.') +
      '<p><strong>Program:</strong> ' + esc(p ? p.name : c.program) + ' · <strong>Claimed:</strong> ' + esc(c.severityClaimed) + ' · <strong>Project says:</strong> ' + esc(c.severityProject) + '</p>' +
      '<div class="grid2"><div class="card"><h3>Report summary</h3><p>' + esc(c.reportSummary) + '</p><h3>Program rule</h3><p>' + esc(c.programRule) + '</p></div>' +
      '<div class="card"><h3>Project decision</h3><p><strong>' + esc(c.projectDecision) + '</strong> ' + esc(c.projectReason) + '</p><h3>Appeal</h3><p>' + esc(c.appealReason) + '</p></div></div>' +
      '<div class="card"><h3>Vote ' + demoBadge() + ' — ' + (c.status === 'voting' ? ('open, ' + c.deadlineHoursLeft + 'h left') : 'closed') + '</h3>' +
      '<p class="muted">Threshold 55% · 1 $TECH = 1 vote · 48h window. ' + esc(c.votesNote) + '</p>' + opts +
      (c.status === 'voting' ? '<div class="form-actions">' + buttons + '</div><p class="fineprint">Demo vote: stored only in your browser. It does not count anywhere.</p>' : '') +
      (c.outcome ? '<p><strong>Outcome (demo):</strong> ' + esc(c.outcome) + '</p>' : '') +
      '<p class="fineprint">Precedent: ' + esc(c.precedent) + '</p></div>';
  }

  function viewLeaderboard() {
    var rows = DATA.reports.leaderboard.map(function (h, i) {
      return '<tr><td>' + (i + 1) + '</td><td>' + esc(h.hunter) + '</td><td>' + h.resolved + ' / ' + h.reports + '</td><td>' + h.accuracy + '%</td><td>' + (h.paidDemoUsdc ? C.formatUsd(h.paidDemoUsdc) + ' ' + demoBadge() : '—') + '</td></tr>';
    }).join('');
    var reps = DATA.reports.reports.map(function (r) {
      return '<tr><td>' + esc(r.id) + '</td><td>' + esc(r.title) + '</td><td>' + esc(r.program) + '</td><td>' + severityBadge(r.severity) + '</td><td>' + statusBadge(r.status) + '</td></tr>';
    }).join('');
    return '<h1>Leaderboard</h1>' +
      demoNotice('All hunters are synthetic demo handles (demo-*). No real person, report or payment is represented.') +
      '<div class="table-wrap"><table class="table"><tr><th>#</th><th>Hunter</th><th>Resolved / submitted</th><th>Accuracy</th><th>Paid (demo)</th></tr>' + rows + '</table></div>' +
      '<p class="muted">' + esc(DATA.reports.leaderboardNote) + '</p>' +
      '<h2>Recent reports ' + demoBadge() + '</h2>' +
      '<div class="table-wrap"><table class="table"><tr><th>ID</th><th>Title</th><th>Program</th><th>Severity</th><th>Status</th></tr>' + reps + '</table></div>';
  }

  function viewHow() {
    return '<h1>How LaunchBounty is different</h1>' +
      '<p class="lead">Not another Immunefi. LaunchBounty is the bounty layer of the launch itself — Solana-first, free to submit, and mediated by the community that launched the token.</p>' +
      '<h2>The 10 problems, and which ones this fixes</h2>' +
      '<div class="table-wrap"><table class="table"><tr><th>Problem (HackerOne / Immunefi)</th><th>LaunchBounty answer</th></tr>' +
      '<tr><td>No duplicate check before submission</td><td><strong>DupShield</strong> — check first, submit second. Green checks that close as duplicates cost no accuracy.</td></tr>' +
      '<tr><td>Private known issues are invisible</td><td>Program pages must publish their known-issues list. Hidden known issues cannot close your report as a duplicate.</td></tr>' +
      '<tr><td>Pay-to-submit (10–150 USDC per report)</td><td><strong>Free submission.</strong> Spam is handled by the accuracy score, not a fee.</td></tr>' +
      '<tr><td>Mediation is weak or £7,500 arbitration</td><td><strong>TriageCourt</strong> — free appeal, 48h $TECH vote, binding record, public precedent.</td></tr>' +
      '<tr><td>Disclosure can be buried forever</td><td><strong>Disclosure clock</strong> — fixed in 30 days, the report is disclosed. Public calendar.</td></tr>' +
      '<tr><td>AI report floods, slow triage</td><td>AI pre-check (similarity + severity suggestion) before human triage. Reports still need a real PoC.</td></tr>' +
      '<tr><td>Program can close or move away</td><td>The program lives with the launch on tech.fun. Scope, bands and vault are part of the launch page.</td></tr>' +
      '</table></div>' +
      '<h2>Honest limits of this MVP</h2><ul>' +
      '<li><strong>No real vault contract.</strong> The Solana vault card reads a real on-chain SOL balance, but the USDC pool figures are samples. A real vault needs a deployed contract + project deposits.</li>' +
      '<li><strong>No real $TECH vote.</strong> Court votes are demo data. Binding votes need on-chain voting + vault execution.</li>' +
      '<li><strong>Seed set is 30 findings.</strong> DupShield gets better as the public database grows; private known issues stay invisible.</li>' +
      '<li><strong>Demo programs only.</strong> SafeSend, Shore and ProofOfLaunch are real projects with real scope data, but they have no published bounty programs — bands are demo values.</li>' +
      '<li><strong>Vote manipulation risk is unsolved.</strong> Whale votes and low turnout are open problems, noted here rather than hidden.</li></ul>' +
      '<h2>Roadmap</h2><ol><li>Real vault contract on Solana (USDC) + live balance per program.</li>' +
      '<li>On-chain $TECH voting wired to vault payouts.</li>' +
      '<li>Public findings database grown from disclosed reports; program known-issues feeds.</li>' +
      '<li>Robinhood Chain vaults alongside Solana.</li></ol>';
  }

  /* ---------- router ---------- */
  function render() {
    var hash = location.hash || '#/';
    var parts = hash.replace(/^#\//, '').split('?');
    var path = parts[0];
    var segs = path.split('/').filter(Boolean);
    var html = '';
    if (segs.length === 0) html = viewHome();
    else if (segs[0] === 'programs') html = viewPrograms();
    else if (segs[0] === 'program') html = viewProgram(segs[1]);
    else if (segs[0] === 'submit') html = viewSubmit();
    else if (segs[0] === 'dupshield') html = viewDupShield();
    else if (segs[0] === 'court') html = viewCourt();
    else if (segs[0] === 'case') html = viewCase(segs[1]);
    else if (segs[0] === 'leaderboard') html = viewLeaderboard();
    else if (segs[0] === 'how') html = viewHow();
    else html = '<h1>Page not found</h1><p><a href="#/">← Home</a></p>';
    app.innerHTML = html;
    window.scrollTo(0, 0);
    afterRender(segs);
  }

  function afterRender(segs) {
    if (segs[0] === 'program') fillVaultCard();
    var dupForm = document.getElementById('dup-form');
    if (dupForm) {
      dupForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var title = document.getElementById('dup-title').value;
        var body = document.getElementById('dup-body').value;
        var res = runDupCheck(title, body);
        document.getElementById('dup-result').innerHTML = dupCheckHTML(res);
      });
    }
    var repForm = document.getElementById('report-form');
    if (repForm) {
      document.getElementById('rep-check').addEventListener('click', function () {
        var title = document.getElementById('rep-title').value;
        var body = (document.getElementById('rep-poc').value || '') + ' ' + (document.getElementById('rep-impact').value || '');
        if (!title.trim()) { document.getElementById('rep-dup').innerHTML = '<div class="notice">Write a title first — DupShield needs something to compare.</div>'; return; }
        document.getElementById('rep-dup').innerHTML = dupCheckHTML(runDupCheck(title, body));
      });
      repForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var title = document.getElementById('rep-title').value.trim();
        var asset = document.getElementById('rep-asset').value.trim();
        var poc = document.getElementById('rep-poc').value.trim();
        var impact = document.getElementById('rep-impact').value.trim();
        if (!title || !asset || !poc || !impact) return;
        var cvss = parseFloat(document.getElementById('rep-cvss').value);
        if (document.getElementById('rep-cvss').value && (isNaN(cvss) || cvss < 0 || cvss > 10)) {
          document.getElementById('rep-done').innerHTML = '<div class="notice">CVSS must be between 0.0 and 10.0.</div>';
          return;
        }
        var id = 'LB-DEMO-' + String(Date.now()).slice(-6);
        saveDemoReport({
          id: id,
          program: document.getElementById('rep-program').value,
          title: title,
          severity: document.getElementById('rep-severity').value,
          submitted: new Date().toISOString().slice(0, 10)
        });
        document.getElementById('rep-done').innerHTML = '<div class="notice notice-ok"><strong>Demo report saved: ' + esc(id) + '.</strong> ' +
          'Stored only in your browser. Status: New. In the real product this would enter public triage; here it appears on the program timeline as a demo report. ' +
          '<a href="#/program/' + esc(document.getElementById('rep-program').value) + '">View program timeline →</a></div>';
        repForm.reset();
      });
    }
    document.querySelectorAll('.vote-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        saveVote(btn.getAttribute('data-case'), btn.getAttribute('data-opt'));
        render();
        var note = document.createElement('div');
        note.className = 'notice notice-ok';
        note.innerHTML = '<strong>Demo vote recorded</strong> (in your browser only). It does not count anywhere.';
        app.prepend(note);
      });
    });
  }

  /* ---------- boot ---------- */
  function bootError(err) {
    app.innerHTML = '<h1>Could not load demo data</h1>' +
      '<p>The app needs its data files (<code>data/*.json</code>). Serve the folder with a static server instead of opening the file directly:</p>' +
      '<pre>python3 -m http.server 8000</pre><p>Then open <code>http://localhost:8000</code>.</p>' +
      '<p class="muted">Error: ' + esc(err.message) + '</p>';
  }

  loadAll().then(function () {
    window.addEventListener('hashchange', render);
    render();
  }).catch(bootError);
})();
