## 2026-12-26 - Public contact address becomes support@fawxzzy.com

- Type: Policy copy (public legal text)
- WHAT changed: `src/config/legal.ts` replaces `fawxzzy@gmail.com` with `support@fawxzzy.com` in every "Operator and contact" section, the platform privacy "Email ... for privacy or account questions" line, the Mazer delete-account fallback line, and the Mazer "Help messages" line (now "sent by email to the Fawxzzy support inbox (support@fawxzzy.com)"). All four documents and `legalCenter.lastUpdated` are re-versioned and dated 2026-12-26. Pins updated in `tests/presence-contract.test.mjs`, `tests/site-nav-home.test.mjs` and `tests/e2e/account-portal.spec.ts`; `docs/legal-center.md` and the `src/data/portfolio.ts` comment follow.
- WHY it changed: Cloudflare Email Routing for support@fawxzzy.com is verified live (rule Active, destination Verified, MX present, 2026-12-26), so the public address no longer has to be a personal Gmail.
- Rule: wording changes bump version and date together. Not changed on purpose: `supabase/functions/mazer-help-notify/handler.mjs` `DEFAULT_TO` (internal destination; Edge Function deploys are ask-first) and `portfolioEmail` (career address).
- Evidence: `node --test tests/presence-contract.test.mjs tests/site-nav-home.test.mjs`; `npm run verify`.
- Not legal advice, not counsel-approved. Fitness policies (separate repo) still name their own address. Copy and tests only; no database, deploy, DNS or env effect.
