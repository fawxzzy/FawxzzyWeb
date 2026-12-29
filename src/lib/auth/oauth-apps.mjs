/**
 * The account host's OAuth app registry: the ONLY apps that may sign in through
 * `/oauth/authorize` (Supabase OAuth 2.1 + PKCE, this portal is the consent screen).
 *
 * An app is identified by its exact provider client id AND its exact registered redirect URI.
 * No name, prefix, substring or pattern matching is used for identity: a client the provider
 * reports that is not in this registry is refused (nothing is approved and nothing it names is
 * followed). `clientName` is presentation only, and the provider may omit it.
 *
 * This module is plain `.mjs` with JSDoc types and no imports on purpose:
 * `api/account/mazer-oauth-pending.ts` reaches it as a plain Vercel function (ESM, explicit
 * extensions) while the Next build must resolve the same file; an `.mjs` specifier works in both
 * (same precedent as `supabase/functions/_shared/auth-theme.mjs`). It must not pull in portal config.
 *
 * Adding an app is one entry here plus its presentation context in `src/config/account.ts`
 * (`AccountExperienceContextId`); there is no second copy of the OAuth path.
 */

/**
 * @typedef {"mazer" | "finance"} OAuthAppId
 *   Same string as the matching `AccountExperienceContextId` (skin, accent, legal links).
 */

/**
 * @typedef {object} OAuthApp
 * @property {OAuthAppId} id
 * @property {string} clientName Exact display name shown on the consent screen and used to check
 *   a provider-reported name.
 * @property {string} origin The app's origin; also the only origin an approval or denial redirect
 *   may point at.
 * @property {string} redirectUri The one registered redirect URI (origin plus `/`).
 * @property {string} scope
 * @property {string} localClientId Client id used on local test origins only, so tests never
 *   depend on a production id.
 * @property {() => string | null} clientId The provider client id, or null when it is not
 *   configured. Each entry reads its own literal `process.env.NEXT_PUBLIC_*` (Next only inlines a
 *   literal name into the browser bundle).
 * @property {boolean} firstParty Skip the consent card for this app's exact client id + redirect
 *   URI (first-party apps: the person already chose to sign in inside the app). Every registered
 *   app is first-party today; the flag exists so a third-party app could never inherit it by being
 *   added.
 */

/** @type {ReadonlySet<string>} */
export const OAUTH_LOCAL_TEST_ORIGINS = new Set([
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "http://localhost:3210",
  "http://127.0.0.1:3210",
  "http://localhost:4312",
  "http://127.0.0.1:4312",
  "http://localhost:4313",
  "http://127.0.0.1:4313",
]);

const CLIENT_ID_PATTERN = /^[A-Za-z0-9_-]{8,256}$/;

/** @param {string | undefined} value */
function configuredClientId(value) {
  const trimmed = value?.trim();
  return trimmed && CLIENT_ID_PATTERN.test(trimmed) ? trimmed : null;
}

/** Fawxzzy Finance's public client in the shared Supabase project (a public client: no secret). */
export const FINANCE_OAUTH_CLIENT_ID = "0b4c11cc-5445-40ec-a9ed-33d5a6c4e28e";

export const oauthApps = /** @type {const} */ ({
  mazer: {
    id: "mazer",
    clientName: "Mazer",
    origin: "https://mazer.fawxzzy.com",
    redirectUri: "https://mazer.fawxzzy.com/",
    scope: "email",
    localClientId: "local-mazer-oauth-client",
    clientId: () => configuredClientId(process.env.NEXT_PUBLIC_MAZER_OAUTH_CLIENT_ID),
    firstParty: true,
  },
  finance: {
    id: "finance",
    clientName: "Fawxzzy Finance",
    origin: "https://finance.fawxzzy.com",
    redirectUri: "https://finance.fawxzzy.com/",
    scope: "email",
    localClientId: "local-finance-oauth-client",
    clientId: () => FINANCE_OAUTH_CLIENT_ID,
    firstParty: true,
  },
});

