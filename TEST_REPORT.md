# LaunchBounty — Test Report

Date: 2026-12-07. Runner: Node v24.22.1, headless Chromium 1255 (CDP).

## Unit tests — 11/11 passed

Command: `npm test` (`node --test tests/launchbounty.test.js`, Node built-ins only).

| Test | Result |
|---|---|
| 3 demo programs, real scope, honest chain labels | PASS |
| Vault address valid Solana base58, labelled demo, no real funds claimed | PASS |
| 30 findings, unique ids, rekt.news sources | PASS |
| 3 TriageCourt cases, all labelled synthetic/demo | PASS |
| Demo hunters only, full report state machine covered | PASS |
| DupShield: copied Wormhole finding scores red on itself (90%) | PASS |
| DupShield: unrelated UI text scores green (16%) | PASS |
| DupShield: generic reentrancy wording is not a red match | PASS |
| Verdict thresholds (0.55 red / 0.30 yellow) | PASS |
| No forbidden content (SafeSend dev wallet absent; no guaranteed rewards) | PASS |
| index.html: brand assets referenced, no external scripts/fonts | PASS |

## Headless browser click test — 19/19 passed

Command: `node tests/browser-cdp.cjs` (pure Node, drives cached Chromium via CDP).

- Home renders (title, 3 program cards, demo notice, hero cover loads).
- SafeSend program page: heading, "Robinhood Chain" chain label, vault card,
  demo USDC pool labelled DEMO.
- Vault honest state: in this sandbox both public Solana RPCs are unreachable,
  and the card shows "Unavailable — RPC unreachable from this browser" with no
  invented balance. (On a network where the RPC answers, it shows the live SOL
  balance, expected 0.)
- DupShield: Wormhole draft → red verdict, top similarity 90%; unrelated UI
  draft → green verdict, top similarity 16%.
- Submit form: demo report saved with ID (`LB-DEMO-…`), appears on the Shore
  timeline.
- Court: 3 cases listed, case page has 3 vote buttons, demo vote records.
- Leaderboard lists demo hunters; How page lists honest limits.
- No page JS errors, no console errors.
- Screenshots: `/tmp/launchbounty-shots/` (01-home, 02-program-safesend,
  03-dupshield, 04-how) — visually checked, layout clean at 1280×900.

## Real defect found and fixed during testing

1. **Vault card stuck on "Checking…" (found by the browser test).** The RPC
   attempts ran sequentially with 8s timeouts each, so the card could sit for
   16s. Fixed: both endpoints are now tried in parallel with 6s timeouts
   each. Re-ran the browser test: 19/19 passed.
2. **Test assertion bug (own test, not the app).** The findings-meta check
   looked for "Verified live" with a capital V; the note says "verified live".
   Fixed the assertion to case-insensitive. Re-ran: 11/11 passed.

## Syntax checks

`node --check` passes for `app.js`, `core.js`, `tests/launchbounty.test.js`.

## Mobile-viewport test — 24/24 passed (2026-12-07, fix round)

Command: `node tests/mobile-cdp.cjs` (headless Chromium via CDP, device metrics
override, mobile=true). Routes checked at 390px and 360px: home, programs,
program SafeSend, program Shore, DupShield, submit, court, case, leaderboard,
how. Strict check: `scrollWidth` and `innerWidth` must both stay at the
emulated width (a layout that widens the viewport itself counts as overflow).
Screenshots: `/tmp/launchbounty-shots-mobile/` (390-*, 360-*).

### Real defect found and fixed during this round

**Tables forced the viewport wider on phones.** The first pass (loose check:
`scrollWidth <= innerWidth`) passed 24/24, but `innerWidth` itself had grown
to 445px (program pages), 435px (Shore) and 466px (leaderboard) at a 390px
emulated width — the report-timeline and leaderboard `<table>`s were wider
than the viewport. Fix: all 6 tables wrapped in `<div class="table-wrap">`
(`overflow-x: auto` in `styles.css`); the mobile check was tightened to also
require `innerWidth` to stay at the emulated width. Re-ran: 24/24 passed
strictly (390px: every route scrollWidth=innerWidth=390; 360px: 360/360).
No page JS errors on either width.

