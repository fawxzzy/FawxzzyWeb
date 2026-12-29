import { apps } from "@/data/apps";
import { authThemes } from "../../supabase/functions/_shared/auth-theme.mjs";
import { productIdentity } from "@/config/product";
import { isOAuthAppId, oauthApps } from "@/lib/auth/oauth-apps.mjs";
import { assertSiteRootPath } from "@/lib/site-path";

function requireAppOrigin(slug: "fitness" | "mazer") {
  const app = apps.find((candidate) => candidate.slug === slug);
  if (!app) throw new Error(`Missing ${slug} origin contract.`);
  const compatibility = app.origin.preserveOnCutover[0];
  if (!compatibility) throw new Error(`Missing ${slug} compatibility origin.`);
  return {
    compatibility,
    current: app.origin.current,
    planned: app.origin.plannedCanonical,
  };
}

const fitnessOrigin = requireAppOrigin("fitness");
const mazerOrigin = requireAppOrigin("mazer");

export type AccountExperienceContextId = "website" | "fitness" | "mazer" | "finance";

export type AccountExperienceContext = {
  accentRgb: string;
  consumerIntegration: "active" | "pending";
  destinationOrigin: string;
  id: AccountExperienceContextId;
  legalLinks: ReadonlyArray<{
    href: string;
    label: string;
  }>;
  productName: string;
};

export const accountContract = {
  canonicalOrigin: "https://account.fawxzzy.com",
  publicHubOrigin: "https://fawxzzy.com",
  loginPath: "/login",
  accountPath: "/account",
  confirmPath: "/auth/confirm",
  callbackPath: "/auth/callback",
  recoveryPath: "/reset-password?recovery=1",
  productOrigins: {
    fitness: fitnessOrigin.planned,
    mazer: mazerOrigin.planned,
    // Fawxzzy Finance's origin comes from the OAuth app registry, the one place that also owns its
    // redirect URI. Its catalog entry (src/data/apps.ts) must name the same origin: a test pins it.
    finance: oauthApps.finance.origin,
  },
  compatibilityOrigins: {
    fitness: fitnessOrigin.compatibility,
    mazer: mazerOrigin.compatibility,
  },
  localTestOrigins: [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:3210",
    "http://127.0.0.1:3210",
    "http://localhost:4312",
    "http://127.0.0.1:4312",
    "http://localhost:4313",
    "http://127.0.0.1:4313",
  ],
  storageKey: "fawxzzy.account.auth.v1",
  authGenerationKey: "fawxzzy.account.auth-generation.v1",
  rememberedIdentityKey: "fawxzzy.account.remembered-identity.v1",
  callbackStateKey: "fawxzzy.account.callback.state.v1",
  callbackReceiptPrefix: "fawxzzy.account.callback.receipt.v1",
  confirmationStateKey: "fawxzzy.account.confirmation.state.v1",
} as const;

/**
 * Accent and product marker below come from the shared auth theme tokens
 * (supabase/functions/_shared/auth-theme.mjs) that the auth email renderer also
 * reads; the auth-email parity test keeps both in sync.
 *
 * Presentation-only account contexts. These values may change copy, color,
 * legal destinations, and the eventual allowlisted return destination. They
 * never select an Auth provider, callback, session, or credential boundary.
 * Every registered presentation is safe to render on the account host. Fitness
 * Fitness consumer integration is active only through the separately
 * source-bound runtime activation contract. Mazer remains pending until its
 * owner repository adopts the broker contract from a reviewed exact head.
 */
export const accountExperienceContexts: Record<
  AccountExperienceContextId,
  AccountExperienceContext
> = {
  website: {
    accentRgb: authThemes.website.accentRgb,
    consumerIntegration: "active",
    destinationOrigin: accountContract.publicHubOrigin,
    id: "website",
    legalLinks: [
      {
        href: new URL("/privacy", productIdentity.canonicalOrigin).href,
        label: "Privacy",
      },
      {
        href: new URL("/terms", productIdentity.canonicalOrigin).href,
        label: "Terms",
      },
    ],
    productName: authThemes.website.kicker,
  },
  fitness: {
    accentRgb: authThemes.fitness.accentRgb,
    consumerIntegration: "active",
    destinationOrigin: accountContract.productOrigins.fitness,
    id: "fitness",
    legalLinks: [
      {
        href: new URL("/privacy", fitnessOrigin.current).href,
        label: "Privacy",
      },
      {
        href: new URL("/terms", fitnessOrigin.current).href,
        label: "Terms",
      },
    ],
    productName: authThemes.fitness.kicker,
  },
  mazer: {
    accentRgb: authThemes.mazer.accentRgb,
    consumerIntegration: "pending",
    destinationOrigin: accountContract.productOrigins.mazer,
    id: "mazer",
    legalLinks: [
      {
        href: new URL("/legal/mazer/privacy", productIdentity.canonicalOrigin).href,
        label: "Privacy",
      },
      {
        href: new URL("/legal/mazer/terms", productIdentity.canonicalOrigin).href,
        label: "Terms",
      },
    ],
    productName: authThemes.mazer.kicker,
  },
  finance: {
    accentRgb: authThemes.finance.accentRgb,
    consumerIntegration: "pending",
    destinationOrigin: accountContract.productOrigins.finance,
    id: "finance",
    legalLinks: [
      {
        href: new URL("/privacy", oauthApps.finance.origin).href,
        label: "Privacy",
      },
      {
        href: new URL("/terms", oauthApps.finance.origin).href,
        label: "Terms",
      },
    ],
    productName: authThemes.finance.kicker,
  },
};

