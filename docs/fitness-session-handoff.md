# Fitness session handoff v1 (source preparation)

Status: active in source and pending the paired verified production release.
No database, provider, credential, or production changes are made by this
source candidate. Fitness owns the consumer and durable challenge store.
Socials owns the portal producer.

## Wire contract

1. After successful portal authentication, POST JSON `{returnTo}` to
   `https://fitness.fawxzzy.com/auth/session-handoff`, credentials included.
   The only permitted return paths are `/`, `/entry`, `/today`; others normalize
   to `/entry`. No queries, fragments, foreign origins or backslashes.
2. Fitness must first prove its active master Auth/data binding and a durable
   atomic store. Unknown readiness returns unavailable without cookies/CORS.
3. Fitness creates a random 32-byte browser binding and independent random
   32-byte ID (43 base64url characters), with a server-enforced lifetime <=60s.
   Store the binding hash, ID, exact portal origin, `fitness` audience, issuer
   `https://bxtcuhkotumitoqtrcej.supabase.co/auth/v1`, expiry and normalized path.
   Set `__Host-fitness-handoff`: HttpOnly, Secure, SameSite=Lax, Path=/,
   Max-Age=60, no Domain. Return exactly
   `{ok:true,handoffId,readiness:{authProjectRef,contractVersion,handoffStore,sourceCommit},returnTo}`.
   The readiness values must identify master project `bxtcuhkotumitoqtrcej`,
   contract `fitness.auth-handoff-readiness.v1`, store state `available`, and
   the exact reviewed Fitness merge approved by the portal source.
4. Portal retrieves the current session from its existing Supabase client,
   checks the expected user has not changed, then POSTs
   `{handoffId,accessToken,refreshToken}` to Fitness `/auth/session-sync`.
   The handoff does not explicitly call refreshSession or separately re-issue
   credentials. Normal SDK renewal during getSession remains allowed; forward
   the SDK-returned current pair unchanged. Do not copy it into UI state, log
   it, or put credentials in any URL.
5. Fitness validates exact origin and binding, atomically consumes the challenge
   once, validates and rotates the session pair against master, then writes its
   HttpOnly session cookies and returns exactly
   `{ok:true,returnTo,session:{accessToken,refreshToken}}` from the stored path.
   Fitness is the only rotation authority for this handoff. The portal validates
   the exact response and token bounds, confirms the returned access token still
   names the expected user, and persists that exact returned pair through its
   existing Supabase browser client. It must not call `refreshSession` or create
   another child pair before redirect, because both products must retain the
   same final refresh lineage.

Fitness Settings opens `/account?app=fitness&returnTo=https://fitness.fawxzzy.com/settings`
(`getFitnessAccountPortalUrl("/account", "/settings")`, Fitness PR275). The portal does not reject
that link: `sanitizeReturnTarget` accepts the absolute Fitness-origin URL, the signed-in Account page
renders for the Fitness context and does not read `returnTo`, and a signed-out visit goes to
`/login?app=fitness` without it. Where a sign-in, sign-up or confirmation link does hand off with that
target, the handoff path stays closed and lands on `/entry`, because `/settings` is in neither the
portal's nor Fitness's handoff path set (Fitness `ALLOWED_RETURN_PATHS` is `/`, `/entry`, `/today`).
The relative form `/settings` is not a portal return target and falls back to the Fitness root.
Adding `/settings` to the handoff set needs both sides, Fitness first: if the portal sent `/settings`
to a Fitness build that still normalizes it to `/entry`, the echoed `returnTo` would no longer match
and the handoff would fail closed. `tests/e2e/fitness-handoff.spec.ts` pins this.

Each portal handoff is bound to the current local Auth mutation epoch and a
same-origin cross-tab Auth generation. Sign-out, account mutation, or a newer
login invalidates the attempt before its shared session write. The portal checks the epoch and
expected user before accepting the consume result, again immediately before
local persistence, and again before navigation. The browser Auth storage adapter
also fences the exact returned access-token write, so an epoch change during the
SDK's internal user lookup rejects before storage or subscriber notification.
That last epoch comparison and browser-storage write are one synchronous step.
If durable browser storage is unavailable, ordinary Auth retains its in-memory
fallback while the cross-app handoff fails closed instead of redirecting with a
session that cannot survive navigation.
Local persistence is awaited to completion rather than raced against a timer,
so a rejected timeout cannot continue later and overwrite a newer session.

Fitness email confirmations are additionally bound to the browser that started
signup. The portal stores a one-use random state in that browser's same-origin
durable storage, includes the opaque state in the approved confirmation return URL, and
refuses to verify or hand off a forwarded Fitness confirmation when the state is
absent or different. The state is consumed before verification; a failed or
cross-browser attempt must start again.

Both POSTs use explicit JSON, credentialed CORS, no-store, no referrer, error on
redirect, a 10s request deadline and zero automatic retries. Invalid response
shapes, expired/replayed/mismatched challenges, invalid sessions, timeouts and
non-2xx responses, malformed or cross-user returned pairs, and verification or
local persistence failures fail
closed without a redirect. Users receive a safe connection error without token
details. A manual new attempt requires a new challenge, never replay.
Missing/blocked cookies must fail consume.

