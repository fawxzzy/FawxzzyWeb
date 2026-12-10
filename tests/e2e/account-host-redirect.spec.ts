import { expect, test, type BrowserContext } from "@playwright/test";

// 2026-12-09: https://fawxzzy.com/login said "Sign-in is unavailable right now" because the Auth
// adapter runs only on the account origin. The account pages now leave the hub for the same address
// on account.fawxzzy.com. These tests serve the local static build under the real origins (the
// browser sees https://fawxzzy.com / https://account.fawxzzy.com as window.location.origin) and
// record where the page goes. Unit coverage of the URL rule: tests/site-nav-home.test.mjs.
const testPort = process.env.FAWXZZYWEB_TEST_PORT ?? "3210";
const localOrigin = `http://127.0.0.1:${testPort}`;
const HUB = "https://fawxzzy.com";
const ACCOUNT = "https://account.fawxzzy.com";
const STUB = "<!doctype html><title>account host stub</title><h1>account host stub</h1>";

async function serveFromLocalBuild(context: BrowserContext, origin: string) {
  await context.route(`${origin}/**`, async (route) => {
    const url = new URL(route.request().url());
    const response = await route.fetch({ url: `${localOrigin}${url.pathname}${url.search}` });
    await route.fulfill({ response });
  });
}

async function fixture(context: BrowserContext, { accountHostServesBuild }: { accountHostServesBuild: boolean }) {
  const accountHits: string[] = [];
  // Anything else on the network (the Auth provider, fonts, analytics) is refused: no real request.
  await context.route("https://**/*", (route) => route.abort());
  await serveFromLocalBuild(context, HUB);
  if (accountHostServesBuild) {
    await serveFromLocalBuild(context, ACCOUNT);
  } else {
    await context.route(`${ACCOUNT}/**`, async (route) => {
      accountHits.push(route.request().url());
      await route.fulfill({ status: 200, contentType: "text/html", body: STUB });
    });
  }
  return { accountHits };
}

for (const path of [
  "/login?returnTo=%2Faccount",
  "/login?app=fitness&intent=signup",
  "/account",
  "/reset-password?app=mazer",
  "/signout?app=fitness",
  "/auth/callback?code=local-code#state=kept",
  "/oauth/authorize?authorization_id=local-authorization",
]) {
  test(`the hub sends ${path} to the account host with its query kept`, async ({ context, page }) => {
    const { accountHits } = await fixture(context, { accountHostServesBuild: false });
    await page.goto(`${HUB}${path}`);
    await expect(page).toHaveURL(`${ACCOUNT}${path}`);
    await expect(page.getByRole("heading", { name: "account host stub" })).toBeVisible();
    expect(accountHits).toHaveLength(1);
    expect(accountHits[0]).toBe(`${ACCOUNT}${path.split("#")[0]}`);
  });
}

test("the hub never shows the sign-in-unavailable dead end before it leaves", async ({ context, page }) => {
  await fixture(context, { accountHostServesBuild: false });
  const seen: string[] = [];
  await page.exposeFunction("recordText", (text: string) => seen.push(text));
  await page.addInitScript(() => {
    new MutationObserver(() => {
      const body = document.body?.innerText ?? "";
      if (body.includes("unavailable")) (window as unknown as { recordText(t: string): void }).recordText(body);
    }).observe(document, { childList: true, subtree: true, characterData: true });
  });
  await page.goto(`${HUB}/login`);
  await expect(page).toHaveURL(`${ACCOUNT}/login`);
  expect(seen).toEqual([]);
});