export function resolveAccountExperienceContext(rawContext: unknown) {
  if (typeof rawContext !== "string") return accountExperienceContexts.website;
  if (!Object.prototype.hasOwnProperty.call(accountExperienceContexts, rawContext)) {
    return accountExperienceContexts.website;
  }

  return accountExperienceContexts[rawContext as AccountExperienceContextId];
}

export type AccountAuthIntent = "login" | "signup";

/**
 * Which form the sign-in screen opens on. `?intent=signup` opens "Create Account" so a product
 * (Fitness) can send a browser straight to the one portal sign-up surface; every other value,
 * including a repeated or differently-cased `intent`, opens sign-in. It selects presentation only:
 * it never changes the Auth provider, the return allowlist, or the handoff, and the person can
 * still switch forms with the on-screen link. Same single-value rule as the `app` context key.
 */
export function resolveAccountAuthIntent(rawIntents: readonly string[]): AccountAuthIntent {
  return rawIntents.length === 1 && rawIntents[0] === "signup" ? "signup" : "login";
}

export const accountUrls = {
  login: `${accountContract.canonicalOrigin}${accountContract.loginPath}`,
  account: `${accountContract.canonicalOrigin}${accountContract.accountPath}`,
  confirm: `${accountContract.canonicalOrigin}${accountContract.confirmPath}`,
  callback: `${accountContract.canonicalOrigin}${accountContract.callbackPath}`,
  recovery: `${accountContract.canonicalOrigin}${accountContract.recoveryPath}`,
} as const;

/** True for an experience context that is a registered OAuth app (the registry decides, not a name list). */
export function isOAuthAppContext(contextId: AccountExperienceContextId) {
  return isOAuthAppId(contextId);
}

/** An OAuth app (Mazer, Fawxzzy Finance) sign-in that must come back to the consent page afterwards. */
function isOAuthContinuation(
  contextId: AccountExperienceContextId,
  returnTarget?: string,
) {
  return isOAuthAppContext(contextId) && returnTarget === "/oauth/authorize";
}

export function accountRecoveryUrl(
  contextId: AccountExperienceContextId,
  returnTarget?: string,
) {
  const url = new URL(accountContract.recoveryPath, accountContract.canonicalOrigin);
  if (contextId !== "website") url.searchParams.set("app", contextId);
  if (isOAuthContinuation(contextId, returnTarget)) {
    url.searchParams.set("returnTo", returnTarget!);
  }
  return url.href;
}

/**
 * Signed-out password reset by USERNAME (design direction #9). Live since 2026-11-15 (SQL applied, Edge Function
 * username-password-reset deployed and dark-verified). Rollback: set it back to false (the signed-out
 * form returns to asking for the email), then delete the function and run the rollback SQL. Local
 * test fixtures (`auth_test`) show the username form regardless, except `auth_test=reset-email-legacy`.
 */
export const RESET_BY_USERNAME_LIVE = true;

/**
 * Delete account on the signed-in account page. Live since 2026-11-16: account_api.account_delete_self v2
 * (supabase/proposed/20261116090000_account_delete_self_v2.sql) is applied and dry-run proven. Rollback:
 * set it back to false (the row disappears and the page is unchanged). Local test fixtures (`auth_test`)
 * show the row regardless, except `auth_test=delete-off`.
 */
export const DELETE_ACCOUNT_LIVE = true;

export function accountConfirmUrl(
  contextId: AccountExperienceContextId,
  state?: string,
  returnTarget?: string,
) {
  if (contextId === "website") return accountUrls.confirm;
  const context = accountExperienceContexts[contextId];
  const url = new URL(accountContract.confirmPath, accountContract.canonicalOrigin);
  url.searchParams.set("app", contextId);
  url.searchParams.set(
    "returnTo",
    isOAuthContinuation(contextId, returnTarget)
      ? returnTarget!
      : new URL("/", context.destinationOrigin).href,
  );
  if (state) url.searchParams.set("state", state);
  return url.href;
}

