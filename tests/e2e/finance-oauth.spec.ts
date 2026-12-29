import { expect, test, type BrowserContext } from "@playwright/test";
import {
  accountConfirmUrl,
  accountContract,
  accountExperienceContexts,
  accountRecoveryUrl,
} from "../../src/config/account";
import { sanitizeContextReturnTarget, sanitizePostAuthReturnTarget } from "../../src/config/account-return";
import {
  DEFAULT_OAUTH_APP_ID,
  FINANCE_OAUTH_CLIENT_ID,
  oauthAppForRedirectUri,
  oauthApps,
  oauthAppIds,
  resolveOAuthApp,
  resolveOAuthAppHint,
} from "../../src/lib/auth/oauth-apps.mjs";
import {
  MAZER_OAUTH_DENIAL_DESCRIPTION,
  MAZER_OAUTH_REDIRECT_URI,
  expectedMazerOAuthClientId,
  isExpectedMazerOAuthAuthorization,
  oauthSignInNoticeUrl,
  resolveOAuthAuthorizationApp,
  sanitizeMazerOAuthApprovalRedirect,
  sanitizeOAuthApprovalRedirect,
  sanitizeOAuthDenialRedirect,
  shouldAutoApproveOAuth,
} from "../../src/lib/auth/mazer-oauth";

// Fawxzzy Finance signs in through the SAME OAuth path as Mazer (one registry, no copied module):
// exact client id + exact redirect URI + exact scope, names are presentation only.

const state = "s".repeat(43);
const authorizationId = "authorization-id-1234567890";
const local = "http://127.0.0.1:3210";
const live = "https://account.fawxzzy.com";
const finance = oauthApps.finance;
const financeDetails = {
  clientId: FINANCE_OAUTH_CLIENT_ID,
  clientName: "Fawxzzy Finance",
  redirectUri: "https://finance.fawxzzy.com/",
  scope: "email",
  userId: "user-1",
};

