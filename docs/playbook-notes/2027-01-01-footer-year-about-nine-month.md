## 2027-01-01 - Footer year computed in the browser; About says nine-month

- Type: Fix
- WHAT changed: the four footers (site, Carbon chrome, legal pages, account shell) render the year through `CopyrightYear` (`useSyncExternalStore`: build year in the prerendered HTML, the visitor's current year right after hydration). About's Black Belt summary says "nine-month" (dates Apr 2024-Jan 2025 unchanged). Auth emails carry no year or copyright line (pinned by a test).
- WHY it changed: the footer said 2026 on 2027-01-01 and the program ran nine months (owner request).
- Rule: no hard-coded copyright year in a footer; `tests/site-stale-claims.test.mjs` fails on one and never names a year literal.
- Failure Mode: static/ISR pages freeze a server-computed year at build; client-computed year cannot go stale.
- Evidence: dev render at 390px: `/about` and `/account` footers read the current year, About reads "nine-month"; node tests, tsc, lint pass.
- Status: source only; not deployed.
