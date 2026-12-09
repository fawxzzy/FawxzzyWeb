## 2026-12-09 - Account pages on fawxzzy.com redirect to the account host

- Type: Client navigation + tests + docs (no database, deploy config, DNS or env effect)
- WHAT changed:
  - `src/config/account.ts`: `accountHostRedirectUrl(href)` returns the same path, query and hash on `https://account.fawxzzy.com` when the origin is the public hub (`classifyRuntimeOrigin` = `hub`), and null everywhere else (account host, local test, preview, foreign), so the account host cannot loop. The path is set on a URL object, so a `//host` path cannot change the host.
  - `src/components/account/use-account-host-redirect.ts`: after hydration, `window.location.replace` to that URL.
  - `src/components/account/account-portal.tsx`: `AccountPortal` (login, account, reset, signout, callback, confirm) renders nothing and mounts no panel while leaving, so no panel reads or scrubs the address first.
  - `src/components/account/mazer-oauth-authorization.tsx`: on the hub the authorization flow never starts; the request leaves with its `authorization_id` instead of bouncing to Mazer with "unavailable".
  - `tests/site-nav-home.test.mjs` (unit) and `tests/e2e/account-host-redirect.spec.ts` (local build served under the real origins).
- WHY it changed: `https://fawxzzy.com/login` showed "Sign-in is unavailable right now". Every account page is in the one static export, but `resolvePortalAuthAdapter` (`src/lib/auth/browser-adapter.ts`) is live only on the account origin, so the hub copy fell to `setup-pending` and `LoginPanel` showed `signin.unavailable`. Owner decision (Zac, 2026-12-09): redirect instead of the dead end.
- Rule: an account-only page on a non-account production origin sends the browser to the account origin; it never renders a setup-pending dead end. One origin check (`classifyRuntimeOrigin`) decides, as for `SiteHomeLink`.
- Evidence: `node --test tests/site-nav-home.test.mjs`; `npx playwright test tests/e2e/account-host-redirect.spec.ts` (chromium + mobile-webkit).
- Not verified: the live hosts (only after deploy) and a real phone.
