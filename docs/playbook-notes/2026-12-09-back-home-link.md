## 2026-12-09 - App detail "Back home" link uses the account-host-aware Home link

- Type: Client navigation + test (no database, deploy config, DNS or env effect)
- WHAT changed:
  - `src/components/catalog/app-detail-experience.tsx`: the "Back home" link on every app detail page is now `SiteHomeLink` (was a plain `StaticLink` to `/`). On `account.fawxzzy.com` it goes to `https://fawxzzy.com/`; everywhere else it stays `/`, and the static HTML still says `/`.
  - `tests/site-nav-home.test.mjs`: a sweep test fails if any `.tsx` under `src/` renders a bare `href="/"`, so the next "way home" cannot repeat the bug.
- WHY it changed: same-class sweep after #249. `vercel.json` sends `account.fawxzzy.com/` to `/apps`, so any relative `/` link on that host loops back to Apps. #249 fixed the nav; this was the only other bare `/` link in `src/`.
- Rule: a link that means "the main site's home" is `SiteHomeLink`, never a literal `/`.
- Evidence: `node --test tests/site-nav-home.test.mjs`; the sweep covers all `src/**/*.tsx`.
- Not verified: a real phone on the account host.
