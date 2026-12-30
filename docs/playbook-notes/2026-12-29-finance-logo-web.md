## 2026-12-29 - Fawxzzy Finance logo on the site, portal and email icon

- Type: Source change + assets + tests + docs (no database, deploy config, DNS or env effect)
- WHAT changed:
  - New `scripts/render-finance-assets.mjs`: verifies the Finance logo source (`brand/source/fawxzzy-finance-logo-1254.png`, sha256 `c9b6d39a...8219`), byte-copies the Finance repo's `icon-512.png` and `icon-192.png` and derives the 256 px storefront WebP. It never redraws the logo.
  - `public/apps/finance/icon.png`, `public/apps/finance/storefront-icon.webp` (Apps card and account portal sign-in screen) and `public/email/icons/finance-192.png` now carry the logo. Pins updated together: `src/data/apps.ts` icon and display hashes, `PORTAL_ICON_SHA256.finance` and `EMAIL_ICON_SOURCES.finance` in `tests/auth-email-contract.test.mjs`, the runbook table.
  - Copy: dropped "free" from the Finance go-live sentence in README.md and the e2e comment (docs/brand-and-app-origin-contract.md has no such sentence on main); the redirect-allowlist fixture header now says the 4 Finance URLs are expected on the live list and to confirm in the Supabase dashboard.
- WHY it changed: owner done-means "Finance logo applied everywhere" (open-work i14); the old email icon hash `3f49dbb9...` equalled the pre-PR-16 Finance icon.
- Evidence: see PR body.
- Not verified: finance.fawxzzy.com serving the new icon (PR 16 deploy pending); a real phone; email clients' rendering.