/** @type {Record<OAuthAppId, OAuthApp>} */
const registry = oauthApps;

/** @type {OAuthAppId[]} */
export const oauthAppIds = /** @type {OAuthAppId[]} */ (Object.keys(oauthApps));

/** The app the portal assumes before the provider has said which client is asking (Mazer's path). */
/** @type {OAuthAppId} */
export const DEFAULT_OAUTH_APP_ID = "mazer";

/** @param {unknown} value @returns {value is OAuthAppId} */
export function isOAuthAppId(value) {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(oauthApps, value);
}

/** @param {OAuthAppId} id @returns {OAuthApp} */
export function oauthApp(id) {
  return registry[id];
}

/** The provider client id this runtime expects for an app, or null when none is configured. */
/** @param {OAuthApp} app @param {string} runtimeOrigin @returns {string | null} */
export function expectedOAuthClientId(app, runtimeOrigin) {
  return OAUTH_LOCAL_TEST_ORIGINS.has(runtimeOrigin) ? app.localClientId : app.clientId();
}

/**
 * @typedef {object} OAuthClaim
 * @property {unknown} [clientId]
 * @property {unknown} [clientName]
 * @property {unknown} [redirectUri]
 * @property {unknown} [scope]
 */

/**
 * The registered app a provider-reported authorization is exactly for, or null (unknown client,
 * wrong redirect URI, wrong scope, or a name that is neither empty nor the app's own).
 * The client id alone selects the candidate; the redirect URI, scope and name must then all match
 * that same app, so one app's client id can never be paired with another app's redirect.
 */
/** @param {OAuthClaim} claim @param {string} runtimeOrigin @returns {OAuthApp | null} */
export function resolveOAuthApp(claim, runtimeOrigin) {
  if (typeof claim.clientId !== "string") return null;
  for (const id of oauthAppIds) {
    const app = registry[id];
    const expected = expectedOAuthClientId(app, runtimeOrigin);
    if (!expected || claim.clientId !== expected) continue;
    return claim.redirectUri === app.redirectUri &&
      claim.scope === app.scope &&
      (claim.clientName === "" || claim.clientName === app.clientName)
      ? app
      : null;
  }
  return null;
}

/** The registered app whose exact redirect URI this is, or null. */
/** @param {string} value @returns {OAuthApp | null} */
export function oauthAppForRedirectUri(value) {
  for (const id of oauthAppIds) {
    if (registry[id].redirectUri === value) return registry[id];
  }
  return null;
}

/** The registered app whose origin this is (exact), or null. */
/** @param {string} origin @returns {OAuthApp | null} */
export function oauthAppForOrigin(origin) {
  for (const id of oauthAppIds) {
    if (registry[id].origin === origin) return registry[id];
  }
  return null;
}

/**
 * Which app's skin the sign-in screens wear BEFORE the provider has said which client is asking
 * (the provider only answers a signed-in user). Presentation only: identity is always decided by
 * `resolveOAuthApp` on the provider's own answer. An explicit single `?app=<id>` wins, then the
 * exact origin of the referring page (the app that started the sign-in), then the default.
 */
/** @param {string} search @param {string} referrer @returns {OAuthApp | null} */
export function findOAuthAppHint(search, referrer) {
  const requested = new URLSearchParams(search).getAll("app");
  if (requested.length === 1 && isOAuthAppId(requested[0])) return registry[requested[0]];
  try {
    return referrer ? oauthAppForOrigin(new URL(referrer).origin) : null;
  } catch {
    return null; // An unparseable referrer is no hint.
  }
}

/** @param {string} search @param {string} referrer @returns {OAuthApp} */
export function resolveOAuthAppHint(search, referrer) {
  return findOAuthAppHint(search, referrer) ?? registry[DEFAULT_OAUTH_APP_ID];
}
