## 2026-12-08 - Portfolio home contact, account-host Home link, four-tab nav row

- Type: Public copy + client navigation + CSS (no database, deploy, DNS or env effect)
- WHAT changed:
  - `src/data/portfolio.ts`: `portfolioEmail` is now `zjhredfield@icloud.com` (the career address). It feeds only the home Contact section and the Person JSON-LD on `/` through `portfolioContact.email`. Every legal policy, Help and support surface keeps `fawxzzy@gmail.com` (`src/config/legal.ts` unchanged). `scripts/assert-site-smoke.mjs` requires the new mailto on the home HTML.
  - `src/lib/site-home-href.ts` + `src/components/site/site-home-link.tsx`: the nav's wolf mark and Home tab go to `https://fawxzzy.com/` when the page is on the real account origin, and stay `/` everywhere else. The static HTML still says `/`; the swap happens after hydration.
  - `src/styles/page-families/studio-public.css` and `src/styles/components/site-shell.css`: the nav links no longer wrap at 380px and below, and tighten in steps at 440, 360 and 330px so the owner's fourth tab (Projects) stays on one row down to 320px.
- WHY it changed: (1) Zac asked for the career address on the portfolio home only (2026-12-08; reverses the 2026-12-01 "keep Gmail" call for that one page). (2) `vercel.json` sends `account.fawxzzy.com/` to `/apps`, so a relative Home link on the account host looped back to Apps: a signed-in phone that opened Account or Projects could not reach the main site. (3) With Projects visible the four tabs wrapped under the brand at 320 and 360px (measured with the live "N online" count showing).
- Rule: nav links that mean "the main site" must not be relative on the account host; the account-host root redirect is deliberate (it stops the portfolio showing on the account origin) and stays.
- Evidence: `node --test tests/site-nav-home.test.mjs` (real `siteHomeHref`, vercel.json redirect, nav sources, contact split); nav geometry probed at 320/360/375/390/393/412/430px with and without the owner hint cookie, one row each, plus `tests/e2e/fawxzzyweb.spec.ts` nav tests.
- Not verified: a real phone on the account host (the swap and the narrow-width fit are emulation and source proof only).