test.describe("registry (unit)", () => {
  test("one registry holds exactly the first-party apps, each with its own exact redirect", () => {
    expect(oauthAppIds).toEqual(["mazer", "finance"]);
    expect(DEFAULT_OAUTH_APP_ID).toBe("mazer");
    expect(finance.clientName).toBe("Fawxzzy Finance");
    expect(finance.redirectUri).toBe("https://finance.fawxzzy.com/");
    expect(FINANCE_OAUTH_CLIENT_ID).toBe("0b4c11cc-5445-40ec-a9ed-33d5a6c4e28e");
    expect(oauthAppForRedirectUri("https://finance.fawxzzy.com/")?.id).toBe("finance");
    expect(oauthAppForRedirectUri("https://mazer.fawxzzy.com/")?.id).toBe("mazer");
    expect(oauthAppForRedirectUri("https://finance.fawxzzy.com")).toBeNull();
  });

  test("Finance resolves on its exact client id, redirect, scope and name only", () => {
    expect(resolveOAuthApp(financeDetails, live)?.id).toBe("finance");
    expect(resolveOAuthApp({ ...financeDetails, clientName: "" }, live)?.id).toBe("finance");
    expect(resolveOAuthApp({ ...financeDetails, clientId: finance.localClientId }, local)?.id).toBe("finance");
    // The local client id is a test fixture and never works on the live origin (and vice versa).
    expect(resolveOAuthApp({ ...financeDetails, clientId: finance.localClientId }, live)).toBeNull();
    expect(resolveOAuthApp(financeDetails, local)).toBeNull();
  });

  test("unknown clients and mixed-up pairs are refused", () => {
    for (const changed of [
      { clientId: "some-other-client" },
      { clientId: `${FINANCE_OAUTH_CLIENT_ID}0` },
      { clientId: FINANCE_OAUTH_CLIENT_ID.toUpperCase() },
      { clientId: "" },
      { clientId: undefined },
      { redirectUri: "https://finance.fawxzzy.com" },
      { redirectUri: "https://finance.fawxzzy.com/callback" },
      { redirectUri: "https://finance.fawxzzy.com/?x=1" },
      { redirectUri: "http://finance.fawxzzy.com/" },
      { redirectUri: "https://finance.fawxzzy.com.attacker.example/" },
      { redirectUri: "https://FINANCE.fawxzzy.com/" },
      // Finance's client id may never be paired with Mazer's redirect, nor the reverse.
      { redirectUri: "https://mazer.fawxzzy.com/" },
      { scope: "email profile" },
      { scope: "" },
      { clientName: "Mazer" },
      { clientName: "Finance" },
      { clientName: " " },
    ]) {
      expect(resolveOAuthApp({ ...financeDetails, ...changed }, live), JSON.stringify(changed)).toBeNull();
    }
    expect(resolveOAuthApp({
      ...financeDetails,
      clientId: "local-mazer-oauth-client",
    }, local)).toBeNull();
    // A matching display name never substitutes for the client id.
    expect(resolveOAuthApp({ ...financeDetails, clientId: "x-client-id" }, live)).toBeNull();
  });

  test("Mazer is unchanged: same answers through the Mazer-named and the generic path", () => {
    const mazer = {
      clientId: "local-mazer-oauth-client",
      clientName: "Mazer",
      redirectUri: MAZER_OAUTH_REDIRECT_URI,
      scope: "email",
      userId: "user-1",
    };
    expect(expectedMazerOAuthClientId(local)).toBe("local-mazer-oauth-client");
    expect(isExpectedMazerOAuthAuthorization(mazer, local)).toBe(true);
    expect(resolveOAuthAuthorizationApp(mazer, local)?.id).toBe("mazer");
    expect(isExpectedMazerOAuthAuthorization({ ...mazer, redirectUri: finance.redirectUri }, local)).toBe(false);
    // Finance's real client id is not a Mazer client.
    expect(isExpectedMazerOAuthAuthorization({ ...mazer, clientId: FINANCE_OAUTH_CLIENT_ID }, live)).toBe(false);
  });

  test("first-party auto-approve is per app and exact", () => {
    expect(shouldAutoApproveOAuth(financeDetails, live, "user-1")).toBe(true);
    expect(shouldAutoApproveOAuth(financeDetails, live, "other-user")).toBe(false);
    expect(shouldAutoApproveOAuth({ ...financeDetails, redirectUri: "https://mazer.fawxzzy.com/" }, live, "user-1")).toBe(false);
    expect(shouldAutoApproveOAuth({ ...financeDetails, clientId: "other-client" }, live, "user-1")).toBe(false);
  });

  test("approval and denial redirects are accepted only on the app's own exact origin", () => {
    const approve = `${finance.redirectUri}?code=one-time&state=${state}`;
    const deny = `${finance.redirectUri}?error=access_denied&error_description=${encodeURIComponent(MAZER_OAUTH_DENIAL_DESCRIPTION)}&state=${state}`;
    expect(sanitizeOAuthApprovalRedirect(approve, "finance")).toBe(approve);
    expect(sanitizeOAuthApprovalRedirect(approve)).toBe(approve);
    expect(sanitizeOAuthDenialRedirect(deny, "finance")).toBe(deny);
    // Finance's redirect is never valid for Mazer's flow and vice versa.
    expect(sanitizeOAuthApprovalRedirect(approve, "mazer")).toBeNull();
    expect(sanitizeMazerOAuthApprovalRedirect(approve)).toBeNull();
    expect(sanitizeOAuthApprovalRedirect(`${MAZER_OAUTH_REDIRECT_URI}?code=one-time&state=${state}`, "finance")).toBeNull();
    for (const hostile of [
      `https://finance.fawxzzy.com.attacker.example/?code=one-time&state=${state}`,
      `https://attacker.example/?next=https://finance.fawxzzy.com/&code=one-time&state=${state}`,
      `http://finance.fawxzzy.com/?code=one-time&state=${state}`,
      `https://finance.fawxzzy.com:8443/?code=one-time&state=${state}`,
      `https://user:pass@finance.fawxzzy.com/?code=one-time&state=${state}`,
      `${finance.redirectUri}?code=one-time&state=${state}#fragment`,
      `${finance.redirectUri}?code=one-time`,
      "",
      null,
    ]) {
      expect(sanitizeOAuthApprovalRedirect(hostile, "finance"), String(hostile)).toBeNull();
    }
  });

  test("notices point at the app's own origin with one closed key", () => {
    const url = new URL(oauthSignInNoticeUrl("finance", "expired"));
    expect(url.origin).toBe("https://finance.fawxzzy.com");
    expect([...url.searchParams.keys()]).toEqual(["notice"]);
    expect(sanitizeOAuthApprovalRedirect(url.href, "finance")).toBeNull();
  });

  test("the pre-sign-in skin hint is presentation only and exact", () => {
    expect(resolveOAuthAppHint("?app=finance", "").id).toBe("finance");
    expect(resolveOAuthAppHint("", "https://finance.fawxzzy.com/somewhere").id).toBe("finance");
    expect(resolveOAuthAppHint("", "https://finance.fawxzzy.com.attacker.example/").id).toBe("mazer");
    expect(resolveOAuthAppHint("?app=finance&app=mazer", "").id).toBe("mazer");
    expect(resolveOAuthAppHint("?app=nonsense", "not a url").id).toBe("mazer");
    expect(resolveOAuthAppHint("", "").id).toBe("mazer");
  });
});

