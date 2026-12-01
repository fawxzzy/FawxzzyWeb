# Fawxzzy discovery-routing contract

## Canonical experience

`/` is the portfolio home for Zachariah Redfield (Layout A "Dossier", owner
decision 2026-11-30): projects, games, experience, education, skills and contact,
sourced from `src/data/portfolio.ts`. It is a real, indexable static page with no
redirect.

`/apps` is the canonical app catalog. It holds the app catalog, installation
guidance, and direct app launches, and links to the Account surface. There is no
second discovery page.

`/discover` exists only for compatibility. Vercel redirects it to
`/apps?compatibility=discover` (permanent); the deterministic static export keeps a
small no-index transition page so local and non-Vercel hosts still provide a useful
recovery action.

## Current public scope

- Apps are sourced only from `src/data/apps.ts`.
- Product cards, installation guidance, previews, and app launches live only on `/apps`.
- Account access leaves the public hub for `https://account.fawxzzy.com/account`.
- Fitness and Mazer remain independently owned and deployed.
- Apps uses responsive display derivatives instead of loading full trailer
  assets; historical detail pages and trailers are provenance only.

The portfolio home links only LinkedIn, GitHub and the published support email.
Every other social-profile destination (including TikTok, YouTube, X, Discord,
and Snapchat), newsletters, custom intake, support links, payment links, and
gaming-profile identities are retired from active public discovery. Their historical documents are knowledge-only provenance and do not
authorize navigation, collection, or provider behavior.

## Verification

1. `/apps` contains the centralized app catalog; the shared navigation links Home,
   Apps, the owner-only Projects board and Account, and the footer links only Apps
   and Account.
2. `/` and `/discover` contain no duplicated product catalog or trailer surface.
3. `/` is indexable with its own canonical URL and Person structured data; canonical
   metadata for `/discover` and `/trove` points to `/apps`, both are no-index, and
   the sitemap lists `/`, `/apps` and the legal pages.
4. `vercel.json` carries no apex `/` redirect (its only `/` redirect is the temporary
   one scoped to the `account.fawxzzy.com` host, which keeps that root on `/apps`) and keeps the permanent `/discover` to
   `/apps?compatibility=discover` redirect.
5. `tests/e2e/portfolio.spec.ts` holds the portfolio copy truth (do-not-use claims,
   past-tense Python, the two approved account figures) and its render contract.
6. Mobile and desktop checks prove focus visibility, 44-pixel targets, reduced
   motion, no horizontal overflow, and no unexpected runtime errors.

**Decision — one app catalog, no home page (2026-11-13).** Apps owns product
discovery and launching and is where the root lands. Compatibility URLs lead into
that canonical surface instead of preserving parallel content. Superseded for `/`
on 2026-11-30.

**Decision — the root is the portfolio home (2026-11-30).** The owner picked Layout
A "Dossier": `/` becomes Zachariah Redfield's portfolio, not a return of the retired
storefront. Apps still owns product discovery and launching; the portfolio links to
it. Claims come only from the owner's resume truth record, and proof figures carry
their measurement date.
