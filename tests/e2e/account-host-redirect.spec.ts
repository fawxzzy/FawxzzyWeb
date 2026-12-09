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
