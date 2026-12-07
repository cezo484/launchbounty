# LaunchBounty — Architecture

## Overview

Static single-page app. No build step, no server, no database, no dependencies,
no external scripts or fonts. GitHub Pages compatible: serve the folder as-is.

```
index.html      SPA shell, hash routing, brand assets
styles.css      dark theme (purple -> green, matches logo/cover)
app.js          views, router, forms, Solana RPC read, demo votes
core.js         DupShield TF-IDF engine (UMD: browser + Node)
data/*.json     programs, findings (30), cases (3), reports + leaderboard
brand/          logo.webp, cover.png
tests/          Node built-in tests (node:test, no deps)
```

## Data flow

1. **Boot:** `app.js` fetches `data/*.json` in parallel. If the folder is opened
   via `file://`, fetch fails and the app shows an honest error with the
   `python3 -m http.server` command instead of a broken page.
2. **Routing:** hash router (`#/`, `#/programs`, `#/program/:id`, `#/submit`,
   `#/dupshield`, `#/court`, `#/case/:id`, `#/leaderboard`, `#/how`).
3. **DupShield:** `core.js` builds a TF-IDF model over the 30 seed findings
   (title + summary + project + category + chain). A draft is vectorized the
   same way; cosine similarity ranks the findings. Thresholds: ≥0.55 red
   (likely duplicate), 0.30–0.55 yellow (partial overlap), <0.30 green
   (no similar finding). All client-side; no text leaves the browser.
4. **Reports:** the submit form validates (required title/asset/PoC/impact,
   CVSS 0–10) and stores the demo report in `localStorage`
   (`lb_reports_demo`). It appears on the program timeline with a DEMO label.
   Nothing is sent anywhere.
5. **Vault:** on a program page, `app.js` calls Solana `getBalance` on the
   demo vault address via the public RPC
   (`https://api.mainnet-beta.solana.com`, fallback
   `https://solana-rpc.publicnode.com`, both tried in parallel with a 6s timeout
   each). The returned SOL
   balance is real on-chain data (expected 0 — the demo vault was never
   funded). If both endpoints fail, the card shows an error state and no
   balance is invented. The USDC pool figure is a labelled sample amount.
6. **Court votes:** demo votes are stored in `localStorage` (`lb_votes_demo`)
   and added to the seeded demo counts for display only.

## Demo vault

- Address: `Df7rAqUhkm1jSDSJJzPXZHsXAL9gFKd5Di8wtX3bGWxJ`
- Generated from a random ed25519 keypair; the private key was discarded
  immediately and never stored, so nobody controls this address.
- Verifiable on Solscan; the account is expected to hold 0 SOL.
- USDC mint shown for reference: `EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v`.

## Threat model (this MVP)

- The site holds no secrets, no keys, no user data, no backend. The worst case
  for a visitor is a misleading demo figure — mitigated by DEMO labels on every
  value that is not real.
- All user input is rendered through `escapeHtml` before insertion into the DOM.
- No `innerHTML` is built from unvalidated external data; data files are
  shipped with the site and validated by tests.
- No wallet connection, no signing, no transaction construction anywhere.

## What is intentionally NOT in the MVP

- Vault contract (Solana USDC) — needs a deployed program + real deposits.
- On-chain $TECH voting wired to payouts — needs governance + vault execution.
- Server-side triage, accounts, or report storage.
- Robinhood Chain vaults (Solana-first; RH Chain follows).

## Roadmap

1. Real vault contract on Solana (USDC) + per-program live balances.
2. On-chain $TECH voting wired to vault payouts.
3. Public findings database grown from disclosed reports; program
   known-issues feeds.
4. Robinhood Chain vaults alongside Solana.
