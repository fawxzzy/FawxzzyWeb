"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  accountContract,
  accountExperienceContexts,
  classifyRuntimeOrigin,
} from "@/config/account";
import { resolvePortalAuthAdapter } from "@/lib/auth/browser-adapter";
import { useAccountHostRedirect } from "@/components/account/use-account-host-redirect";
import { accountHostJsPanelAttribute, AccountHostNoScript } from "@/components/account/account-host-noscript";
import { loaderHoldRemainingMs } from "@/lib/auth/mazer-loader-timing";
import { authThemes } from "../../../supabase/functions/_shared/auth-theme.mjs";
import { MAZER_LOADER_ICON_DATA_URI } from "@/components/account/mazer-loader-icon";
import {
  clearPendingMazerOAuthAuthorization,
  decidePendingMazerOAuthAuthorization,
  isValidAuthGeneration,
  isValidMazerAuthorizationId,
  MAZER_OAUTH_AUTHORIZATION_PATH,
  oauthSignInNoticeUrl,
  readPendingMazerOAuthAuthorization,
  rebindPendingMazerOAuthAuthorization,
  resolveOAuthAuthorizationApp,
  sanitizeOAuthApprovalRedirect,
  sanitizeOAuthDenialRedirect,
  shouldAutoApproveOAuth,
  storePendingMazerOAuthAuthorization,
  type MazerOAuthAuthorizationDetails,
  type MazerSignInNotice,
} from "@/lib/auth/mazer-oauth";
import {
  DEFAULT_OAUTH_APP_ID,
  findOAuthAppHint,
  isOAuthAppId,
  oauthApps,
  type OAuthApp,
} from "@/lib/auth/oauth-apps.mjs";
import { AUTH_COPY, type AuthAppName } from "@/lib/auth/copy-matrix";
import {
  authAccentStyle,
  AuthDock,
  AuthHead,
  AuthLegal,
  AuthLinks,
  AuthStatus,
} from "@/components/account/auth-surface";

type AuthorizationState =
  | { kind: "loading" }
  | {
      kind: "consent";
      authGeneration: string;
      details: MazerOAuthAuthorizationDetails;
      /** The registered app the provider's own answer is for (never the presentation hint). */
      app: OAuthApp;
    }
  // The request or the provider pointed somewhere other than a registered app's exact client and
  // redirect: nothing is followed and the portal shows its own fallback screen (in the hint's skin).
  | { kind: "unsafe"; app: OAuthApp };

const emptySubscribe = () => () => undefined;

function localScenario() {
  return classifyRuntimeOrigin(window.location.origin) === "local-test"
    ? new URLSearchParams(window.location.search).get("auth_test")
    : null;
}

function loginDestination(app: OAuthApp) {
  const url = new URL(accountContract.loginPath, accountContract.canonicalOrigin);
  url.searchParams.set("app", app.id);
  url.searchParams.set("returnTo", MAZER_OAUTH_AUTHORIZATION_PATH);
  const scenario = localScenario();
  if (scenario) url.searchParams.set("auth_test", scenario);
  return `${url.pathname}${url.search}`;
}

// Keeps the loader up for Mazer's minimum hold before the page leaves, measured from its first paint.
// If the wait ended before the icon would have appeared, it returns at once (bare dark page only).
async function holdLoader() {
  const painted = performance.getEntriesByName("first-paint")[0]?.startTime ?? 0;
  const remaining = loaderHoldRemainingMs(performance.now() - painted);
  if (remaining > 0) await new Promise((resolve) => window.setTimeout(resolve, remaining));
}

function navigateToApp(destination: string) {
  forgetAppHint();
  if (classifyRuntimeOrigin(window.location.origin) === "local-test") {
    document.documentElement.dataset.oauthRedirect = destination;
  } else {
    window.location.assign(destination);
  }
}

// A stopped request (invalid, expired, another session, or the account service failing) goes back
// to the app's own sign-in with the reason, never to a portal dead end. The destination is the
// constant registered origin of a registered app plus one closed notice key: nothing from the
// request is followed.
async function returnToAppSignIn(app: OAuthApp, notice: MazerSignInNotice) {
  await clearPendingMazerOAuthAuthorization().catch(() => undefined);
  await holdLoader();
  navigateToApp(oauthSignInNoticeUrl(app.id, notice));
}

