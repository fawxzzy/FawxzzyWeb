# Fawxzzy discovery-routing contract

## Canonical experience

`/` is the bio home for Zachariah Redfield (owner decision 2026-12-29, replacing the
2026-11-30 Layout A "Dossier"): the wolf, "Hey, I make apps and games.", the name
line, a two-line bio, a "See my apps" link to `/apps`, and LinkedIn and GitHub,
sourced from `src/data/portfolio.ts`. It is a real, indexable static page with no
redirect. It carries no projects, experience, contact or email sections.

`/about` is the résumé page (Experience, Education, Skills), sourced from
`src/data/portfolio.ts` and linked from the footer as "About me". It shows no email
address and no personal location.

`/apps` is the canonical app catalog. It holds the three app cards (Fawxzzy Fitness,
Mazer, Fawxzzy Finance) with direct app launches (owner 2026-12-30: the Games row, the
For developers card and the install-steps panel are gone). There is no second discovery page.

`/discover` exists only for compatibility. Vercel redirects it to
`/apps?compatibility=discover` (permanent); the deterministic static export keeps a
small no-index transition page so local and non-Vercel hosts still provide a useful
recovery action.

## Current public scope

- Apps are sourced only from `src/data/apps.ts`.
- Product cards, installation guidance, previews, and app launches live only on `/apps`.
- Account access leaves the public hub for `https://account.fawxzzy.com/account`.
- Fawxzzy Fitness, Mazer and Fawxzzy Finance remain independently owned and deployed.
- Apps uses responsive display derivatives instead of loading full trailer
  assets; historical detail pages and trailers are provenance only.

No public page shows an email address or a personal location (owner decision
2026-12-29). The bio home links only LinkedIn and GitHub, plus "See my apps" to
`/apps`. Every other social-profile destination (including TikTok, YouTube, X, Discord,
and Snapchat), newsletters, custom intake, support links, payment links, and
gaming-profile identities are retired from active public discovery. Their historical documents are knowledge-only provenance and do not
authorize navigation, collection, or provider behavior.

## Verification

1. `/apps` contains the centralized app catalog; the shared navigation links Home,
   Apps and the owner-only Projects board (no Account link), and the footer links only
   Apps, About me (`/about`) and Manage account.
2. `/`, `/about` and `/discover` contain no duplicated product catalog or trailer
   surface.
3. `/` and `/about` are indexable with their own canonical URLs (`/` also carries
   Person structured data); canonical metadata for `/discover` and `/trove` points to
   `/apps`, both are no-index, and the sitemap lists `/`, `/apps`, `/about` and the
   legal pages.
4. `vercel.json` carries no apex `/` redirect (its only `/` redirect is the temporary
   one scoped to the `account.fawxzzy.com` host, which keeps that root on `/apps`) and keeps the permanent `/discover` to
   `/apps?compatibility=discover` redirect.
5. `tests/e2e/portfolio.spec.ts` holds the bio home and About page copy truth
   (do-not-use claims, past-tense Python, no email or personal location) and their
   render contract.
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

**Decision — the root is a short bio home; the résumé moves to `/about` (2026-12-29).**
The owner replaced the Dossier with a bio home (wolf, hello line, name line, two-line
bio, "See my apps", LinkedIn and GitHub). Experience, education and skills moved to
`/about`, reached from the footer. Apps gained Games and For developers sections. No
public page shows an email address or a personal location.