test("the account host stays on its own sign-in page (no redirect loop)", async ({ context, page }) => {
  await fixture(context, { accountHostServesBuild: true });
  // Document loads only: the portal's own same-document address tidy-ups (history.replaceState) are not
  // navigations away and do not count.
  const documentLoads: string[] = [];
  page.on("request", (request) => {
    if (request.resourceType() === "document" && request.frame() === page.mainFrame()) {
      documentLoads.push(request.url());
    }
  });
  await page.goto(`${ACCOUNT}/login?returnTo=%2Faccount`);
  // The sign-in form itself rendered here (the local build has no Auth key, so its notice is not checked).
  await expect(page.getByRole("textbox", { name: "Email or username" })).toBeVisible();
  // Give a client-side redirect time to fire if one existed.
  await page.waitForTimeout(750);
  await expect(page).toHaveURL(`${ACCOUNT}/login?returnTo=%2Faccount`);
  expect(documentLoads).toEqual([`${ACCOUNT}/login?returnTo=%2Faccount`]);
});

// 2026-12-09 review of #254. The email-link landing and a recovery token carried in the hash must
// reach the account host untouched. The token below is an obviously fake value, never a real one.
const FAKE_RECOVERY_HASH =
  "#access_token=fake-not-a-real-token.e2e&expires_at=1&expires_in=3600&refresh_token=fake-refresh-e2e&token_type=bearer&type=recovery";

test("the hub sends /auth/confirm to the account host with the whole query intact", async ({ context, page }) => {
  const { accountHits } = await fixture(context, { accountHostServesBuild: false });
  const path = "/auth/confirm?token_hash=local-hash-e2e&type=signup&app=fitness&returnTo=https%3A%2F%2Ffitness.fawxzzy.com%2F";
  await page.goto(`${HUB}${path}`);
  await expect(page).toHaveURL(`${ACCOUNT}${path}`);
  expect(accountHits).toEqual([`${ACCOUNT}${path}`]);
  expect(new URL(page.url()).search).toBe(new URL(`${HUB}${path}`).search);
});

for (const path of ["/reset-password?recovery=1&app=mazer", "/auth/callback"]) {
  test(`a recovery token in the hash survives ${path} byte for byte`, async ({ context, page }) => {
    const { accountHits } = await fixture(context, { accountHostServesBuild: false });
    await page.goto(`${HUB}${path}${FAKE_RECOVERY_HASH}`);
    await expect(page.getByRole("heading", { name: "account host stub" })).toBeVisible();
    expect(page.url()).toBe(`${ACCOUNT}${path}${FAKE_RECOVERY_HASH}`);
    expect(await page.evaluate(() => window.location.hash)).toBe(FAKE_RECOVERY_HASH);
    // The hash never goes over the network; only the document request reached the account host.
    expect(accountHits).toEqual([`${ACCOUNT}${path}`]);
  });
}

test("a hub page that is not an account page stays on the hub", async ({ context, page }) => {
  const { accountHits } = await fixture(context, { accountHostServesBuild: false });
  await page.goto(`${HUB}/privacy`);
  await page.waitForTimeout(750);
  await expect(page).toHaveURL(`${HUB}/privacy`);
  expect(accountHits).toEqual([]);
});

test("with JavaScript on, the no-JavaScript rule is inert and the panel shows", async ({ context, page }) => {
  await fixture(context, { accountHostServesBuild: true });
  await page.goto(`${ACCOUNT}/login`);
  await expect(page.getByRole("textbox", { name: "Email or username" })).toBeVisible();
  // The panel after the noscript card is displayed (not display: none)...
  const panel = page.locator("[data-auth-noscript] ~ .auth-surface, [data-auth-noscript] ~ [data-auth-js-panel]");
  await expect(panel).toHaveCount(1);
  await expect(panel).toBeVisible();
  expect(await panel.evaluate((element) => getComputedStyle(element).display)).not.toBe("none");
  // ...and the hide rule is not in any applied stylesheet (noscript content is inert text here).
  const hideRuleApplied = await page.evaluate(() =>
    Array.from(document.styleSheets).some((sheet) => {
      try {
        return Array.from(sheet.cssRules).some((rule) => rule.cssText.includes("data-auth-noscript"));
      } catch {
        return false;
      }
    }),
  );
  expect(hideRuleApplied).toBe(false);
});

