# 2026-12-30 - Mazer fox icon replaces the Mazer M on the website

- Type: Brand asset swap (source only, no deploy)
- WHAT changed: `public/apps/mazer/icon.png` (1024 px, byte copy of Mazer `public/icons/mazer-app-icon.png`), `public/apps/mazer/storefront-icon.webp` (256 px WebP q80), `public/email/icons/mazer-192.png` (byte copy of Mazer `public/icons/icon-192.png`) and the inline account loader icon `src/components/account/mazer-loader-icon.ts` (byte copy of Mazer's boot loader WebP). Pins updated in `src/data/apps.ts`, `tests/auth-email-contract.test.mjs`, `tests/account-signout-contract.test.mjs`, `docs/runbooks/auth-email-hook.md`. Orphan `public/apps/mazer/icon.svg` deleted (no reference anywhere).
- WHY it changed: Zac's new Mazer icon (Mazer main 815a50a4, docs/ops/MAZER-LOGO-SWAP-2026-12-30.md) replaces the Mazer M.
- Rollback: revert the PR.
