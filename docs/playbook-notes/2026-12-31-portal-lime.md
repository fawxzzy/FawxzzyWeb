## 2026-12-31 - Portal sign-in default accent: sage to Carbon lime

Type: Rule

WHAT changed: the default (Fawxzzy) accent on the account.fawxzzy.com sign-in screens is the Carbon site lime `--cb-lime` #c8f818 (`200 248 24`) instead of sage `147 184 148`: `authThemes.website.accentRgb` in `supabase/functions/_shared/auth-theme.mjs` (which `src/config/account.ts` passes as `--auth-accent`), the `--auth-accent` fallback in `src/styles/page-families/auth-surface.css` (error and not-found pages), and the default page glow there. The now-redundant `emailAccentRgb` override on the website theme is dropped (same value), so the rendered emails are byte-identical and no `auth-send-email` redeploy is needed for this change. Fitness, Mazer and Finance accents are unchanged. `docs/auth-surface-family.md` and `docs/runbooks/auth-email-hook.md` match.

WHY it changed: Zac said yes to recoloring the portal sign-in accent from sage to Carbon lime after the Carbon polish pass (`2026-12-31-carbon-polish.md`).

Rule: a brand accent shared by the site, the portal and the emails has ONE source value plus a parity test against the site token, never a typed copy. `tests/auth-email-contract.test.mjs` "portal default accent is Carbon lime" reads `--cb-lime` from `carbon.css` and fails if the theme, the CSS fallback or the default glow drift, if sage comes back on any account surface, or if the button label / lime text contrast drops below 4.5:1.

Evidence: `npm run test:auth-email` (new parity test), `tests/finance-icon.test.mjs` (other app accents pinned), phone-width captures of /login in Chromium and WebKit.

Status: lab only, not merged, not deployed. Real-phone rendering is not verified. Follow-ups (not in this change): the site-wide `--accent` sage token in `src/styles/foundations/tokens-and-reset.css` still colours the non-utility /account status page nav focus ring, `system-state` cards and legal links; `utility.css` `.account-page--utility` base glow `106 152 120` is overridden on every auth-surface page.
