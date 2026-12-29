## 2026-12-29 - Web opts in to requireEmulationHarness and requireReceipt

- Type: Rule
- WHAT changed: added an emulation harness (`scripts/emulation-playthrough.mjs`, `scripts/emulation-contract.mjs`, `scripts/emulation-receipt.mjs`), the manifest `docs/emulation-harness.json`, a production-guard e2e spec and node tests; `playbook.config.json` now enables `requireEmulationHarness` with `requireReceipt`. The `playbook-verify` CI job builds the site, installs browsers and runs the playthrough before the gate (runner pinned to `ubuntu-24.04`).
- WHY it changed: PLAYBOOK_SPEC step 8: every app must be emulatable on any device by Claude, and verify must fail when no fresh receipt proves the harness ran.
- Rule: locally run `npm run emulation:playthrough` (about 2 minutes after a build) on the commit before `playbook:verify` / pr-gate; the receipt lives in git-ignored `.playbook/`. Details in `docs/emulation-harness.md`.
- Evidence: verify fails with `receipt-missing` without the receipt and passes with a fresh one (PR body has both outputs). Emulation only, no real device was checked.
- Status: Applied