test.describe("account config and return targets (unit)", () => {
  test("Finance has its own origin, context and exact external return", () => {
    expect(accountContract.productOrigins.finance).toBe("https://finance.fawxzzy.com");
    expect(accountExperienceContexts.finance.id).toBe("finance");
    const ctx = accountExperienceContexts.finance;
    // The OAuth continuation (return to the consent page) works for Finance and Mazer only.
    expect(new URL(accountRecoveryUrl("finance", "/oauth/authorize")).searchParams.get("returnTo")).toBe("/oauth/authorize");
    expect(new URL(accountRecoveryUrl("finance", "/oauth/authorize")).searchParams.get("app")).toBe("finance");
    expect(new URL(accountRecoveryUrl("fitness", "/oauth/authorize")).searchParams.has("returnTo")).toBe(false);
    expect(new URL(accountConfirmUrl("finance", undefined, "/oauth/authorize")).searchParams.get("returnTo")).toBe("/oauth/authorize");
    expect(new URL(accountConfirmUrl("finance")).searchParams.get("returnTo")).toBe("https://finance.fawxzzy.com/");
    expect(sanitizePostAuthReturnTarget("/oauth/authorize", ctx)).toBe("/oauth/authorize");
    expect(sanitizePostAuthReturnTarget("/oauth/authorize", accountExperienceContexts.fitness)).not.toBe("/oauth/authorize");
    expect(sanitizePostAuthReturnTarget("https://finance.fawxzzy.com/", ctx)).toBe("https://finance.fawxzzy.com/");
    // Another app's exact return is not valid for Finance, and lookalikes are refused.
    expect(sanitizePostAuthReturnTarget("https://mazer.fawxzzy.com/", ctx)).not.toBe("https://mazer.fawxzzy.com/");
    expect(sanitizePostAuthReturnTarget("https://finance.fawxzzy.com.attacker.example/", ctx)).not.toMatch(/attacker/);
  });
});

