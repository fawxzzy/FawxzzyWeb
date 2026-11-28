# Fawxzzy Legal Center

Status: versioned source contract for the public Fawxzzy and Mazer policies.

## Canonical routes

- Platform Privacy Policy: `https://fawxzzy.com/privacy`
- Platform Terms of Service: `https://fawxzzy.com/terms`
- Mazer Privacy Policy: `https://fawxzzy.com/legal/mazer/privacy`
- Mazer Terms of Service: `https://fawxzzy.com/legal/mazer/terms`

All four documents use the registry in `src/config/legal.ts`, one document component, a visible title, an exact version, and an exact last-updated date. The public sitemap includes each canonical route.

Website account screens link to the platform documents. Mazer account and consent screens link to the Mazer documents. Fitness continues to link to its app-owned `/privacy` and `/terms` routes.

Unknown or duplicate account contexts fail closed to the Website presentation and platform legal links; they never select product-specific documents or Auth authority.

## Current-truth boundary

The Mazer documents describe the current local-first game, optional supported remote sync, compact progression and cycle summaries, and the shared Fawxzzy account. They make no current claim about paid features, subscriptions, refunds, virtual currency, or purchases.

Before any Mazer monetization is enabled:

1. Update the stable Privacy Policy and Terms with the relevant payment, license, renewal, cancellation, refund, processor, tax, geography, and virtual-item rules.
2. Display visible links to the effective policies in checkout.
3. Require affirmative acceptance of the applicable terms before purchase submission.
4. Verify the published policy version and checkout behavior before production activation.

This future gate is a design and release requirement. It grants no payment, provider, deployment, or production authority.

## Operator and contact

Each of the four documents has one "Operator and contact" section (pinned by `tests/presence-contract.test.mjs`). It names the operator as Zachariah John Harold Redfield, an individual, operating Fawxzzy (platform documents) or Mazer (Mazer documents), and gives `fawxzzy@gmail.com` as the contact address (Zac, 2026-11-28; the same identity and address the Fitness policies use). No company, entity, postal address, or governing-law claim is made because none is decided. If an entity is formed, update all four documents and Fitness together.

The Mazer Privacy Policy has a "Help messages" section describing what the in-app Help form stores in `mazer.mazer_help_requests` (sender email, message, build id, level, game mode, and the account id when signed in; no IP, user agent, or device id). Keep it in step with that table and `mazer_submit_help_request_v1` in the Mazer repo.

All four documents were versioned and dated 2026-11-28 for this wording change (`legalCenter.lastUpdated` is the fallback date).

## Live online counts

Both privacy policies carry one sentence for the signed-in Mazer live online count (MAZER-UI-024): the platform policy under "How we use information" and the Mazer policy under "How information is used". The website's own header-count sentence stays in the platform policy only. The Mazer policy now has its own last-updated date and version (2026-11-13, now 2026-11-28) because its text changed; `tests/presence-contract.test.mjs` pins the claims. Update the sentence whenever Mazer's counter behaviour changes (`docs/ui/MAZER-ONLINE-COUNTER-2026-11-13.md` in the Mazer repo).
