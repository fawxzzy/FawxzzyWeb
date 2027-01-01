## 2026-12-31 - Carbon: replace leftover sage tokens

- Type: Decision / Rule
- WHAT changed: site-wide --accent, --accent-strong, --glow, --earth, --earth-soft, utility.css glows, default auth base, themeColor and manifest colours, ambient default palette, auth email canvasHex (source), release fixtures and visual-system.md wording moved from sage to Carbon lime and ink. New tests/carbon-palette.test.mjs fails if a sage value returns.
- WHY it changed: the Carbon redesign left sage values in shared tokens and fallbacks, so legal, account, 404 and ambient pages kept a green cast.
- Rule: a palette swap is only done when a repo-wide scan for the old values is clean; the scan is now a test.
- Evidence: before/after captures (phone chrome+webkit, desktop), carbon-palette test (5 tests, proven to fail on revert).
- Status: draft PR. The email canvas change is source only until the auth-send-email Edge Function is redeployed.