test.describe("PR 276 follow-ups: return-target and redirect sanitizers (unit)", () => {
  test("a Finance return is honoured only in the Finance context, and every other context falls back to its own origin", () => {
    const financeHome = "https://finance.fawxzzy.com/";
    expect(sanitizeContextReturnTarget(financeHome, accountExperienceContexts.finance)).toBe(financeHome);
    for (const id of ["website", "mazer", "fitness"] as const) {
      const ctx = accountExperienceContexts[id];
      const own = new URL("/", ctx.destinationOrigin).href;
      expect(sanitizeContextReturnTarget(financeHome, ctx), id).toBe(own);
      expect(sanitizePostAuthReturnTarget(financeHome, ctx), id).toBe(own);
    }
    // No app, an unknown app and a missing return all land on the context's own origin, never Finance.
    expect(sanitizeContextReturnTarget(undefined, accountExperienceContexts.website)).toBe(
      new URL("/", accountExperienceContexts.website.destinationOrigin).href,
    );
    expect(sanitizeContextReturnTarget(financeHome, accountExperienceContexts.finance)).not.toContain("mazer");
    // Finance context refuses another app's home and a lookalike host.
    expect(sanitizeContextReturnTarget("https://mazer.fawxzzy.com/", accountExperienceContexts.finance)).toBe(financeHome);
    expect(sanitizeContextReturnTarget("https://finance.fawxzzy.com.attacker.example/", accountExperienceContexts.finance)).toBe(financeHome);
  });

  test("the app-less approval and denial sanitizers accept only a registry app's exact origin", () => {
    const code = `code=one-time&state=${state}`;
    // The API (api/account/mazer-oauth-pending.ts) is the one app-less caller; it can only ever
    // produce a redirect to a registered first-party origin, whichever app it is.
    for (const app of Object.values(oauthApps)) {
      const ok = `${app.redirectUri}?${code}`;
      expect(sanitizeOAuthApprovalRedirect(ok), app.id).toBe(ok);
    }
    for (const hostile of [
      `https://fitness.fawxzzy.com/?${code}`,
      `https://finance.fawxzzy.com.attacker.example/?${code}`,
      `https://finance.fawxzzy.com/other?${code}`,
      `https://attacker.example/?${code}`,
    ]) {
      expect(sanitizeOAuthApprovalRedirect(hostile), hostile).toBeNull();
    }
    expect(oauthAppForRedirectUri("https://fitness.fawxzzy.com/")).toBeNull();
  });
});

async function installGateway(
  context: BrowserContext,
  details: Record<string, unknown>,
  approveRedirect: string,
) {
  let pending = false;
  const decisions: unknown[] = [];
  await context.route("**/api/account/mazer-oauth-pending", async (route) => {
    const request = route.request();
    const method = request.method();
    if (method === "POST" || method === "PATCH") {
      pending = true;
      await route.fulfill({ status: 204 });
      return;
    }
    if (method === "DELETE") {
      pending = false;
      await route.fulfill({ status: 204 });
      return;
    }
    if (!pending) {
      await route.fulfill({ status: 404 });
      return;
    }
    if (method === "PUT") {
      decisions.push(request.postDataJSON());
      pending = false;
      const action = (request.postDataJSON() as { action: string }).action;
      await route.fulfill({
        body: JSON.stringify({
          redirectUrl: action === "approve"
            ? approveRedirect
            : `${finance.redirectUri}?error=access_denied&error_description=${encodeURIComponent(MAZER_OAUTH_DENIAL_DESCRIPTION)}&state=${state}`,
        }),
        contentType: "application/json",
        status: 200,
      });
      return;
    }
    await route.fulfill({
      body: JSON.stringify({ kind: "authorization", details }),
      contentType: "application/json",
      status: 200,
    });
  });
  return decisions;
}

const consentUrl =
  `/oauth/authorize?authorization_id=${authorizationId}&auth_test=session&oauth_consent=1&app=finance`;
const localFinanceDetails = { ...financeDetails, clientId: finance.localClientId, userId: "preview-user" };

