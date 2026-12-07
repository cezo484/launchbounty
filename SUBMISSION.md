# LaunchBounty — Submission (tech.fun)

## Project

- **Name:** LaunchBounty
- **One-line description:** Every Solana launch ships with a bug bounty — free submission, pre-submit duplicate check, $TECH-vote mediation.
- **Chain:** Solana-first (vault demo on Solana mainnet-beta). Robinhood Chain programs shown as-is, labelled honestly.
- **Category:** Infrastructure / Security
- **Live site URL:** (to be filled after deploy — Mehmet's step)
- **Code link:** (to be added if published)

## What was built

Static site (GitHub Pages compatible), no build step, no server, no wallet:

- Program directory + program pages for 3 demo programs (SafeSend, Shore,
  ProofOfLaunch) with **real scope data** from the projects' own tech.fun
  pages, repos and submission files; reward bands labelled DEMO.
- Vault card: live Solana RPC `getBalance` read of a generated demo vault
  address (key discarded), Solscan link, demo USDC pool clearly labelled.
- DupShield: client-side TF-IDF duplicate check against 30 real public
  findings, red / yellow / green verdict with source links.
- Report form: free submission (demo, localStorage only), with a duplicate
  check button.
- TriageCourt: 3 synthetic demo cases, $TECH vote widget (demo), precedent
  notes, 48h / 55% rules.
- Leaderboard ranked by accuracy score (demo hunters).

## How it differs from Immunefi / HackerOne

1. Program is part of the launch flow, not added later.
2. Submission is free; the penalty is an accuracy score, not a fee.
3. Mediation is a $TECH community vote, not £7,500 arbitration.
4. Disclosure clock: fixed in 30 days, no silent burial.

## Honest limits (stated in the app)

- No real vault contract; USDC figures are samples.
- No real $TECH vote; court outcomes are display-only.
- DupShield seed set is 30 findings; verdicts are probabilities.
- Vote manipulation (whales, low turnout) is an open problem.

## Checks before submission

- [ ] `npm test` passes (see `TEST_REPORT.md`)
- [ ] Local preview walkthrough done (see `DEMO_SCRIPT.md`)
- [ ] Live-browser click test done (parent agent step — headless test done here)
- [ ] Deploy to GitHub Pages (Mehmet's approval needed)
- [ ] tech.fun submission form filled (Mehmet's step)

## Realistic expectation

Most likely $0. The $1,000 builder fund is discretionary, not guaranteed.
No reward is promised anywhere in the app.
