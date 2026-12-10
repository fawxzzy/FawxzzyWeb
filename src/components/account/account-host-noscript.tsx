import { AuthDock, AuthStatus } from "@/components/account/auth-status";
import {
  accountExperienceContexts,
  accountHostOnlyUrl,
  type AccountExperienceContextId,
  type AccountHostOnlyPage,
} from "@/config/account";
import { AUTH_COPY } from "@/lib/auth/copy-matrix";

/**
 * Hides everything after this element, but only when scripting is off: with JavaScript on, the
 * browser treats the noscript content as inert text, so this rule never exists.
 */
const HIDE_DEAD_PANEL = "[data-auth-noscript]~*{display:none!important}";

/**
 * What an account-only page shows with JavaScript off. Every account page is a client screen: its
 * form, its email-link handling and the hub-to-account-host redirect (`useAccountHostRedirect`) all
 * need JavaScript, so without it the static HTML used to show a sign-in form that cannot submit.
 * This replaces that panel (render it directly before the panel) with a status card, in the copy
 * matrix voice, and a plain link to the same page on the account host.
 *
 * No automatic redirect, on purpose: the hub and the account host serve this same static HTML, so a
 * `<meta http-equiv="refresh">` here would also fire on the account host and reload it forever
 * (measured 2026-12-09: WebKit reloads even when the target differs only by its hash). The link can
 * carry the path only: without JavaScript the static page cannot read the query or the hash, so a
 * `returnTo` or a link token in the address does not travel with it.
 */
export function AccountHostNoScript({
  app = "website",
  page,
}: {
  app?: AccountExperienceContextId;
  page: AccountHostOnlyPage;
}) {
  return (
    <noscript data-auth-noscript="">
      <style>{HIDE_DEAD_PANEL}</style>
      <AuthStatus
        context={accountExperienceContexts[app]}
        dock={<AuthDock href={accountHostOnlyUrl(page)}>{AUTH_COPY.button.continue}</AuthDock>}
        lead={AUTH_COPY.lead.needsJavaScript}
        state="no-script"
        surface="noscript"
        title={AUTH_COPY.title.javaScriptOff}
      />
    </noscript>
  );
}
