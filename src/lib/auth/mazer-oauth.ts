import {
  expectedOAuthClientId,
  oauthAppForOrigin,
  oauthApps,
  oauthAppIds,
  resolveOAuthApp,
  type OAuthApp,
  type OAuthAppId,
} from "./oauth-apps.mjs";

/**
 * The OAuth path is shared by every registered app (`./oauth-apps`: Mazer, Fawxzzy Finance). The
 * `Mazer`-named exports below keep their exact behavior for Mazer (the pending-authorization cookie
 * and API path keep their Mazer names so a request in flight survives a deploy); the `OAuth`-named
 * ones take the registry app.
 */
export const MAZER_OAUTH_AUTHORIZATION_PATH = "/oauth/authorize";
export const MAZER_OAUTH_PENDING_API_PATH = "/api/account/mazer-oauth-pending";
export const MAZER_OAUTH_PENDING_COOKIE = "__Host-fawxzzy-mazer-oauth-pending";
export const MAZER_OAUTH_REDIRECT_URI: string = oauthApps.mazer.redirectUri;
export const MAZER_OAUTH_SCOPE: string = oauthApps.mazer.scope;
export const MAZER_OAUTH_PENDING_TTL_MS = 15 * 60 * 1000;

const AUTHORIZATION_ID_PATTERN = /^[A-Za-z0-9_-]{16,512}$/;
const AUTH_GENERATION_PATTERN = /^[a-f0-9]{64}$/;
const ACCESS_TOKEN_PATTERN = /^[A-Za-z0-9._~-]+$/;
const STATE_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const APPROVAL_QUERY_KEYS = new Set(["code", "state"]);
const DENIAL_QUERY_KEYS = new Set(["error", "error_description", "state"]);
const REDIRECT_MAX_BYTES = 4_096;
const CODE_MAX_LENGTH = 2_048;
const ACCESS_TOKEN_MAX_LENGTH = 8_192;
export const MAZER_OAUTH_DENIAL_DESCRIPTION = "User denied the request";

export type MazerOAuthAuthorizationDetails = {
  clientId: string;
  clientName: string;
  redirectUri: string;
  scope: string;
  userId: string;
};

export type OAuthAuthorizationDetails = MazerOAuthAuthorizationDetails;

export type MazerOAuthAuthorizationResult =
  | { kind: "authorization"; details: MazerOAuthAuthorizationDetails }
  | { kind: "redirect"; redirectUrl: string };