/**
 * Where the email-change link returns. Supabase matches the Redirect URLs allow list exactly
 * (query string included), so this MUST be one of the allow-listed confirm URLs: the same fixed
 * form as the sign-up confirm URL (with the fixed product-home `returnTo` for fitness/mazer, no
 * `state`). The confirm route never follows that `returnTo` for an email_change token: it always
 * lands on the account page with its notice, in the `app` skin.
 */
export function accountEmailChangeUrl(contextId: AccountExperienceContextId) {
  return accountConfirmUrl(contextId);
}

export type RuntimeOriginKind =
  | "account"
  | "hub"
  | "local-test"
  | "preview"
  | "foreign";

export function classifyRuntimeOrigin(rawOrigin: string): RuntimeOriginKind {
  try {
    const origin = new URL(rawOrigin).origin;
    if (origin === accountContract.canonicalOrigin) return "account";
    if (origin === accountContract.publicHubOrigin) return "hub";
    if (accountContract.localTestOrigins.some((candidate) => candidate === origin)) {
      return "local-test";
    }

    const url = new URL(origin);
    if (url.protocol === "https:" && url.hostname.endsWith(".vercel.app")) {
      return "preview";
    }
  } catch {
    return "foreign";
  }

  return "foreign";
}

export function isLocalAuthTestOrigin(rawOrigin: string) {
  return classifyRuntimeOrigin(rawOrigin) === "local-test";
}

export function isLiveAccountAdapterOrigin(rawOrigin: string) {
  const kind = classifyRuntimeOrigin(rawOrigin);
  return kind === "account" || kind === "local-test";
}

/**
 * Projects is the owner's private view and works only on the account origin,
 * where the Auth session lives. Other origins send visitors here.
 */
export const accountProjectsUrl = `${accountContract.canonicalOrigin}/projects`;

/**
 * The account-only pages: every route that renders `AccountPortal` (keyed by its `mode`) or the
 * Mazer authorization page. They work only on the account origin, where the Auth adapter runs.
 * This is the one list: `accountHostRedirectUrl` redirects nothing else, and
 * tests/site-nav-home.test.mjs fails when a page under src/app renders
 * the portal or the authorization page at a path that is not here (or a path here has no page).
 */
export const accountHostOnlyPaths = {
  login: accountContract.loginPath,
  account: accountContract.accountPath,
  reset: "/reset-password",
  signout: "/signout",
  callback: accountContract.callbackPath,
  confirm: accountContract.confirmPath,
  oauthAuthorize: "/oauth/authorize",
} as const;

const accountHostOnlyPathSet = new Set<string>(Object.values(accountHostOnlyPaths));

/** True for an account-only page path, with or without one trailing slash; never a prefix match. */
export function isAccountHostOnlyPath(pathname: string) {
  const bare = pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
  return accountHostOnlyPathSet.has(bare);
}

/**
 * Where an account-only page (sign-in, account, reset, sign-out, the email-link landings, Mazer
 * authorization) should send this browser instead of rendering. Those pages are in every
 * deployment's static export, so the public hub (fawxzzy.com; www.fawxzzy.com already 308s to it
 * at the provider) serves them too, but the Auth adapter runs only on the account origin and the
 * hub copy showed "Sign-in is unavailable right now". On the hub, for a path in
 * `accountHostOnlyPaths`, the answer is the same path, query and hash on the account origin (a
 * `returnTo`, `app` or link token survives). Any other hub path, and every other origin (the
 * account origin itself, local test, preview, foreign), gets null, so the helper cannot be used to
 * bounce an arbitrary hub page and the account host can never loop. The path is set on a URL
 * object, never parsed relative to a base, so a path that starts with "//" cannot change the host.
 */
export function accountHostRedirectUrl(rawHref: string): string | null {
  let current: URL;
  try {
    current = new URL(rawHref);
  } catch {
    return null;
  }
  if (classifyRuntimeOrigin(current.origin) !== "hub") return null;
  if (!isAccountHostOnlyPath(current.pathname)) return null;
  const target = new URL(accountContract.canonicalOrigin);
  target.pathname = current.pathname;
  target.search = current.search;
  target.hash = current.hash;
  return target.href;
}

/** The account-origin URL of a fixed site path (see `assertSiteRootPath`: no "//host" path). */
export function accountCanonicalUrl(path: string) {
  assertSiteRootPath(path);
  return new URL(path, accountContract.canonicalOrigin).href;
}