// Which app's skin the loader and the sign-in screens wear before the provider has said which
// client is asking (it only answers a signed-in user). Presentation only: the app a request is FOR
// is always decided from the provider's answer (resolveOAuthAuthorizationApp). The hint is an
// explicit `?app=` or the exact origin of the page that sent the person here; the referrer is gone
// after the first hop, so a non-default hint is also kept for this tab (session storage, a
// registry id only) until the request ends. No hint means Mazer, as before there was a second app.
const APP_HINT_STORAGE_KEY = "fawxzzy.oauth.app-hint.v1";

function readAppHint(): { app: OAuthApp; fresh: boolean } {
  const found = findOAuthAppHint(window.location.search, document.referrer);
  if (found) return { app: found, fresh: true };
  try {
    const stored = window.sessionStorage.getItem(APP_HINT_STORAGE_KEY);
    if (isOAuthAppId(stored)) return { app: oauthApps[stored], fresh: false };
  } catch {
    // Blocked storage: no stored hint.
  }
  return { app: oauthApps[DEFAULT_OAUTH_APP_ID], fresh: false };
}

function rememberAppHint(app: OAuthApp) {
  try {
    if (app.id === DEFAULT_OAUTH_APP_ID) window.sessionStorage.removeItem(APP_HINT_STORAGE_KEY);
    else window.sessionStorage.setItem(APP_HINT_STORAGE_KEY, app.id);
  } catch {
    // Blocked storage: the hint just does not survive the next page.
  }
}

function forgetAppHint() {
  try {
    window.sessionStorage.removeItem(APP_HINT_STORAGE_KEY);
  } catch {
    // Nothing stored.
  }
}

/** The registry display name as the copy matrix's `<App>` slot (the registry is the one place that spells it). */
function authAppName(app: OAuthApp): AuthAppName {
  return app.clientName as AuthAppName;
}

/** The loader for an app that is not the default: its own icon and colours, still no text. */
function OAuthAppLoader({ app }: { app: OAuthApp }) {
  return (
    <>
      <AccountHostNoScript app={app.id} />
      <div {...accountHostJsPanelAttribute} aria-busy="true" className="oauth-bare" data-oauth-app={app.id} role="status">
        <span className="sr-only">Checking your sign-in.</span>
        <div aria-hidden="true" className="oauth-bare__stage">
          <span className="oauth-bare__ring" />
          {/* eslint-disable-next-line @next/next/no-img-element -- fixed-size local branding file */}
          <img alt="" className="oauth-bare__icon" decoding="sync" height={256} src={authThemes[app.id].iconPath} width={256} />
        </div>
      </div>
    </>
  );
}

