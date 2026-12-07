# LaunchBounty — 3-Minute Demo Script

## Setup

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

Have a second tab ready on the SafeSend program page (`#/program/safesend`).

## 0:00–0:30 — Problem

"Immunefi charges 10–150 USDC per report, and you learn it is a duplicate
only after you paid. HackerOne mediation takes weeks and usually goes
nowhere, and Immunefi arbitration starts at £7,500. On tech.fun, launches
have no bounty program at all — security sits outside the launch flow."

## 0:30–1:00 — Solution

"LaunchBounty bakes the bounty into the launch. Solana-first. Free
submission, a duplicate check before you submit, and $TECH-vote mediation.
Open the SafeSend program: real scope from the real project, demo bands
labelled as demo, and a vault card that reads the live Solana balance."

Click the Solscan link to show the (empty) demo vault account.

## 1:00–1:50 — DupShield

Go to DupShield. Paste this known finding (from the seed set):

> "Wormhole bridge signature verification spoofed through a deprecated Solana
> sysvar instructions check. The attacker passed a fabricated secp256k1
> verification instruction and minted 120,000 wrapped ETH with no deposit."

→ **Red verdict**, top match Wormhole with source link.

Then paste a fresh draft:

> "The settings page button color is wrong on mobile Safari"

→ **Green verdict**. "Green is a probability, not a guarantee — private
known issues stay invisible. That honesty is the feature."

## 1:50–2:30 — Submit + Court

Submit a demo report for Shore (title, asset, PoC steps, impact). It lands on
the Shore timeline as a demo report. Then open TriageCourt case LB-C-001
(depth-score dispute), show the vote split and the 55% threshold, and click a
demo vote. "Appeals are free. One per report. A baseless appeal costs
accuracy, not money."

## 2:30–3:00 — Close

"Every Solana launch gets this. Founders get security with the launch,
hunters get free submission and money they can see locked on-chain,
$TECH holders get the mediation vote. The differences fit on one slide:
free submission, check-before-you-submit, community mediation — and a
30-day disclosure clock so no report is buried."

## Backup plan

- If the Solana RPC is unreachable in the demo room, the vault card shows its
  error state — point at it: "no balance invented, demo figure stays labelled
  DEMO. That is the behaviour, not a failure."
- If the local server is unavailable, walk through the same flow with the
  screenshots in this file's repo (`README.md` + `TEST_REPORT.md`).
- If asked "isn't this just Immunefi?": answer with the one-slide table in
  `#/how` — the three differences are free submission, pre-submit duplicate
  check, and $TECH mediation, all inside the launch flow.
