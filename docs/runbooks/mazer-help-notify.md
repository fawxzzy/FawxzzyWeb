# Mazer Help notify (email the owner when a player sends Help)

Status: source only. Nothing in this repo deploys the function, sets a secret, or touches the database. The Mazer repo holds the matching SQL proposal (`docs/ops/sql-proposals/mazer-help-notify-20261207/`, proposal only until the owner applies it).

## What this is

A player sends a Help message in Mazer. The database row is saved first (the source of truth). An `AFTER INSERT` trigger and a 5-minute `pg_cron` sweep then call the edge function `mazer-help-notify` through `pg_net` with the body `{"id":"<uuid>"}` and the header `x-mazer-notify-secret`. The function:

1. Rejects anything but `POST` and anything whose secret header does not match `MAZER_HELP_NOTIFY_SECRET` (compared in constant time, both sides hashed first). 401 with `{"error":"unauthorized"}`.
2. Accepts only a body that is exactly `{"id": <uuid>}` (256 bytes at most). Otherwise 400.
3. Calls `mazer.mazer_claim_help_notification_v1(p_id)` through PostgREST (`/rest/v1/rpc/...`, service-role key, `Content-Profile: mazer`). The SQL does the atomic claim, the attempt limit (5) and the hard send caps (10 per hour, 30 per 24 h).
   - `skip` (already sent, not found, attempts exhausted): 200, nothing sent.
   - `capped`: 200 with `retry_after_seconds`, nothing sent; the row stays pending and the sweep picks it up later.
   - `claimed`: render and send one email through Resend, then call `mazer.mazer_finish_help_notification_v1(p_id, p_ok, p_error)`.
4. Answers 200 `{"status":"sent"}`, or 502 `{"status":"failed"}` when the claim, the send or the finish failed. A failed send stores an error CODE only (`RESEND_HTTP_<status>`, `RESEND_UNREACHABLE`, `BAD_ROW`, `UNEXPECTED`), never the provider body. The row stays retryable (failed rows are retried by the sweep; a row stuck in `sending` becomes claimable after 10 minutes).

A mail failure never loses or blocks a message: the insert has already happened, and the trigger swallows its own errors.

### The email

- Subject: `[Mazer Help] {Bug|Question|Idea|Message} · L{level or ?} · {MZ-XXXXXX}`, built only from validated enums, an integer and the reference code.
- From: `Mazer Help <address>`; the address comes from `MAZER_HELP_NOTIFY_FROM`, falling back to `AUTH_EMAIL_FROM` (must be on the verified Resend domain). To: `MAZER_HELP_NOTIFY_TO`, default `fawxzzy@gmail.com`. Reply-To: the player's email, set only when it passes a strict single-address check; otherwise it is omitted and the body says "not usable as Reply-To".
- Body order: message (escaped, line breaks kept, shortened at 4000 characters), reply email, category, signed in or guest (user id only when signed in), level, game mode, build, platform, installed app or browser tab, screen size, sent time (America/New_York and UTC), reference code, and the line "Reply to this email to answer the player."
- Text and HTML parts. No remote images, no tracking, no link built from player text.

### Budget

The caller (`pg_net`) waits 10 s (the SQL sets `timeout_milliseconds := 10000`). Timeouts: claim 1 s, send 2.5 s, finish 1 s (worst case 4.5 s). Each call has its own `AbortSignal` timeout.

## Names (both sides must match)