Both sides cap each token at 4,096 characters and the complete serialized JSON
request at 8,192 UTF-8 bytes, including field names and the challenge ID. The
portal checks these limits before sending the consume request; independent
per-token limits do not override the combined body limit. Fitness enforces MIME,
declared size and streamed size before invoking its store or Auth validator.

## Sign-out and the shared refresh lineage (FF-ACCOUNT-004 W-2)

Sign-out. After a handoff both products hold one provider session. Fitness's sign-out is global
(supabase-js default scope). The portal's account-page "Sign out everywhere" link is global too
(`scope: "global"`, which revokes the refresh tokens of the person's Mazer session and other
devices; access tokens already issued live until they expire, and Mazer's own handling of a revoked
session was not checked). The portal's bottom "Sign out" button was global from W-2 until
2026-11-15; by owner decision it now ends only this device (`scope: "local"`), so it no longer
ends Fitness's session on other devices. Fitness validates its session server-side on protected pages (`getUser()` in its
`requireUser`, which sends "Auth session missing!" to `/login`; source-read, not exercised live), so
a portal sign-out is seen on Fitness's next protected page load. The portal's
own cached copy is revalidated against the provider on load and when the person returns to the page
(`validatePortalSession`, at most once per 20 s), so a Fitness sign-out is seen on the account site
without waiting for the token to expire. Neither side signs the person out because a check could
not reach the provider.

Open finding: two refreshers on one lineage (not fixed here, needs evidence first).

- Facts (source-read): the handoff leaves portal and Fitness holding the same rotated refresh token
  ("the same final refresh lineage", step 5 above). Afterwards Fitness rotates it on its own:
  `/auth/session-keepalive` forces a refresh on every app launch, its middleware refreshes inside the
  last 60 s of the access token, and its browser client auto-refreshes. The portal's supabase-js
  client (`autoRefreshToken: true`) refreshes the copy it stored at handoff whenever the stored
  access token is within 90 s of expiry, on `getSession`/`getUser`/`signOut` and on its 30 s ticker
  while a portal page is open.
- Inference (Supabase's documented refresh-token behaviour; the project's values were NOT read, the
  Dashboard is a hard stop): if Fitness has rotated the token since the handoff and the portal later
  refreshes with the older one, outside the provider's "refresh token reuse interval" (documented
  default 10 s) and with reuse detection on (documented default), the provider treats it as theft
  and revokes the whole session, signing Fitness out as well. The trigger is simple: hand off, use
  Fitness for more than an access-token lifetime, then open the account site.
- Why it is not fixed in this PR: the only code-side fix that removes the race is for the portal to
  stop refreshing a lineage it has handed to Fitness (drop its copy at expiry instead of refreshing).
  That is testable, but it changes visible behaviour (the account site and the owner's private
  Projects pages would ask for sign-in again once the handed-off access token expires) and its
  premise cannot be confirmed without the Dashboard values and a real run. The other fixes are a
  Supabase setting (a longer reuse interval narrows but does not remove it) or giving Fitness its
  own provider session at handoff (a server-side mint, which this static portal cannot do).
- Test to run before choosing (V0): sign in on the portal with `claude1`, complete the Fitness
  handoff, force `/auth/session-keepalive` in Fitness twice, wait past the access-token lifetime,
  open the portal `/account`, then Fitness `/today`; record who is signed in. Also read, with
  Zac's Dashboard login, the project's reuse-detection toggle, reuse interval and JWT expiry.

## Boundaries and acceptance

### Release dependency order

Before any Fitness production cutover, the deployed portal must accept the
candidate's exact merged commit in `FITNESS_HANDOFF_ACTIVATION`. Public login
rendering alone cannot prove this: the portal checks `readiness.sourceCommit`
before retrieving credentials. An unlisted candidate must block the release.

