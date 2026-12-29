## 2026-12-29 - Fawxzzy Finance app page on /apps (coming soon, not live)

- Type: Source change + tests + docs (no database, deploy config, DNS or env effect)
- WHAT changed:
  - `src/data/apps.ts`: new `finance` entry named "Fawxzzy Finance" (origin `https://finance.fawxzzy.com`), icon + 256 px storefront WebP from the Finance repo's own `icon-512.png`. New `availability: "live" | "coming-soon"` field on every entry (Fitness and Mazer are `live`, Finance is `coming-soon`), `isLiveApp()`, and `CatalogShowcaseApp` (the type that still requires poster + trailer). `trailer` and `display.poster` are now optional.
  - `app-catalog-entry.tsx`: a coming-soon card shows its status ("Coming soon") and "Web app", no "Add to home screen" fact, no launch analytics attributes, and its one link reads `finance.fawxzzy.com` (aria "Fawxzzy Finance site, coming soon"). Live cards are unchanged.
  - `catalog-experience.tsx`, `apps/page.tsx`: copy mentions Finance as coming soon. `seo.ts`: coming-soon apps are left out of the SoftwareApplication structured data. `sitemap.ts`: poster images only where a poster exists.
  - Tests: `tests/e2e/fawxzzyweb.spec.ts` (live vs coming-soon branches, Finance origin equals the OAuth registry origin, Finance name), `scripts/assert-site-smoke.mjs` (coming-soon card never offers Open).
- WHY it changed: spec (Zac 2026-12-29) wants an app page on FawxzzyWeb for Fawxzzy Finance, installable like Fitness and Mazer. The site is not deployed yet, so the page must not claim it is live or installable.
- Rule: going live is one change to the `finance` entry (`availability: "live"`, `status: "Available now"`, add `preserveOnCutover` if a legacy origin exists) in the same PR that deploys finance.fawxzzy.com; the card, structured data and tests follow from the field. The public page is the Finance card on `/apps` (`/apps#finance`); like Fitness and Mazer there is no separate detail route.
- Evidence: `npx tsc --noEmit`, `npm run lint`, `npm run build`, `npx playwright test tests/e2e/fawxzzyweb.spec.ts`; phone-shot review of `/apps` at 320/390/430, light and dark, chromium and webkit.
- Not verified: finance.fawxzzy.com itself (not deployed); a real phone. `/apps/finance` has no redirect (Fitness and Mazer redirect to their product origins; the release verifiers pin those redirects, so add Finance's with go-live).
