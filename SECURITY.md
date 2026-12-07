# LaunchBounty — Security Notes

## What this site is

A static demo showcase. No backend, no database, no accounts, no secrets,
no wallet connection, no signing, no transactions.

## What was reviewed

- **No secrets in the repo.** The only addresses present are the public demo
  vault address (generated, key discarded) and the public USDC mint. The
  SafeSend developer wallet is deliberately absent everywhere (enforced by a
  test that greps all source files for it).
- **XSS:** all user input (report form, DupShield draft, demo votes) is
  rendered through `escapeHtml` before DOM insertion. Data files are shipped
  with the site and schema-checked by tests.
- **No external scripts or fonts.** `index.html` loads only local files.
  (Enforced by a test.)
- **No fake success states.** RPC failure shows an error state; the demo USDC
  figure is always labelled DEMO; a green DupShield verdict is labelled a
  probability, not a guarantee.
- **No fabricated claims.** Program scope, links and descriptions are taken
  from the projects' own tech.fun pages, repos and submission files. Reward
  bands are labelled demo. The findings seed set is 30 real public incidents
  with sources.

## What is NOT secure yet (honest limits)

- **No real vault contract.** The vault card reads a real on-chain balance,
  but there is no contract locking funds. A real deployment needs an audited
  vault program + real deposits before any "locked" claim is made.
- **No real mediation.** Court votes are demo data; a binding outcome needs
  on-chain voting + vault execution. Until then, no dispute outcome on this
  site moves money.
- **DupShield is a similarity heuristic.** TF-IDF cosine similarity is not
  duplication detection. Same root cause in different words can slip through;
  different findings in similar words can false-positive. The verdict is
  labelled a probability.
- **Vote manipulation is unsolved.** Whale votes and low turnout are open
  problems, stated in the app rather than hidden.
- **Demo data in localStorage.** Reports and votes live only in the visitor's
  browser and are trivially editable by the visitor — fine for a demo, not a
  record of anything real.

## Responsible scope

This project does not probe, scan, or test any live system. The only live
calls it makes are read-only public RPC `getBalance` requests from the
visitor's own browser.