test.describe("Finance consent screen (page)", () => {
  test("names the app exactly, uses Finance legal links, and approves to Finance's exact redirect", async ({ context, page }) => {
    await installGateway(context, localFinanceDetails, `${finance.redirectUri}?code=local-code&state=${state}`);
    await page.goto(consentUrl);
    await expect(page.locator('[data-auth-surface="oauth-consent"]')).toBeVisible();
    await expect(page.getByRole("heading", { name: "Continue to Fawxzzy Finance?" })).toBeVisible();
    await expect(page.getByText("Fawxzzy Finance will use your Fawxzzy email")).toBeVisible();
    await expect(page.locator('[data-auth-surface="oauth-consent"][data-auth-product="finance"]')).toBeVisible();
    await expect(page.getByText("Mazer", { exact: false })).toHaveCount(0);
    const legal = page.locator('.auth-legal[aria-label="Fawxzzy Finance legal"]');
    await expect(legal.getByRole("link", { name: "Privacy", exact: true })).toHaveAttribute(
      "href",
      "https://finance.fawxzzy.com/privacy",
    );
    await expect(legal.getByRole("link", { name: "Terms", exact: true })).toHaveAttribute(
      "href",
      "https://finance.fawxzzy.com/terms",
    );
    // The authorization id is scrubbed from the address bar and storage.
    await expect(page).toHaveURL(/\/oauth\/authorize\?auth_test=session&oauth_consent=1&app=finance$/);
    await page.getByRole("button", { name: "Continue to Fawxzzy Finance" }).click();
    await expect.poll(() => page.locator("html").getAttribute("data-oauth-redirect")).toBe(
      `${finance.redirectUri}?code=local-code&state=${state}`,
    );
  });

  test("cancel returns a bounded OAuth error to Finance", async ({ context, page }) => {
    await installGateway(context, localFinanceDetails, `${finance.redirectUri}?code=x&state=${state}`);
    await page.goto(consentUrl);
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect.poll(() => page.locator("html").getAttribute("data-oauth-redirect")).toBe(
      `${finance.redirectUri}?error=access_denied&error_description=${encodeURIComponent(MAZER_OAUTH_DENIAL_DESCRIPTION)}&state=${state}`,
    );
  });

  test("an unknown client is refused: no consent card, no redirect", async ({ context, page }) => {
    await installGateway(context, { ...localFinanceDetails, clientId: "some-other-client" }, `${finance.redirectUri}?code=x&state=${state}`);
    await page.goto(consentUrl);
    await expect(page.locator('[data-auth-surface="oauth"][data-auth-state="unsafe"]')).toBeVisible();
    await expect(page.locator('[data-auth-surface="oauth-consent"]')).toHaveCount(0);
    await expect(page.locator("html")).not.toHaveAttribute("data-oauth-redirect", /.+/);
  });

  test("Finance's client id paired with Mazer's redirect is refused", async ({ context, page }) => {
    await installGateway(context, { ...localFinanceDetails, redirectUri: MAZER_OAUTH_REDIRECT_URI }, `${finance.redirectUri}?code=x&state=${state}`);
    await page.goto(consentUrl);
    await expect(page.locator('[data-auth-surface="oauth"][data-auth-state="unsafe"]')).toBeVisible();
    await expect(page.locator('[data-auth-surface="oauth-consent"]')).toHaveCount(0);
    await expect(page.locator("html")).not.toHaveAttribute("data-oauth-redirect", /.+/);
  });

  test("a Finance approval redirect that points elsewhere is never followed", async ({ context, page }) => {
    await installGateway(context, localFinanceDetails, `https://attacker.example/?code=stolen&state=${state}`);
    await page.goto(consentUrl);
    await page.getByRole("button", { name: "Continue to Fawxzzy Finance" }).click();
    await expect(page.locator("html")).not.toHaveAttribute("data-oauth-redirect", /attacker/);
  });

  test("the skin hint never decides identity: a Mazer client under ?app=finance is still Mazer", async ({ context, page }) => {
    await installGateway(
      context,
      {
        clientId: "local-mazer-oauth-client",
        clientName: "Mazer",
        redirectUri: MAZER_OAUTH_REDIRECT_URI,
        scope: "email",
        userId: "preview-user",
      },
      `${MAZER_OAUTH_REDIRECT_URI}?code=local-code&state=${state}`,
    );
    await page.goto(consentUrl);
    await expect(page.getByRole("heading", { name: "Continue to Mazer?" })).toBeVisible();
    await expect(page.getByText("Fawxzzy Finance", { exact: false })).toHaveCount(0);
  });
});