The seven-source transition list includes the Fitness main commit
`a07ec0b63e55c8547a45c8b0e99d99b35c05290a` (PR342 session logger Maximum update depth fix) as the current source. It retains
`82188e7d4e1277daeeb5b233e1304b8d72d17e05` (the production build before this release) as the rollback source,
`0c00bdfd34f29216c396af87d5bdd25cf7622665` (PR333 sign-up name precheck),
`2c761f0575da0b3456de84e1ea08df20eaa57932` (PR332),
`fe49f4ed89f52da410a944af778e67cbdc38c955` (PR330 routine row bottom sheet, PR331 routine-day Exercise Timer columns),
`e25e953ac40b68fe969dde6f167b397d82373e5d` (PR320-324 wave 2),
`2eaa14a8ba442d84075adf96a02f74cf304c2a90` (PR313-317 fix round). The oldest sources
`8a2694592012bbc92803b3e99dedc208e2f493a1`, `aea49e1cd44b44debcc4070c46eb771d5325dbc1`, `aa3e78be7c38cf2de192d464f9e5eefe568ebd62`, `dcb1dfa8edf79c05bbd7e16603c6e1a08295ed3d`, `a68b9bc8456a36a3b84d16279dc08e0bdfa1ab2b`, `02917bfb0612dce212d3aa55e0f338c0b0e6d57d`, `1ebbd945312b6d48bfbb46fad28c3134767b932c`, `b761e6527e72bbfe34386cfe49e49674610ccfec`, `9979e22faa639d4fb60d915e4a02fefded823dc3`, `d335131a8602206c5c7702ac7fd3399c26c43f35`, `3db7fe30cb397b83042950f3ef642c930a8e0b8b`, `c48235cb31b1289faafa5b734848bf4d821ff3d1`, `d6a625c4b78786b56564b5d29497050fa96183ae`, `bca97957aea3b856caff87dde99ebc959cce6c43`, `529eb6c4b01706521bb4f1f2708c583030118fa7`, `76f04dfcd66c6ebbdbbb6a65a8d516accdd6b2e3`, `2a47cd4b6b1bfb70d6d2b5b913e9f917acc4716e`, `06db3f234ee0b90c00b32507351fe1d902661bdf`, `389d4d21aa79725ba6cd716dcc84d7aa917ada3e`, `5a9ba02e2b950285342fb189d680564ce5cdc489`,
`dbb63556d8b01b383dd61d326ce551635cb8b4d8`, `0467722373da14760779392d94a212e3f10aac92` and
`c086111c4ca3374c6f0c6d57f5e090b22cb57063` were dropped.
Fitness must also expose that exact 40-hex commit through
`NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA`/`VERCEL_GIT_COMMIT_SHA` at deploy time; a CLI-only
deploy without git metadata (this project has no Git link, so pass
`--build-env`/`--env NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA=<sha>` on `vercel deploy`)
leaves readiness closed (HTTP 503).
Release and verify this portal binding first, then stage and verify the exact
Fitness candidate before switching its canonical domain. Keep the prior portal
and Fitness deployment bindings until both acceptance observations pass.
This source list is not deployment or authenticated handoff acceptance.

Run `npx playwright test tests/e2e/fitness-handoff.spec.ts` against the local
build to cover all seven accepted sources, unknown-source rejection before token
retrieval, and unchanged master/store/response constraints. Run `npm run verify`
for repository acceptance.

The portal is statically exported: do not invent a Next server route or a
Supabase provider mutation here. Fitness owns the real atomic consume adapter;
an injected in-memory fixture is not a deployable implementation. A boolean or
provider config value alone is not readiness proof. Cross-origin CORS must not
weaken Fitness's separate same-origin mirror or DELETE policy.

The portal starts only the credential-free handshake from
`https://account.fawxzzy.com`. Before the portal reads or sends a session pair,
Fitness must return the exact `fitness.auth-handoff-readiness.v1` object from
the live request. That object binds the reviewed deployed source commit, master
Auth project, and available handoff store. A legacy, non-master, malformed, or
unlisted-source response fails closed before credential retrieval. This includes
an unlisted rollback source. A reviewed retained rollback is accepted only while
its exact commit remains in the release allowlist; the master-project and
handoff-store checks still apply.
Local adapters never transmit synthetic credentials to live services. Website
and Mazer continuations remain unchanged by this Fitness-only activation.

Acceptance must cover native login and portal sign-in, Fitness cookie creation,
entry, first authenticated data read, navigation, refresh persistence and
sign-out on desktop and standalone mobile. Test replay, concurrent consumption,
expiry, denied cookies, hostile origins/returns, malformed results, and data
errors without session clearing. PR181 must actually be in the deployed Fitness
artifact; passing local tests is not a production outage fix.

Rule: dependency readiness gates runtime activation, not isolated source and
fixture preparation. Never report a disabled candidate as a working login.

## Joint durable-store integration

`tests/e2e/fitness-handoff-integration.spec.ts` joins the actual portal producer
to the Fitness-owned local receiver and persistent store. Set
`FITNESS_HANDOFF_INTEGRATION_ORIGIN` to an explicit `http://127.0.0.1:<port>`
fixture; other hosts, credentials, paths, queries and fragments are rejected.
The fixture must attest `fitness-handoff-local-integration-v1` synthetic mode
before any test sends the fixed synthetic session pair. No production request
override or activation is added to the application.

The integration tests cover begin-before-session retrieval, binding-cookie
transfer, returned-session persistence before navigation, missing binding, and
replay after success.
They are skipped when the fixture is absent; skipped tests are not acceptance.
Fitness's actual store tests must separately prove concurrent consume and
process-restart persistence. The fixture attestation alone is not proof of
durability. Even a passing local join does not prove real browser cookie policy,
master Auth validation, production backend installation or existing-user data
access; those remain explicit release acceptance requirements.

Supabase session retrieval reference:
https://supabase.com/docs/reference/javascript/auth-getsession
The retrieved pair is only transport input; Fitness must independently verify
the session, not trust browser-stored user claims.
