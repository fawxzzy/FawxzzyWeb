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

Each of the four documents has one "Operator and contact" section (pinned by `tests/presence-contract.test.mjs`). It names the operator as Zachariah John Harold Redfield, an individual, operating Fawxzzy (platform documents) or Mazer (Mazer documents), and gives `support@fawxzzy.com` as the contact address (address swapped from the personal Gmail to the forwarding address on 2026-12-26 after Cloudflare Email Routing was verified live; identity wording from Zac 2026-11-28; Fitness policies still name their own address and are a separate repo). No company, entity, postal address, or governing-law claim is made because none is decided. If an entity is formed, update all four documents and Fitness together.

The Mazer Privacy Policy has a "Help messages" section describing what the in-app Help form stores in `mazer.mazer_help_requests` (sender email or, when signed in and left blank, the account email; message; category; build id; level; game mode; device type, installed-app or browser tab and screen size; a reference code; the account id when signed in; no IP, user agent, or device id) and that each message is also sent to the support inbox at `support@fawxzzy.com` through Resend and Google (Gmail) by the `mazer-help-notify` edge function (the function itself still delivers to its internal forwarding address, `DEFAULT_TO` in its handler, behind the Cloudflare Email Routing rule; that address is not published) (`docs/runbooks/mazer-help-notify.md`). Keep it in step with that table, `mazer_submit_help_request_v1`/`_v2` in the Mazer repo, and the function. Both privacy policies name Resend and Google (Gmail) as providers.

Publish order: this wording describes behaviour that exists only after the Mazer SQL is applied and the function is deployed (runbook). Deploy the portal with this text after the function is live and the signed test call has passed, and BEFORE the trigger and cron sweep are created, so no real player message is emailed before the policy says so. Merging does not deploy the portal, but any later routine Web deploy from main would publish this text early: hold Web deploys until then, or accept that.

All four documents were versioned and dated 2026-11-28 for the operator wording change. The two privacy policies were revised again on 2026-12-07 (Help email delivery, new stored fields, Resend and Google as providers) and carry version and date `2026-12-07`; the two terms keep `2026-11-28`. The Mazer privacy policy was revised once more on 2026-12-08 (the Mazer Help form no longer has an email box: the account email is stored and replied to, and nothing typed is described) and carries version and date `2026-12-08`; the platform privacy policy stays `2026-12-07`. Publish order: that wording describes the form only after the Mazer build without the email box is live. `legalCenter.lastUpdated` is the fallback date and is unchanged.

## Live online counts

Both privacy policies carry one sentence for the signed-in Mazer live online count (MAZER-UI-024): the platform policy under "How we use information" and the Mazer policy under "How information is used". The website's own header-count sentence stays in the platform policy only. The Mazer policy now has its own last-updated date and version (2026-11-13, now 2026-11-28) because its text changed; `tests/presence-contract.test.mjs` pins the claims. Update the sentence whenever Mazer's counter behaviour changes (`docs/ui/MAZER-ONLINE-COUNTER-2026-11-13.md` in the Mazer repo).

## Mazer Privacy 2026-12-25 (children, leaderboard names, deletion)

The Mazer Privacy Policy gained three statements and is versioned and dated `2026-12-25` (children, leaderboard and deletion statements added 2026-12-18; the leaderboard now shows score, not level, 2026-12-25): a "Children" section (not directed to children under 13, must be at least 13, no knowing collection under 13, the operator deletes such an account on request: the existing minors posture from the legal facts record, not a new age), a "Leaderboard and your name" section (username and score are public; email and account id are never shown), and a self-service deletion paragraph that describes the live Delete account row on `/account` (what it removes follows `AUTH_COPY.deleteList`: profile, username and sign-in, Mazer progress and high scores, Fitness workouts, routines and history, and the leaderboard name; Discord feedback and moderation records stay with no link to the person; sign-in logs and backups may keep some data; `tests/presence-contract.test.mjs` pins the sentence, so change both lists together). The contact address is unchanged until the owner names a fawxzzy.com address and its mail routing exists.

## Contact address swap 2026-12-26

The public contact address in all four policies is now `support@fawxzzy.com` (Cloudflare Email Routing forwards it to the operator inbox; rule Active, destination Verified, MX present, checked 2026-12-26). All four documents were re-versioned and dated `2026-12-26`; `legalCenter.lastUpdated` moved with them. The Mazer Help wording says the message is sent to the support inbox at that address. Intentionally unchanged: `supabase/functions/mazer-help-notify/handler.mjs` `DEFAULT_TO` and its runbook (internal delivery destination, Edge Function deploy is an ask-first area) and `portfolioEmail` (career address).