| Thing | Name |
| --- | --- |
| Function | `mazer-help-notify`, `https://bxtcuhkotumitoqtrcej.supabase.co/functions/v1/mazer-help-notify` |
| Header | `x-mazer-notify-secret` |
| Vault secret (database side) | `mazer_help_notify_secret` |
| Function secrets / env | `MAZER_HELP_NOTIFY_SECRET`, `RESEND_API_KEY`, `MAZER_HELP_NOTIFY_FROM` (optional, falls back to `AUTH_EMAIL_FROM`), `MAZER_HELP_NOTIFY_TO` (optional, default `fawxzzy@gmail.com`) |
| Platform-provided | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` |
| RPCs | `mazer.mazer_claim_help_notification_v1(p_id uuid)`, `mazer.mazer_finish_help_notification_v1(p_id uuid, p_ok boolean, p_error text)` |

`supabase/config.toml` sets `verify_jwt = false` for the function (the caller is the database, authenticated by the shared header, not a JWT) and already exposes schema `mazer` to PostgREST.

## Deploy order (owner, ask-first; none of this is done by the PR)

1. Merge this PR. Merging does not deploy the portal: `vercel.json` has `git.deploymentEnabled = false`, and a Supabase edge function is never deployed by a merge.
2. Apply the Mazer SQL **except the trigger** (the README in the Mazer proposal says which step creates it last): columns, `mazer_submit_help_request_v2`, the claim and finish functions.
3. Generate ONE random value locally (never print it, never write it to a committed file). Create the Vault secret `mazer_help_notify_secret` with it and set the function secret `MAZER_HELP_NOTIFY_SECRET` to the same value.
4. Set the other function secrets by name from your own terminal or the Dashboard: `RESEND_API_KEY` and `AUTH_EMAIL_FROM` already exist for `auth-send-email`; `MAZER_HELP_NOTIFY_FROM` and `MAZER_HELP_NOTIFY_TO` are optional.
5. Deploy: `supabase functions deploy mazer-help-notify --project-ref bxtcuhkotumitoqtrcej` (check Dashboard > Edge Functions > mazer-help-notify > JWT verification is off).
6. **Signed test invoke** before the trigger exists: POST `{"id":"<uuid of a test row>"}` with the header from your own terminal. Expected: no header or a wrong header -> 401; a pending test row -> 200 `{"status":"sent"}` and one email with Reply-To set; the same id again -> 200 `{"status":"skip","reason":"already_sent"}`.
7. **Publish the portal with the updated Privacy text** (`src/config/legal.ts`, version `2026-12-07`) now: after the signed test call (step 6) and BEFORE the trigger and the cron sweep exist, so real player messages never reach Resend/Gmail before the policy says so. Note: merging this PR does not deploy the portal, but any later routine Web deploy from main would publish the new text early. Hold Web deploys until the function is live and tested (step 6), or accept the text being public early.
8. Create the trigger and the cron sweep (last step in the SQL README). Send one real Help message from Mazer; confirm the email and that the row shows `sent`.

## Rollback

1. Drop the trigger and unschedule the sweep (the Mazer `rollback.sql`). New messages are saved and wait as `pending`; nothing is lost.
2. Leave the function deployed (without the trigger nothing calls it) or delete it from the Dashboard. Optionally delete the function secret and the Vault secret.
3. `mazer_submit_help_request_v1` is untouched and keeps working for old cached clients.

## Quota and abuse notes

- Resend's daily quota is shared with the auth emails (sign-up, password reset). The SQL hard caps (10 sent per hour, 30 per 24 h, counted from `notified_at`) are the only thing stopping a Help flood from using it up; the function does not add its own counter. Over a cap the row stays pending. Resend plan tier is UNVERIFIED.
- No idempotency key is sent to Resend. If the function dies between a successful send and the finish call, the row is reclaimed after 10 minutes and one duplicate email can follow. That is accepted over the alternative of replaying a stored failure.
- Resend bounce and complaint handling is not implemented.

## Privacy and logging

- Logs carry fixed phrases and error codes only (`mazer-help-notify: claim failed: RPC_HTTP_500`). The message, the player's email, the secret, the service key and the provider response body are never logged or returned.
- `pg_net` request logs contain only the row id.
- The Privacy text says every Help message is emailed to the support inbox through Resend and Google (Gmail) and lists the new stored fields; `tests/presence-contract.test.mjs` pins those claims.

## Local commands

- `npm run test:mazer-help-notify` runs the hermetic tests (also part of `npm run verify`).

## Files

- `supabase/functions/mazer-help-notify/`: `index.ts` (Deno entry), `handler.mjs` (contract), `render.mjs` (email).
- `supabase/functions/auth-send-email/resend.mjs`: shared sender. Additive changes only: optional `reply_to`, optional `timeoutMs`, and `SendError.providerStatus` (a number).
- `tests/mazer-help-notify-contract.test.mjs`.
