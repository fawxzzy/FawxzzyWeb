## 2026-12-31 - Carbon polish pass: stale claims, Home serial, Carbon auth emails

Type: Rule

WHAT changed: the bio line now says "and a bills app." (Finance is live); the meta description and About summary say "three personal apps" instead of four products; the Vertafore role has no "Lansing, Michigan | Hybrid" location; the Home hero serial decoration (`FX-CB / 01 | SN 0421-F`, `.cb-hero__serial`) is removed (`.cb-serial` stays for /apps); the app catalog alt texts say "Fawxzzy Fitness"; the auth emails use a Carbon slab card (tokens `authEmailCarbon` in `supabase/functions/_shared/auth-theme.mjs`, equal to the `--cb-*` values in `carbon.css`, website email accent = `--cb-lime`). README, `docs/discovery-routing.md` and `docs/runbooks/auth-email-hook.md` match.

WHY it changed: Zac asked for a polish pass on the live Carbon site, all 5 items, as one PR.

Rule: a stale product claim gets a guard that scans every public page source and every rendered auth email (`tests/site-stale-claims.test.mjs`), plus a probe test proving each pattern fires. Inboxes still showing bare "Fitness" come from the deployed `auth-send-email` function being older than source (source already says Fawxzzy Fitness since 91c7003); the fix is a function redeploy, not a code change.

Evidence: `tests/site-stale-claims.test.mjs` 5/5 (fails on the old source), `npm run test:auth-email` (carbon token parity with `carbon.css`), `tests/e2e/portfolio.spec.ts` rendered Home/About/meta assertions.

Status: lab only, not merged, not deployed. The Edge Function redeploy and the portal sign-in accent (sage vs lime) wait on Zac. Real-phone rendering and real inbox rendering are not verified.
