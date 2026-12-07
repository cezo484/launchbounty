# LaunchBounty — Bug Bounty on Solana

> **Demo showcase MVP for tech.fun.** Every Solana launch ships with a bug bounty:
> locked vault on Solana, free submission, a duplicate check *before* you submit,
> and $TECH-vote mediation instead of a £7,500 arbitration bill.

## What it is

LaunchBounty is the bounty layer of the launch itself. A founder ticking
"open a bounty program" in the tech.fun launch form gets a program page
(scope, bands, vault), free report submission, pre-submit duplicate checking
(DupShield), and community mediation (TriageCourt) — in one static site.

**Solana-first.** The vault demo reads a live Solana balance. Robinhood Chain
programs (SafeSend, Shore) are shown as-is and labelled honestly; no chain is
invented. ProofOfLaunch's chain is not stated on its program page, and the site
says so.

## Demo status — read this first

- The three demo programs (SafeSend, Shore, ProofOfLaunch) are **real tech.fun
  projects with real scope data** (their own pages, repos, submission files).
- Their **reward bands and vault figures are DEMO values**. None of the three
  has a published bounty program.
- The **vault address is a generated demo address** (random ed25519 keypair,
  private key discarded, never stored). The on-chain SOL balance read is real
  (expected 0). USDC pool figures are samples.
- **Reports, votes and leaderboard entries are demo data**, stored only in the
  visitor's own browser (localStorage). Nothing is sent to any server.
- **No wallet connection, no signature, no transaction, no real payment,
  no real vote.** No vault contract exists in this MVP.

## Run locally

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

(Data files are fetched as JSON, so the folder must be served — opening
`index.html` directly from disk shows an honest error instead of a broken app.)

## Test

```bash
npm test
# or: node --test tests/launchbounty.test.js
```

## Structure

- `index.html` — SPA shell (hash routing, no build step)
- `styles.css` — dark theme, purple → green (brand)
- `app.js` — views, router, report form, vault RPC read, demo votes
- `core.js` — DupShield TF-IDF similarity (UMD: browser + Node)
- `data/programs.json` — 3 demo programs, real scope, demo bands
- `data/findings.json` — 30 real public incidents (DupShield seed set)
- `data/cases.json` — 3 synthetic TriageCourt demo cases
- `data/reports.json` — demo report timeline + leaderboard
- `brand/` — logo.webp + cover.png
- `tests/launchbounty.test.js` — Node built-in tests, no dependencies

## How the demo flows

1. **Home** — pitch + the three differences (free submission, duplicate check
   first, $TECH mediation) + demo program cards.
2. **Program page** — real scope, out of scope, demo reward bands, vault card
   (live Solana RPC balance read + labelled demo USDC pool), known issues,
   report timeline.
3. **DupShield** — paste a draft, get a red / yellow / green verdict with the
   top-5 closest known findings and source links.
4. **Submit** — free report form with a duplicate check button; demo reports
   land on the program timeline.
5. **TriageCourt** — 3 demo cases, $TECH vote widget (demo), precedent notes.
6. **Leaderboard** — demo hunters ranked by accuracy score.

## How it differs from Immunefi / HackerOne

| Problem | LaunchBounty answer |
|---|---|
| No duplicate check before submission | DupShield — check first, submit second |
| Private known issues are invisible | Program pages must publish known-issues lists |
| Pay-to-submit (10–150 USDC) | Free submission; accuracy score instead of fees |
| Mediation weak or £7,500 arbitration | TriageCourt — free appeal, 48h $TECH vote |
| Disclosure can be buried forever | Disclosure clock — fixed in 30 days |
| Program can close or move away | Program lives with the launch on tech.fun |

## Honest limits

- No real vault contract; USDC figures are samples.
- No real $TECH vote; court outcomes are display-only.
- DupShield seed set is 30 findings; private known issues stay invisible.
- Vote manipulation (whales, low turnout) is an open problem, noted in the app.
- Realistic expectation: most likely $0. The $1,000 builder fund is
  discretionary, not guaranteed.

## Docs

- `ARCHITECTURE.md` — system design
- `SECURITY.md` — threat model + what was reviewed
- `TEST_REPORT.md` — test results
- `DEMO_SCRIPT.md` — 3-minute demo script
- `SUBMISSION.md` — submission checklist (tech.fun)
