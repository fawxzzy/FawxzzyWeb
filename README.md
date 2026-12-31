# FawxzzyWeb

FawxzzyWeb is the public app-distribution surface owned by the Socials OS program. Its active public scope is the app catalog and product-account capability. There is no separate home page and no external social destination on the site. Retired channel, newsletter, and home-page history remains repository knowledge, not active navigation or routing. The provider and package slug remains `fawxzzyweb`.

## Route contract

- `/` — the bio home (owner decision 2026-12-29): a static, indexable page sourced from `src/data/portfolio.ts` with the fox, "Hey, I make apps and games.", the name line, a two-line bio, a "See my apps" link to `/apps`, and LinkedIn and GitHub links only
- `/about` — the résumé page (Experience, Education, Skills) sourced from `src/data/portfolio.ts`; no email address and no personal location; linked from the footer as "About me"
- `/apps` — canonical full app catalog, installation guide, and direct app-launch surface sourced from `src/data/apps.ts`: the three app cards only (Fawxzzy Fitness, Mazer, Fawxzzy Finance; owner 2026-12-30, the Games and For developers sections are gone)
- `/discover` — permanent provider redirect to `/apps?compatibility=discover` with a lightweight no-index static fallback
- `/trove` — temporary provider redirect to `/apps` with a reversible no-index static fallback
- `/apps/fitness`, `/apps/fitness/preview`, `/apps/mazer`, `/apps/finance` — permanent compatibility redirects to the branded app origins
- `/login`, `/account`, `/auth/*`, `/reset-password` — product-account capability
- `/healthz.json` — static health and compatibility identity
- `/manifest.webmanifest` — Fawxzzy install metadata (`start_url` is `/apps`)

The former newsletter route and custom-workout intake bridge are retired from the public product. Historical documents remain provenance only. Product-account email fields are authentication plumbing and are not a newsletter, marketing list, or discovery destination.

## Local development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Verification

```bash
npm run verify
```

Verification covers lint, static export, route and identity smoke checks, source and deployment guards, accessibility, responsive layout, media provenance, discovery truth, account boundaries, and compatibility rollback.

Portable UI evidence covers every governed page with four Playwright target
profiles: Windows-class desktop Chromium, macOS-class desktop WebKit, iPhone
14-class WebKit, and Pixel 7-class Android Chromium. These are browser/device
emulations on the actual capture host, not native OS or physical-device
certification. Run `npm run evidence:visual` after a successful build to create
the four-target contact sheet, manifest, and individual screenshots.

## Catalog contract

Update `src/data/apps.ts` when the catalog changes. Fawxzzy Finance went live on 2026-12-29 (installable, kept on the device; the account claim waits for verified sign-in). The `coming-soon` mechanism stays for future apps: an entry with `availability: "coming-soon"` is listed with its status and a plain site link, without an Open action, install claim, launch analytics or structured data; flip it to `"live"` in the PR that deploys the product. Each entry owns its current launch origin, planned canonical subdomain, rollback origins, active storefront icon and preview, provenance hashes, and product copy.

Apps is the single installation and app-launch surface and uses the shared product identity and responsive-media contract. On Apps, each phone-style icon and its primary `Open` control launch the independently owned branded app origin without an intermediate detail page; `Preview` and the truthful `Feedback` state remain separate secondary actions in that order.

The storefront uses compact WebP derivatives of current product evidence. Rebuild a derivative only from its declared canonical source and update the centralized derivative hash in `src/data/apps.ts`. Historical detail images and trailers remain repository provenance only; they are not active route media. Never publish a whole internal visual-reference catalog as route media.

Current branded origins:

- Fitness: `https://fitness.fawxzzy.com`
- Mazer: `https://mazer.fawxzzy.com`

Legacy compatibility origins remain redirect and rollback entrypoints only:

- Fitness: `https://fawxzzy-fitness-local.vercel.app`
- Mazer: `https://fawxzzy-mazer.vercel.app`

Do not guess app domains or synthesize cross-origin install behavior.

## Discovery and analytics contract

`/` is the bio home, `/about` is the résumé page and `/apps` is the canonical app catalog; `/apps` links to the canonical Account origin, and `/discover` is routing compatibility only. No public page shows an email address or a personal location (owner decision 2026-12-29). The bio home links only LinkedIn and GitHub (plus "See my apps" to `/apps`); every other social-profile destination (including YouTube, X, Discord, and Snapchat), newsletters, custom intake, support links, gaming identities, and other retired surfaces must not re-enter active navigation without a new current owner decision.

Stable `data-analytics-event` attributes define the website measurement vocabulary for catalog views and app launches (see `docs/first-party-analytics.md`). Provider activation of the collector is a separate decision; website analytics remain explicitly unmeasured until it is approved.

## Static export

FawxzzyWeb remains a Next.js static export. Keep routes build-time deterministic. Vercel owns explicit compatibility redirects: `/discover` and the retired app-detail paths are permanent, while `/trove` stays temporary so the handoff remains reversible. `/` is the bio home, a real page with no apex redirect; only `account.fawxzzy.com/` takes a temporary host-scoped redirect to `/apps`. Real static fallback pages exist only for `/discover` and `/trove` because Next.js config redirects are not supported with `output: "export"`. The retired `/apps/fitness`, `/apps/fitness/preview`, `/apps/mazer`, and `/apps/finance` paths are provider-only redirects; local and non-Vercel static hosts intentionally return 404 for them.

Internal route links render through `src/components/site/static-link.tsx` so the exported site does not depend on speculative route-data requests.

## Identity, history, and rollback

Historical Trove, Discord, newsletter, LinkMe, retired-channel, release, and deployment materials remain knowledge-only provenance. They are not current product or routing authority.

- `docs/fawxzzyweb-identity-classification.md`
- `docs/brand-and-app-origin-contract.md`
- `docs/fawxzzyweb-migration-and-rollback.md`
- `docs/fawxzzyweb-dependency-packet.md`

Never commit `.vercel/`, pulled environment files, or machine-local provider linkage state.