test.describe("with JavaScript off", () => {
  test.use({ javaScriptEnabled: false });

  const ACCOUNT_PAGES = [
    ["/login?returnTo=%2Faccount", "/login"],
    ["/account", "/account"],
    ["/reset-password?recovery=1", "/reset-password"],
    ["/signout?app=fitness", "/signout"],
    ["/auth/callback?code=local-code", "/auth/callback"],
    ["/auth/confirm?token_hash=local-hash-e2e&type=signup", "/auth/confirm"],
    ["/oauth/authorize?authorization_id=local-authorization", "/oauth/authorize"],
  ] as const;

  for (const origin of [HUB, ACCOUNT]) {
    for (const [path, bare] of ACCOUNT_PAGES) {
      test(`${origin}${bare} shows the turn-on card, not a dead form, and does not reload`, async ({ context, page }) => {
        await fixture(context, { accountHostServesBuild: true });
        const documentLoads: string[] = [];
        page.on("request", (request) => {
          if (request.resourceType() === "document" && request.frame() === page.mainFrame()) {
            documentLoads.push(request.url());
          }
        });
        await page.goto(`${origin}${path}`);
        // Playwright's text engine skips <noscript> content, so the card is read through its markup.
        const card = page.locator('[data-auth-surface="noscript"]');
        await expect(card.locator(".auth-title")).toHaveText("JavaScript is off");
        await expect(card.locator(".auth-title")).toBeVisible();
        await expect(card.locator(".auth-lead")).toHaveText("Your account needs JavaScript. Turn it on, then reload this page.");
        // No link: without JavaScript a link cannot carry the query or hash; a reload keeps both.
        await expect(card.locator("a, button")).toHaveCount(0);
        const panel = page.locator("[data-auth-noscript] ~ .auth-surface, [data-auth-noscript] ~ [data-auth-js-panel]");
        await expect(panel).toHaveCount(1);
        await expect(panel).toBeHidden();
        // The panel that cannot work without JavaScript is hidden: no field, no Mazer loader.
        await expect(page.locator("main input:visible, main form:visible")).toHaveCount(0);
        await expect(page.locator(".oauth-bare:visible")).toHaveCount(0);
        // No automatic refresh: the same HTML is served on the account host, where it would loop.
        await page.waitForTimeout(750);
        expect(documentLoads).toEqual([`${origin}${path}`]);
      });
    }
  }

  test("the card hides only the panel; another sibling stays visible", async ({ context, page }) => {
    await fixture(context, { accountHostServesBuild: true });
    // Serve the real /login HTML with an extra element right after the card, so it is a later
    // sibling of the noscript element just like the panel (a "~ *" rule would hide it too).
    await context.route(`${ACCOUNT}/login`, async (route) => {
      const response = await route.fetch({ url: `${localOrigin}/login` });
      const html = await response.text();
      const withSibling = html.replace(
        /(<noscript data-auth-noscript="">[\s\S]*?<\/noscript>)/,
        '$1<p data-e2e-sibling="">Another part of the page</p>',
      );
      expect(withSibling).not.toBe(html);
      await route.fulfill({ response, body: withSibling });
    });
    await page.goto(`${ACCOUNT}/login`);
    await expect(page.locator('[data-auth-surface="noscript"] .auth-title')).toBeVisible();
    await expect(page.locator("[data-e2e-sibling]")).toBeVisible();
    await expect(page.locator("[data-auth-noscript] ~ .auth-surface, [data-auth-noscript] ~ [data-auth-js-panel]")).toBeHidden();
  });

  test("/operations still forwards to /projects", async ({ context, page }) => {
    await fixture(context, { accountHostServesBuild: true });
    await page.goto(`${HUB}/operations`);
    await expect(page).toHaveURL(`${HUB}/projects`);
  });
});
