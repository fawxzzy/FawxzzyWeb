# Emulation harness

Playbook rule `requireEmulationHarness` (with `requireReceipt`) is on for this repo. The manifest is `docs/emulation-harness.json`.

## What exists
- Test mode: the site is a static export with no server writes. The playthrough serves `out/` from `scripts/start-static.mjs` on 127.0.0.1:4313 and aborts every external request (counted, must be 0). `tests/e2e/emulation-test-mode-guard.spec.ts` proves the auth test states grant nothing in a normal session.
- State jump: `scripts/emulation-contract.mjs` lists the scenarios (home, apps, about, login, account, new-password, projects) and their `auth_test` states; the projects page uses a synthetic board snapshot, never owner data.
- Mock server: `src/lib/auth/browser-adapter.ts` (no live auth or database calls).
- Device presets (7): iphone-se, iphone-pro-max, ipad-portrait, android-pixel, desktop-chromium, iphone-14-webkit (WebKit engine), iphone-14-standalone. Each runs light and dark. The site is dark only, so both render the same theme; the colour scheme is still applied and asserted.
- Checks per page: HTTP 200, layout shift under 0.1, no console or page errors, no horizontal overflow, no external requests.

## Run
```
npm run build
npm run emulation:playthrough          # full run, writes .playbook/emulation-receipt.json
npm run playbook:verify                # fails receipt-missing / receipt-stale without a fresh receipt
```
Filtered runs (device or scenario flags) never write a receipt. Captures go to `test-results/emulation/run/` (contact sheets per device); CI uploads them as the `emulation-playthrough` artifact.

The receipt is untracked, so a fresh worktree needs one local playthrough on the commit before `pr-gate`. This is an emulation, not a real-device check.