export function MazerOAuthAuthorization() {
  const started = useRef(false);
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState<AuthorizationState>({ kind: "loading" });
  const hydrated = useSyncExternalStore(emptySubscribe, () => true, () => false);
  // On the public hub the request leaves for the account origin with its authorization_id intact
  // (the loader stays up), instead of bouncing back to Mazer with "unavailable". No resolution means
  // the flow below never starts there.
  const leavingForAccountHost = useAccountHostRedirect();
  const resolution = useMemo(
    () => hydrated && !leavingForAccountHost ? resolvePortalAuthAdapter(window.location) : null,
    [hydrated, leavingForAccountHost],
  );
  const hint = useMemo(
    () => (hydrated ? readAppHint() : { app: oauthApps[DEFAULT_OAUTH_APP_ID], fresh: false }),
    [hydrated],
  );

  useEffect(() => {
    if (!resolution || started.current) return;
    started.current = true;
    let active = true;

    // The app these steps are for: the hint until the provider names the client, then the
    // registered app it named.
    let app = hint.app;
    if (hint.fresh) rememberAppHint(app);

    // Fail-closed exits. `expired` / `unavailable` go back to the app's sign-in with that notice;
    // `unsafe` (a client, redirect or provider answer that is not a registered app's exact
    // registration) stays on the portal fallback screen and follows nothing.
    const stop = async (reason: MazerSignInNotice | "unsafe") => {
      if (reason === "unsafe") {
        await clearPendingMazerOAuthAuthorization().catch(() => undefined);
        if (active) setState({ kind: "unsafe", app });
        return;
      }
      await returnToAppSignIn(app, reason);
    };

    async function start() {
      if (resolution?.status !== "ready") {
        await stop("unavailable");
        return;
      }

      const query = new URLSearchParams(window.location.search);
      const incomingIds = query.getAll("authorization_id");
      if (incomingIds.length > 0) {
        const incomingAuthorizationId = incomingIds.length === 1 ? incomingIds[0] : null;
        const authGeneration = resolution.adapter.getAuthGeneration();
        if (
          !isValidMazerAuthorizationId(incomingAuthorizationId) ||
          !isValidAuthGeneration(authGeneration)
        ) {
          await stop("expired");
          return;
        }
        const stored = await storePendingMazerOAuthAuthorization(
          incomingAuthorizationId,
          authGeneration,
        );
        if (!stored) {
          await stop("unavailable");
          return;
        }
        query.delete("authorization_id");
        // The clean address keeps the hint only when it is not the default, so a Mazer address is
        // exactly what it was before a second app existed.
        if (app.id !== DEFAULT_OAUTH_APP_ID) query.set("app", app.id);
        else query.delete("app");
        const cleanQuery = classifyRuntimeOrigin(window.location.origin) === "local-test"
          ? query.toString()
          : app.id !== DEFAULT_OAUTH_APP_ID
            ? new URLSearchParams({ app: app.id }).toString()
            : "";
        window.location.replace(
          `${MAZER_OAUTH_AUTHORIZATION_PATH}${cleanQuery ? `?${cleanQuery}` : ""}`,
        );
        return;
      }

      const authGeneration = resolution.adapter.getAuthGeneration();
      if (!isValidAuthGeneration(authGeneration)) {
        await stop("unavailable");
        return;
      }

      // Device-level auto sign-in: a portal session that already exists (from any app on this
      // device) skips sign-in, and the first-party check below approves without a card.
      const session = await resolution.adapter.getSession();
      if (!session) {
        await holdLoader();
        window.location.replace(loginDestination(app));
        return;
      }

      // A normal sign-in advances the durable generation. Rebind the hidden
      // provider handle once, without ever returning it to page JavaScript.
      const rebound = await rebindPendingMazerOAuthAuthorization(authGeneration);
      if (!rebound) {
        await stop("expired");
        return;
      }

      const accessToken = await resolution.adapter.getOAuthAccessToken(session.userId);
      if (
        resolution.adapter.getAuthGeneration() !== authGeneration ||
        (await resolution.adapter.getSession())?.userId !== session.userId
      ) {
        await stop("expired");
        return;
      }

      const result = await readPendingMazerOAuthAuthorization(accessToken, authGeneration);
      if (!result) {
        await stop("expired");
        return;
      }
      if (result.kind === "redirect") {
        const destination = sanitizeOAuthApprovalRedirect(result.redirectUrl);
        if (!destination) {
          await stop("unsafe");
          return;
        }
        await clearPendingMazerOAuthAuthorization();
        await holdLoader();
        navigateToApp(destination);
        return;
      }
      if (result.details.userId !== session.userId) {
        // Started under another account on this device: start again from the app.
        await stop("expired");
        return;
      }
      const requestedApp = resolveOAuthAuthorizationApp(result.details, window.location.origin);
      if (!requestedApp) {
        // Not a registered app's exact client, redirect URI and scope: no consent card, no approval,
        // and no redirect to anything the request named. There is no third-party consent path.
        await stop("unsafe");
        return;
      }
      app = requestedApp;
      // First-party apps (exact client id + exact redirect URI of a registered app) are
      // approved without a consent card. The local-test `oauth_consent` flag
      // exists only so the retained consent card stays testable.
      const forceConsent = classifyRuntimeOrigin(window.location.origin) === "local-test" &&
        query.get("oauth_consent") === "1";
      if (
        !forceConsent &&
        shouldAutoApproveOAuth(result.details, window.location.origin, session.userId)
      ) {
        let rawRedirect: string;
        try {
          rawRedirect = await decidePendingMazerOAuthAuthorization(
            "approve",
            accessToken,
            authGeneration,
          );
        } catch {
          // No retry and no consent card: the gateway already clears the carrier after a failed
          // decision; the player goes back to the app's sign-in once.
          await stop("unavailable");
          return;
        }
        const destination = sanitizeOAuthApprovalRedirect(rawRedirect, app.id);
        if (!destination) {
          await stop("unsafe");
          return;
        }
        await holdLoader();
        navigateToApp(destination);
        return;
      }
      if (active) {
        setState({
          kind: "consent",
          authGeneration,
          details: result.details,
          app,
        });
      }
    }

    void start().catch(() => stop("unavailable"));
    return () => {
      active = false;
    };
  }, [resolution, hint]);

  async function decide(decision: "approve" | "deny") {
    if (state.kind !== "consent" || resolution?.status !== "ready" || busy) return;
    setBusy(true);
    // Same exits as the automatic path: back to the app's sign-in with a reason, or the fallback
    // screen when the provider answer is not that app's exact redirect.
    const backToMazer = async (notice: MazerSignInNotice) => {
      setState({ kind: "loading" });
      await returnToAppSignIn(state.app, notice);
    };
    try {
      if (resolution.adapter.getAuthGeneration() !== state.authGeneration) {
        await backToMazer("expired");
        return;
      }
      const session = await resolution.adapter.getSession();
      if (
        !session ||
        session.userId !== state.details.userId ||
        resolution.adapter.getAuthGeneration() !== state.authGeneration
      ) {
        await backToMazer("expired");
        return;
      }

      const accessToken = await resolution.adapter.getOAuthAccessToken(session.userId);
      if (resolution.adapter.getAuthGeneration() !== state.authGeneration) {
        await backToMazer("expired");
        return;
      }
      // The server uses this exact captured token for the provider decision.
      // A later SDK/session mutation cannot substitute a newer session.
      let rawRedirect: string;
      try {
        rawRedirect = await decidePendingMazerOAuthAuthorization(
          decision,
          accessToken,
          state.authGeneration,
        );
      } catch {
        await backToMazer("unavailable");
        return;
      }
      const destination = decision === "approve"
        ? sanitizeOAuthApprovalRedirect(rawRedirect, state.app.id)
        : sanitizeOAuthDenialRedirect(rawRedirect, state.app.id);
      if (!destination) {
        await clearPendingMazerOAuthAuthorization().catch(() => undefined);
        setState({ kind: "unsafe", app: state.app });
        return;
      }
      navigateToApp(destination);
    } catch {
      await backToMazer("unavailable");
    } finally {
      setBusy(false);
    }
  }

  if (state.kind === "loading") {
    // Another registered app's request wears that app's own loader once the hint is known.
    if (hint.app.id !== DEFAULT_OAUTH_APP_ID) return <OAuthAppLoader app={hint.app} />;
    // Mazer's loader, not a card: opaque #02080f from the first paint, the Mazer icon with its soft
    // ring fading in after 150 ms, no text, no scroll. The only text is for screen readers. The icon
    // is an inline data URI so nothing is requested and nothing pops in.
    // With JavaScript off the loader would spin forever: the noscript card hides it and asks for
    // a reload with JavaScript on (inert whenever JavaScript runs).
    return (
      <>
        <AccountHostNoScript app="mazer" />
        <div {...accountHostJsPanelAttribute} aria-busy="true" className="oauth-bare" role="status">
          <span className="sr-only">Checking your sign-in.</span>
          <div aria-hidden="true" className="oauth-bare__stage">
            <span className="oauth-bare__ring" />
            {/* eslint-disable-next-line @next/next/no-img-element -- inline data URI, sized up front */}
            <img alt="" className="oauth-bare__icon" decoding="sync" height={256} src={MAZER_LOADER_ICON_DATA_URI} width={256} />
          </div>
        </div>
      </>
    );
  }
  const app = state.app;
  const appContext = accountExperienceContexts[app.id];
  const appName = authAppName(app);
  if (state.kind === "unsafe") {
    // The only portal fallback: the request or the provider named a destination that is not
    // a registered app's exact registration, so nothing is followed. The dock is the constant
    // origin of the hinted app (Mazer unless the request came from another registered app).
    return (
      <AuthStatus
        context={appContext}
        dock={<AuthDock href={accountContract.productOrigins[app.id]}>{AUTH_COPY.button.open(appName)}</AuthDock>}
        lead={AUTH_COPY.lead.startAgainIn(appName)}
        state="unsafe"
        surface="oauth"
        title={AUTH_COPY.title.signInLinkExpired}
      />
    );
  }

  // Retained consent card, reachable only through the local-test `oauth_consent` flag: in production
  // a request that passes a registered app's identity check is auto-approved and anything else is
  // `unsafe`. It names the app the provider's answer is for (registry display name), never the hint.
  return (
    <section
      aria-labelledby="mazer-oauth-title"
      className="auth-surface"
      data-auth-product={app.id}
      data-auth-surface="oauth-consent"
      style={authAccentStyle(appContext)}
    >
      <AuthHead
        context={appContext}
        lead={AUTH_COPY.lead.appUsesEmail(appName)}
        title={AUTH_COPY.title.continueTo(appName)}
        titleId="mazer-oauth-title"
      />
      <div className="auth-body" />
      <AuthLinks>
        <button disabled={busy} onClick={() => void decide("deny")} type="button">
          {AUTH_COPY.link.cancel}
        </button>
      </AuthLinks>
      <AuthLegal context={appContext} />
      <AuthDock busy={busy} onClick={() => void decide("approve")}>
        {busy ? AUTH_COPY.working.opening(appName) : AUTH_COPY.button.continueTo(appName)}
      </AuthDock>
    </section>
  );
}