export type PendingMazerOAuthAuthorization = {
  authorizationId: string;
  authGeneration: string;
  expiresAt: number;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasExactKeys(value: Record<string, unknown>, keys: readonly string[]) {
  const actual = Object.keys(value).sort();
  const expected = [...keys].sort();
  return actual.length === expected.length && actual.every((key, index) => key === expected[index]);
}

export function isValidMazerAuthorizationId(value: unknown): value is string {
  return typeof value === "string" && AUTHORIZATION_ID_PATTERN.test(value);
}

export function isValidAuthGeneration(value: unknown): value is string {
  return typeof value === "string" && AUTH_GENERATION_PATTERN.test(value);
}

export function isValidOAuthAccessToken(value: unknown): value is string {
  return typeof value === "string" &&
    value.length >= 16 &&
    value.length <= ACCESS_TOKEN_MAX_LENGTH &&
    ACCESS_TOKEN_PATTERN.test(value);
}

export function parsePendingMazerOAuthAuthorization(
  value: unknown,
  now = Date.now(),
): PendingMazerOAuthAuthorization | null {
  if (
    !isRecord(value) ||
    !hasExactKeys(value, ["authorizationId", "authGeneration", "expiresAt"]) ||
    !isValidMazerAuthorizationId(value.authorizationId) ||
    !isValidAuthGeneration(value.authGeneration) ||
    typeof value.expiresAt !== "number" ||
    !Number.isSafeInteger(value.expiresAt) ||
    value.expiresAt <= now ||
    value.expiresAt > now + MAZER_OAUTH_PENDING_TTL_MS
  ) {
    return null;
  }

  return {
    authorizationId: value.authorizationId,
    authGeneration: value.authGeneration,
    expiresAt: value.expiresAt,
  };
}

export async function storePendingMazerOAuthAuthorization(
  authorizationId: string,
  authGeneration: string,
) {
  if (!isValidMazerAuthorizationId(authorizationId) || !isValidAuthGeneration(authGeneration)) {
    return false;
  }
  const response = await fetch(MAZER_OAUTH_PENDING_API_PATH, {
    body: JSON.stringify({ authorizationId, authGeneration }),
    cache: "no-store",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    method: "POST",
  });
  return response.ok;
}

export async function rebindPendingMazerOAuthAuthorization(authGeneration: string) {
  if (!isValidAuthGeneration(authGeneration)) return false;
  const response = await fetch(MAZER_OAUTH_PENDING_API_PATH, {
    body: JSON.stringify({ authGeneration }),
    cache: "no-store",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    method: "PATCH",
  });
  return response.ok;
}

function oauthGatewayHeaders(accessToken: string, authGeneration: string) {
  if (!isValidOAuthAccessToken(accessToken) || !isValidAuthGeneration(authGeneration)) {
    return null;
  }
  return {
    Authorization: `Bearer ${accessToken}`,
    "X-Fawxzzy-Auth-Generation": authGeneration,
  };
}

export async function readPendingMazerOAuthAuthorization(
  accessToken: string,
  authGeneration: string,
) {
  const headers = oauthGatewayHeaders(accessToken, authGeneration);
  if (!headers) throw new Error("Authorization session unavailable.");
  const response = await fetch(MAZER_OAUTH_PENDING_API_PATH, {
    cache: "no-store",
    credentials: "same-origin",
    headers,
    method: "GET",
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("Pending authorization unavailable.");
  return parseMazerOAuthGatewayResult(await response.json().catch(() => null));
}

export async function decidePendingMazerOAuthAuthorization(
  action: "approve" | "deny",
  accessToken: string,
  authGeneration: string,
) {
  const authHeaders = oauthGatewayHeaders(accessToken, authGeneration);
  if (!authHeaders) throw new Error("Authorization session unavailable.");
  const response = await fetch(MAZER_OAUTH_PENDING_API_PATH, {
    body: JSON.stringify({ action, authGeneration }),
    cache: "no-store",
    credentials: "same-origin",
    headers: { ...authHeaders, "Content-Type": "application/json" },
    method: "PUT",
  });
  if (!response.ok) throw new Error("Authorization decision unavailable.");
  const value = await response.json().catch(() => null);
  if (!isRecord(value) || !hasExactKeys(value, ["redirectUrl"]) || typeof value.redirectUrl !== "string") {
    throw new Error("Authorization decision unavailable.");
  }
  return value.redirectUrl;
}

export async function clearPendingMazerOAuthAuthorization() {
  const response = await fetch(MAZER_OAUTH_PENDING_API_PATH, {
    cache: "no-store",
    credentials: "same-origin",
    method: "DELETE",
  });
  if (!response.ok && response.status !== 404) {
    throw new Error("Pending authorization unavailable.");
  }
}

export function normalizeMazerOAuthProviderResult(
  value: unknown,
  expectedAuthorizationId: string,
): MazerOAuthAuthorizationResult | null {
  if (!isRecord(value) || !isValidMazerAuthorizationId(expectedAuthorizationId)) return null;
  if (typeof value.redirect_url === "string") {
    return { kind: "redirect", redirectUrl: value.redirect_url };
  }
  if (
    value.authorization_id !== expectedAuthorizationId ||
    typeof value.redirect_uri !== "string" ||
    typeof value.scope !== "string" ||
    !isRecord(value.client) ||
    typeof value.client.id !== "string" ||
    (value.client.name !== undefined && typeof value.client.name !== "string") ||
    !isRecord(value.user) ||
    typeof value.user.id !== "string"
  ) {
    return null;
  }

  return {
    kind: "authorization",
    details: {
      clientId: value.client.id,
      // Supabase omits an unset display name; client ID remains authoritative.
      clientName: value.client.name ?? "",
      redirectUri: value.redirect_uri,
      scope: value.scope,
      userId: value.user.id,
    },
  };
}

export function parseMazerOAuthGatewayResult(value: unknown): MazerOAuthAuthorizationResult | null {
  if (!isRecord(value) || typeof value.kind !== "string") return null;
  if (
    value.kind === "redirect" &&
    hasExactKeys(value, ["kind", "redirectUrl"]) &&
    typeof value.redirectUrl === "string"
  ) {
    return { kind: "redirect", redirectUrl: value.redirectUrl };
  }
  if (
    value.kind !== "authorization" ||
    !hasExactKeys(value, ["kind", "details"]) ||
    !isRecord(value.details) ||
    !hasExactKeys(value.details, [
      "clientId",
      "clientName",
      "redirectUri",
      "scope",
      "userId",
    ]) ||
    typeof value.details.clientId !== "string" ||
    typeof value.details.clientName !== "string" ||
    typeof value.details.redirectUri !== "string" ||
    typeof value.details.scope !== "string" ||
    typeof value.details.userId !== "string"
  ) {
    return null;
  }
  return {
    kind: "authorization",
    details: {
      clientId: value.details.clientId,
      clientName: value.details.clientName,
      redirectUri: value.details.redirectUri,
      scope: value.details.scope,
      userId: value.details.userId,
    },
  };
}

export function expectedMazerOAuthClientId(runtimeOrigin: string) {
  return expectedOAuthClientId(oauthApps.mazer, runtimeOrigin);
}

/**
 * The registered app (Mazer or Fawxzzy Finance) a provider-reported authorization is exactly for:
 * exact client id, exact redirect URI, exact scope, and a name that is empty or the app's own. Null
 * for every other client, so an unknown client is refused rather than approved or followed.
 */
export function resolveOAuthAuthorizationApp(
  details: Partial<OAuthAuthorizationDetails> | null | undefined,
  runtimeOrigin: string,
): OAuthApp | null {
  return details ? resolveOAuthApp(details, runtimeOrigin) : null;
}

export function isExpectedMazerOAuthAuthorization(
  details: MazerOAuthAuthorizationDetails,
  runtimeOrigin: string,
) {
  return resolveOAuthApp(details, runtimeOrigin)?.id === "mazer";
}

/**
 * Explicit first-party allowlist. A request skips the consent card only when the
 * provider-reported client id AND redirect URI are both exact members of these
 * lists. No name, prefix, substring, or pattern matching is used for identity.
 */
export const FIRST_PARTY_MAZER_REDIRECT_URIS: readonly string[] = [MAZER_OAUTH_REDIRECT_URI];

export function firstPartyMazerOAuthClientIds(runtimeOrigin: string): readonly string[] {
  const clientId = expectedMazerOAuthClientId(runtimeOrigin);
  return clientId ? [clientId] : [];
}

function shouldAutoApproveOAuthFor(
  app: OAuthApp,
  details: Partial<OAuthAuthorizationDetails> | null | undefined,
  runtimeOrigin: string,
  sessionUserId: string | null | undefined,
) {
  if (
    !details ||
    typeof details.clientId !== "string" ||
    typeof details.redirectUri !== "string" ||
    typeof details.scope !== "string" ||
    typeof details.userId !== "string" ||
    typeof sessionUserId !== "string" ||
    !sessionUserId ||
    details.userId !== sessionUserId ||
    (details.clientName !== undefined && typeof details.clientName !== "string")
  ) {
    return false;
  }
  const clientId = expectedOAuthClientId(app, runtimeOrigin);
  return (
    app.firstParty &&
    Boolean(clientId) &&
    details.clientId === clientId &&
    details.redirectUri === app.redirectUri &&
    details.scope === app.scope &&
    (details.clientName === undefined || details.clientName === "" || details.clientName === app.clientName)
  );
}

export function shouldAutoApproveMazerOAuth(
  details: Partial<MazerOAuthAuthorizationDetails> | null | undefined,
  runtimeOrigin: string,
  sessionUserId: string | null | undefined,
) {
  return shouldAutoApproveOAuthFor(oauthApps.mazer, details, runtimeOrigin, sessionUserId);
}

/** True when the details are exactly one first-party registered app's, for this signed-in user. */
export function shouldAutoApproveOAuth(
  details: Partial<OAuthAuthorizationDetails> | null | undefined,
  runtimeOrigin: string,
  sessionUserId: string | null | undefined,
) {
  return oauthAppIds.some((id) =>
    shouldAutoApproveOAuthFor(oauthApps[id], details, runtimeOrigin, sessionUserId),
  );
}

/**
 * Where a stopped authorization sends the player: the app's own sign-in, which lives at the app's
 * exact registered redirect origin (a constant from the registry, never a value from the request or
 * the provider), with one key from a closed set so the app can say why. `expired`: the request was
 * invalid, expired or belonged to another session; `unavailable`: the account service failed. An
 * app ignores an unknown `notice` (it is not an OAuth callback key), so an older app simply shows
 * its sign-in.
 */
export const MAZER_SIGN_IN_NOTICE_PARAM = "notice";
export type MazerSignInNotice = "expired" | "unavailable";
export type OAuthSignInNotice = MazerSignInNotice;

export function oauthSignInNoticeUrl(appId: OAuthAppId, notice: OAuthSignInNotice) {
  const url = new URL(oauthApps[appId].redirectUri);
  url.searchParams.set(MAZER_SIGN_IN_NOTICE_PARAM, notice === "unavailable" ? "unavailable" : "expired");
  return url.href;
}

export function mazerSignInNoticeUrl(notice: MazerSignInNotice) {
  return oauthSignInNoticeUrl("mazer", notice);
}

/**
 * A redirect the provider returned is followed only when it is on a registered app's exact
 * origin (`appId` narrows it to one app; without it any registered app's origin passes, which is
 * all the pending API can know: it never learns the client before the decision).
 */
function parseBoundedRedirect(value: unknown, appId?: OAuthAppId) {
  if (typeof value !== "string" || new TextEncoder().encode(value).byteLength > REDIRECT_MAX_BYTES) {
    return null;
  }
  try {
    const url = new URL(value);
    const app = appId ? oauthApps[appId] : oauthAppForOrigin(url.origin);
    if (
      !app ||
      url.origin !== new URL(app.redirectUri).origin ||
      url.pathname !== "/" ||
      url.username ||
      url.password ||
      url.hash
    ) {
      return null;
    }
    return url;
  } catch {
    return null;
  }
}

function hasExactSearchKeys(url: URL, expectedKeys: Set<string>) {
  const keys = [...url.searchParams.keys()];
  return keys.length === expectedKeys.size &&
    keys.every((key) => expectedKeys.has(key)) &&
    [...expectedKeys].every((key) => url.searchParams.getAll(key).length === 1);
}

export function sanitizeOAuthApprovalRedirect(value: unknown, appId?: OAuthAppId) {
  const url = parseBoundedRedirect(value, appId);
  if (!url || !hasExactSearchKeys(url, APPROVAL_QUERY_KEYS)) return null;
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!code || code.length > CODE_MAX_LENGTH || !state || !STATE_PATTERN.test(state)) return null;
  return url.href;
}

export function sanitizeOAuthDenialRedirect(value: unknown, appId?: OAuthAppId) {
  const url = parseBoundedRedirect(value, appId);
  if (!url || !hasExactSearchKeys(url, DENIAL_QUERY_KEYS)) return null;
  const error = url.searchParams.get("error");
  const errorDescription = url.searchParams.get("error_description");
  const state = url.searchParams.get("state");
  if (
    error !== "access_denied" ||
    errorDescription !== MAZER_OAUTH_DENIAL_DESCRIPTION ||
    !state ||
    !STATE_PATTERN.test(state)
  ) return null;
  return url.href;
}

export function sanitizeMazerOAuthApprovalRedirect(value: unknown) {
  return sanitizeOAuthApprovalRedirect(value, "mazer");
}

export function sanitizeMazerOAuthDenialRedirect(value: unknown) {
  return sanitizeOAuthDenialRedirect(value, "mazer");
}
