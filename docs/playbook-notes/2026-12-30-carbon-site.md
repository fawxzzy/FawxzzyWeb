## 2026-12-30 - Carbon design on Home, /apps and /about (draft, awaiting Zac's OK)

Type: Decision

WHAT changed: Home, `/apps` and `/about` render the "Carbon" design Zac picked in round 4 ("Round 4 pick: Carbon", relayed by the coordinator; there is no zac-words receipt). The components live in `src/components/carbon/` (`home.tsx`, `apps.tsx`, `about.tsx`, `chrome.tsx` for the sticky top rail and footer slab, `carbon.css`, `fonts.ts`, `viewport.ts`). Copy, links, labels, ids and the Open contract are unchanged: the same `portfolioBio`, `portfolioPerson`, `apps` data, the same `SiteHomeLink` / `StaticLink` / `PresenceCounter` / `OwnerProjectsLink`. `carbon.css` is scoped with `html:has(.cb-page)`, so account, login, legal, discover and trove keep their base styles and theme colour; each Carbon page sets `themeColor` `#0B0C0D` through `viewport.ts`. No site-wide switch and no `src/looks/` tree ships.

This branch also carries PR #285 (merged in as c5d8da7: Fawxzzy Fitness name, three-app catalog, the home screen card, itch.io games and Playbook card removed; #285 itself stays open and untouched) and the fox icon change (a878815, cherry-picked from 9e22d70: every fawxzzy.com source, app icons untouched; see `2026-12-30-fox-icon.md`).

Removed as orphans: `src/components/portfolio/bio-home.tsx`, `about-experience.tsx`, `src/components/catalog/catalog-experience.tsx`, `app-catalog-entry.tsx`, and their dead stylesheets `src/styles/components/app-launcher.css` and `src/styles/page-families/portfolio.css` (also dropped from the `globals.css` manifest and the `assert-style-architecture.mjs` ownership list).

WHY it changed: Zac chose Carbon as the look of the real site and asked for one PR with the fox icon and #285 included.

Decisions (rule: keep each test's intent, rewrite its selectors to the new DOM):
- The top rail is sticky, as the old nav was (`position: sticky` on `.cb-top`, deep-link targets get a scroll margin that clears it). On phones the rail is two rows (brand and presence, then the four tabs); the tabs clear the brand block by row instead of sitting beside it.
- The brand now shows the fox mark and the etched name "Fawxzzy"; the old "logo alone" header is gone with the old nav. The live-count slot is unchanged (dim dot, no number, no socket off production).
- The footer "About me" link is no longer a colour accent: Carbon rations lime and styles the three footer keys alike. The e2e test now pins that it exists, leads to `/about` and is at least 44 px tall.
- Wide screens put the fox to the right of the bio text (phones: above). The test accepts either side.

Evidence: tsc, lint, every `test:*` suite, build, smoke, visual regression (the Home, Apps and About baseline keys are new Carbon captures; every other key is main's byte for byte), full Playwright suite on chromium and mobile-webkit, and phone and desktop captures at 320, 360, 390, 768 and 1280 read by eye. See the PR body for the counts.

Not verified: a real phone; WebKit on Windows draws variable fonts at the default instance, so fonts were judged in Chromium; Linux visual baselines are reconciled from the PR's own CI capture.

Status: draft PR, nothing merged or deployed until Zac OKs the preview.
