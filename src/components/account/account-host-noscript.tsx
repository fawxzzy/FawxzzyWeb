import { AuthStatus } from "@/components/account/auth-status";
import { accountExperienceContexts, type AccountExperienceContextId } from "@/config/account";
import { AUTH_COPY } from "@/lib/auth/copy-matrix";

/**
 * Hides the panel that follows the card, and nothing else (a footer or any other later sibling
 * stays): an Auth surface (`.auth-surface`, the root every `AccountPortal` mode renders) or an
 * element marked with `accountHostJsPanelAttribute` (the Mazer loader). No wrapper element: the
 * utility layout styles and tests rely on `.account-utility-layout > .auth-surface`. The rule
 * exists only when scripting is off: with JavaScript on, the browser treats the noscript content as
 * inert text, so it is never applied.
 */
const HIDE_DEAD_PANEL =
  "[data-auth-noscript]~.auth-surface,[data-auth-noscript]~[data-auth-js-panel]{display:none!important}";

/** Marks a panel that is not an Auth surface as the one the noscript card replaces. */
export const accountHostJsPanelAttribute = { "data-auth-js-panel": "" } as const;

/**
 * What an account-only page shows with JavaScript off. Every account page is a client screen: its
 * form, its email-link handling and the hub-to-account-host redirect (`useAccountHostRedirect`) all
 * need JavaScript, so without it the static HTML used to show a sign-in form that cannot submit.
 * Render this directly before the panel (an Auth surface, or an element carrying
 * `accountHostJsPanelAttribute`): the card replaces it, in the copy matrix voice.
 *
 * The instruction is to turn JavaScript on and reload THIS page, because a reload keeps the whole
 * address: an email-link token, a recovery hash, an OAuth `authorization_id` or a `returnTo`. On the
 * hub the redirect then carries all of it to the account host. There is no link or button: without
 * JavaScript the static page cannot read the query or the hash, so any link would drop them, and
 * the account host needs JavaScript too.
 *
 * No automatic redirect, on purpose: the hub and the account host serve this same static HTML, so a
 * `<meta http-equiv="refresh">` here would also fire on the account host and reload it forever
 * (measured 2026-12-09: WebKit reloads even when the target differs only by its hash).
 */
export function AccountHostNoScript({ app = "website" }: { app?: AccountExperienceContextId }) {
  return (
    <noscript data-auth-noscript="">
      <style>{HIDE_DEAD_PANEL}</style>
      <AuthStatus
        context={accountExperienceContexts[app]}
        lead={AUTH_COPY.lead.needsJavaScript}
        state="no-script"
        surface="noscript"
        title={AUTH_COPY.title.javaScriptOff}
      />
    </noscript>
  );
}