## Link verification — complete (2026-12-07, fix round)

All 30 rekt.news source links in `data/findings.json` were opened one by one
(3 parallel agents + coordinator retries). Result: **14/30 verified live with
matching titles, 0 dead, 0 wrong, 16 unverified** — the 16 failed only with
fetch errors / HTTP 500 / rate-limit from rekt.news's fetch endpoint, which
is a server-side block, not proof of dead pages. My own 4 retries (F-004,
F-008, F-017, F-018) failed the same way. No URL was changed or removed.

- **CANLI (14):** F-001 Wormhole (MVP round); F-002 Ronin, F-003 Nomad,
  F-006 Mango Markets, F-007 Beanstalk, F-011 Harvest Finance; F-013
  PancakeBunny, F-015 EasyFi, F-016 Wintermute, F-020 Pickle Finance,
  F-021 bZx; F-023 THORChain, F-025 Curve Finance, F-030 Cashio.
- **DOĞRULANAMADI (16):** F-004 Poly Network, F-005 BNB Chain, F-008
  Harmony Horizon, F-009 Cream Finance, F-010 BadgerDAO, F-012 Uranium
  Finance, F-014 Spartan Protocol, F-017 Euler Finance, F-018 Multichain,
  F-019 DMM Bitcoin, F-022 Alpha Homora, F-024 dForce, F-026 Belt Finance,
  F-027 Meerkat Finance, F-028 Yearn Finance, F-029 Opyn. All follow the
  same verified `<project>-rekt` slug pattern and name real, documented
  incidents; they need one re-check from a live browser (parent step), not
  removal.

## What was NOT tested here (remaining steps, updated 2026-12-07 fix round)

- **Live-browser click test by the parent agent.** The headless test above
  covers the flows in this sandbox; a live-browser pass (real user network,
  where the Solana RPC answers) still needs to confirm the vault shows the
  live 0 SOL balance. Only possible after deploy (see below).
- **16/30 findings source links.** 14/30 verified live (see "Link
  verification" above); the other 16 failed only with rekt.news fetch
  errors / HTTP 500 / rate-limit — not proven dead, not removed. One
  re-check from a live browser is still needed.
- **Deploy blocked at repo creation (2026-12-07 fix round).** The GitHub
  connector's `create_repository` returned 403 "Resource not accessible by
  integration" — a GitHub App integration cannot create a repository under
  a personal account. `gh` CLI is not logged in and no separate auth flow
  may be started. No repo exists yet; no files pushed. Prepared for the
  parent: 18 UTF-8 files, manifest at `/tmp/launchbounty-push-paths.txt`
  (122,858 bytes, brand/ excluded — binaries cannot go through the
  connector's UTF-8-only push). Remaining deploy steps for the parent:
  create the empty public repo `cezo484/launchbounty` (browser), confirm
  the Muse GitHub App can access it, push the 18 text files via
  `push_files`, upload `brand/logo.webp` + `brand/cover.png` (browser UI
  or git — binaries), enable GitHub Pages in repo settings (no MCP tool
  for Pages), then run the live-browser verification.
- **Solana RPC from this sandbox.** Both `api.mainnet-beta.solana.com` and
  `solana-rpc.publicnode.com` timed out from this VM (curl exit 28), as did
  the Robinhood Chain RPC. The app handles this with an honest error state;
  the live read itself is only verifiable from a network where the RPC
  answers.

## Coverage gaps (stated, not hidden)

- Mobile-viewport test DONE this round (24/24 strict, 360 + 390px).
- No live-network vault read yet (sandbox RPC blocked; needs live browser).
- 16/30 source links unverified (rekt.news fetch blocking, not dead links).
- Not deployed yet — repo creation blocked (see above).
