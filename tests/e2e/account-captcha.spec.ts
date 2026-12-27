import { expect, test, type Page } from "@playwright/test";
import { captchaOptions, waitForCaptchaToken } from "../../src/lib/auth/captcha";
import { turnstileConfig } from "../../src/config/turnstile";

test("captchaOptions only carries a non-empty token", () => {
  expect(captchaOptions("abc")).toEqual({ captchaToken: "abc" });
  expect(captchaOptions("  abc  ")).toEqual({ captchaToken: "abc" });
  expect(captchaOptions("")).toEqual({});
  expect(captchaOptions(undefined)).toEqual({});
  expect(captchaOptions(null)).toEqual({});
});

test("waitForCaptchaToken resolves ready, unavailable, and timed-out sources without hanging", async () => {
  expect(await waitForCaptchaToken({ peek: () => "t", isUnavailable: () => false }, 1_000)).toBe("t");
  expect(await waitForCaptchaToken({ peek: () => undefined, isUnavailable: () => true }, 1_000)).toBeUndefined();
  const started = Date.now();
  expect(await waitForCaptchaToken({ peek: () => undefined, isUnavailable: () => false }, 250, 25)).toBeUndefined();
  expect(Date.now() - started).toBeLessThan(2_000);
  let calls = 0;
  expect(await waitForCaptchaToken({ peek: () => (++calls > 2 ? "late" : undefined), isUnavailable: () => false }, 1_000, 10)).toBe("late");
});

test("turnstile config uses the public site key and the Cloudflare origin only", () => {
  expect(turnstileConfig.siteKey).toMatch(/^0x4[A-Za-z0-9_-]+$/);
  expect(turnstileConfig.scriptSrc.startsWith(`${turnstileConfig.scriptOrigin}/`)).toBe(true);
});

async function stubTurnstile(page: Page, mode: "ok" | "broken") {
  await page.addInitScript((m) => {
    const w = window as unknown as Record<string, unknown>;
    w.__turnstile = { renders: 0, resets: 0 };
    w.turnstile = {
      render(container: HTMLElement, options: { callback: (t: string) => void }) {
        (w.__turnstile as { renders: number }).renders += 1;
        if (m === "broken") throw new Error("widget failed");
        container.setAttribute("data-stub-widget", "1");
        options.callback("stub-token");
        return "w1";
      },
      reset() {
        (w.__turnstile as { resets: number }).resets += 1;
      },
      remove() {},
    };
  }, mode);
}

for (const route of ["/login", "/login?intent=signup", "/reset-password"]) {
  test(`widget renders on ${route}`, async ({ page }) => {
    await stubTurnstile(page, "ok");
    await page.goto(`${route}${route.includes("?") ? "&" : "?"}auth_test=success`);
    await expect(page.locator("[data-stub-widget]")).toHaveCount(1);
    await expect(page.locator('[data-notice-id="captcha.load"]')).toHaveCount(0);
  });
}

test("a broken widget shows the one notice with Try again, and the form still submits", async ({ page }) => {
  await stubTurnstile(page, "broken");
  await page.goto("/reset-password?auth_test=success");
  const notice = page.locator('[data-notice-id="captcha.load"]');
  await expect(notice).toHaveText(/Security check could not load\. Check your connection\.\s*Try again/);
  // Try again mounts a fresh widget.
  const renders = () => page.evaluate(() => (window as unknown as { __turnstile: { renders: number } }).__turnstile.renders);
  const before = await renders();
  await notice.getByRole("button", { name: "Try again" }).click();
  await expect.poll(renders).toBeGreaterThan(before);
  await page.getByLabel("Username").fill("person.one");
  await page.locator("#account-reset-form").evaluate((f) => (f as HTMLFormElement).requestSubmit());
  await expect(page.locator('[data-notice-id="reset.sentuser"]')).toBeVisible();
});

// Cloudflare's "flexible" widget is 100% of its parent but never below 300 px. At 320 px the account form
// column is 284 px, so the widget used to be cut off at the right and scroll sideways (live audit, WebKit
// and Chromium). The stub reproduces that box; the widget box must grow into the side gutter (breakout,
// not zoom) so the whole 300 px shows inside the viewport and nothing scrolls sideways.
for (const route of ["/login?app=mazer&intent=signup", "/login", "/reset-password"]) {
  test(`a 300 px minimum widget fits the form at 320, 360 and 390 px on ${route}`, async ({ page }) => {
    await page.addInitScript(() => {
      (window as unknown as Record<string, unknown>).turnstile = {
        render(container: HTMLElement) {
          const box = document.createElement("div");
          box.setAttribute("data-stub-flexible", "1");
          box.style.cssText = "width:100%;min-width:300px;height:65px;";
          container.appendChild(box);
          return "w1";
        },
        reset() {},
        remove() {},
      };
    });
    for (const width of [320, 360, 390]) {
      await page.setViewportSize({ width, height: 740 });
      await page.goto(`${route}${route.includes("?") ? "&" : "?"}auth_test=success`);
      await expect(page.locator("[data-stub-flexible]")).toHaveCount(1);
      const fit = async () => page.evaluate(() => {
        const field = document.querySelector(".account-captcha") as HTMLElement;
        const form = field.closest(".auth-body") as HTMLElement;
        const stub = (field.querySelector("[data-stub-flexible]") as HTMLElement).getBoundingClientRect();
        const doc = document.documentElement;
        return {
          fieldOverflow: field.scrollWidth - field.clientWidth,
          formOverflow: form.scrollWidth - form.clientWidth,
          docOverflow: doc.scrollWidth - doc.clientWidth,
          stubWidth: stub.width,
          stubLeft: stub.left,
          stubRight: stub.right,
          viewport: window.innerWidth,
        };
      });
      await expect.poll(async () => (await fit()).fieldOverflow, { message: `field overflow at ${width}px` }).toBeLessThanOrEqual(0);
      const result = await fit();
      expect(result.formOverflow, `form overflow at ${width}px`).toBeLessThanOrEqual(0);
      expect(result.docOverflow, `document overflow at ${width}px`).toBeLessThanOrEqual(0);
      // The whole widget shows at its full minimum width, inside the viewport.
      expect(result.stubWidth, `widget width at ${width}px`).toBeGreaterThanOrEqual(299.5);
      expect(result.stubLeft, `widget left at ${width}px`).toBeGreaterThanOrEqual(0);
      expect(result.stubRight, `widget right at ${width}px`).toBeLessThanOrEqual(result.viewport);
    }
  });
}

test("the widget is reset after a failed sign-in", async ({ page }) => {
  await stubTurnstile(page, "ok");
  await page.goto("/login?auth_test=error");
  // The widget renders after the page settles (500ms timer where requestIdleCallback is missing, e.g. WebKit);
  // a reset before it exists is correctly a no-op, so wait for it.
  await expect(page.locator("[data-stub-widget]")).toHaveCount(1);
  await page.locator("#account-email").fill("person@example.test");
  await page.locator("#account-password").fill("correct horse battery 1");
  await page.locator("#account-auth-form").evaluate((f) => (f as HTMLFormElement).requestSubmit());
  await expect.poll(() => page.evaluate(() => (window as unknown as { __turnstile: { resets: number } }).__turnstile.resets)).toBeGreaterThan(0);
});
