import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { productIdentity } from "../../src/config/product";
import { apps, developerTool, games, isLiveApp } from "../../src/data/apps";
import { portfolioBio } from "../../src/data/portfolio";
import { oauthApps } from "../../src/lib/auth/oauth-apps.mjs";
import { authThemes } from "../../supabase/functions/_shared/auth-theme.mjs";
import {
  analyticsApps,
  analyticsEvents,
  compatibilitySources,
  normalizeAnalyticsRoute,
} from "../../src/lib/analytics/contract";

async function sha256ForPublicAsset(src: string) {
  const asset = await readFile(resolve(process.cwd(), "public", src.replace(/^\//, "")));
  return createHash("sha256").update(asset).digest("hex").toUpperCase();
}

test("visual-system documentation keeps Newsletter historical only", async () => {
  const visualSystem = (
    await readFile(resolve(process.cwd(), "docs", "visual-system.md"), "utf8")
  ).replace(/\r\n/g, "\n");

  expect(visualSystem).toContain("## Historical editorial template");
  expect(visualSystem).toContain("`/newsletter` is intentionally\nabsent and returns 404");
  expect(visualSystem).toContain("immutable comparison evidence");
  expect(visualSystem).toContain("The current footer uses only Apps, About me and Account");
  expect(visualSystem).toContain(
    "Wave 2B editorial families remain historical provenance only",
  );
  expect(visualSystem).not.toContain("Newsletter is the publication home");
  expect(visualSystem).not.toContain("Discover and Newsletter share");
  expect(visualSystem).not.toContain("Wave 2B implements the editorial family");
  expect(visualSystem).not.toContain("Newsletter/build log, Login, and Account");
});

test("first-party analytics stays closed, anonymous, and provider-gated", async () => {
  expect(analyticsEvents).toEqual([
    "page_view",
    "catalog_app_view",
    "app_launch",
    "compatibility_visit",
  ]);
  expect(analyticsApps).toEqual(["fitness", "mazer", "finance"]);
  expect(compatibilitySources).toEqual([
    "discover",
    "trove",
    "fitness_legacy_origin",
    "mazer_legacy_origin",
  ]);
  expect(normalizeAnalyticsRoute("/apps/fitness")).toBe("/apps");
  expect(normalizeAnalyticsRoute("/apps/finance")).toBe("/apps");
  expect(normalizeAnalyticsRoute("/private/free-form-path")).toBe("/");

  const migration = await readFile(
    resolve(process.cwd(), "supabase/migrations/202608200001_first_party_analytics.sql"),
    "utf8",
  );
  const collector = await readFile(
    resolve(process.cwd(), "supabase/functions/first-party-analytics/index.ts"),
    "utf8",
  );
  const client = await readFile(
    resolve(process.cwd(), "src/components/analytics/first-party-analytics.tsx"),
    "utf8",
  );

  expect(migration).toContain("revoke all on table fawxzzy_analytics.events from public, anon, authenticated");
  expect(migration).not.toMatch(
    /\b(ip_address|user_agent|referrer|account_id|user_id)\s+(text|uuid|inet)\b/i,
  );
  expect(collector).toContain("allowedOrigins");
  expect(collector).toContain("hasValidProductShape");
  expect(collector).toContain("isClosedPayload");
  expect(collector).toContain("Object.keys(value).every");
  expect(migration).toContain("product = 'fitness'");
  expect(migration).toContain("product = 'mazer'");
  expect(collector).toContain("SUPABASE_SERVICE_ROLE_KEY");
  expect(collector).not.toMatch(/request\.headers\.get\(["']user-agent|x-forwarded-for|referer/i);
  expect(client).toContain("NEXT_PUBLIC_FAWXZZY_ANALYTICS_URL");
  expect(client).toContain('"https://fawxzzy.com", "https://www.fawxzzy.com"');
  expect(client).toContain("analyticsOrigins.has(window.location.origin)");
  expect(client).toContain('product: "web"');
  expect(client).toContain('credentials: "omit"');
  expect(client).not.toContain("sendBeacon");
  expect(client).not.toContain("document.cookie");
});

test("root is the bio home and stays a static, indexable page", async ({ page }) => {
  // Owner decision 2026-12-29: `/` is the "Bio home" (wolf, hello line, two-line bio, See my apps,
  // LinkedIn and GitHub), not a redirect. The resume moved to `/about`; the project list is gone.
  const response = await page.goto("/");
  expect(response?.ok()).toBe(true);
  await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/$/);

  await expect(page).toHaveTitle("Zachariah Redfield | Software Engineer");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(portfolioBio.headline);
  await expect(page.locator(".bio-home__byline")).toHaveText(portfolioBio.byline);
  await expect(page.locator(".bio-home__text")).toHaveText([...portfolioBio.lines]);
  await expect(page.locator(".bio-home__wolf img")).toBeVisible();
  await expect(page.getByRole("link", { name: "See my apps" })).toHaveAttribute(
    "href",
    productIdentity.appsPath,
  );
  const profiles = page.getByRole("list", { name: "Profiles" });
  await expect(profiles.getByRole("link")).toHaveCount(2);
  await expect(profiles.getByRole("link", { name: "LinkedIn" })).toHaveAttribute(
    "href",
    "https://www.linkedin.com/in/zachariahredfield/",
  );
  await expect(profiles.getByRole("link", { name: "GitHub" })).toHaveAttribute(
    "href",
    "https://github.com/fawxzzy",
  );
  // The home page is the bio only: no project list, résumé sections, contact block, location or email.
  await expect(page.locator("body")).not.toContainText(
    /Michigan|Open to remote|Experience|Education|Skills|Projects|Contact|Newest first/,
  );
  await expect(page.locator('a[href^="mailto:"]')).toHaveCount(0);
  await expect(page.locator(".portfolio-dossier, .portfolio-entry, .portfolio-proof")).toHaveCount(0);
  await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute(
    "content",
    "Fawxzzy",
  );
  await expect(page.locator("body")).not.toContainText("FawxzzyWeb");
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    productIdentity.canonicalOrigin,
  );

  const html = await (await page.request.get("/")).text();
  expect(html).not.toContain('http-equiv="refresh"');
  expect(html).not.toContain("data-compatibility-identity");
  expect(html).not.toContain("Built by Fawxzzy.");
  expect(html).not.toContain("Creator. Builder. Fitness. Gamer.");
  // No email address anywhere on the page, including the Person structured data.
  expect(html).not.toMatch(/mailto:|"email"/);
});

test("the header shows the live-count slot instead of the brand text and opens no live connection off production", async ({ page }) => {
  const sockets: string[] = [];
  page.on("websocket", (socket) => sockets.push(socket.url()));
  await page.goto("/apps");
  const primaryNav = page.getByRole("navigation", { name: "Primary" });
  // The visible "Fawxzzy" label is gone: the brand link is the logo alone, still named for assistive tech.
  await expect(primaryNav.locator(".site-nav__brand-label")).toHaveCount(0);
  await expect(primaryNav.getByRole("link", { name: "Fawxzzy home" })).toHaveAttribute("href", "/");
  const brandWidth = await primaryNav.locator(".site-nav__brand").evaluate((element) => element.getBoundingClientRect().width);
  expect(brandWidth).toBeLessThan(64);
  // The slot is a dim dot with no number, not a link, and not on the keyboard path.
  const presence = primaryNav.locator(".site-nav__presence");
  await expect(presence).toBeVisible();
  await expect(presence).toHaveAttribute("data-state", "idle");
  await expect(presence).toHaveText("");
  await expect(presence.locator("a, button, [tabindex]")).toHaveCount(0);
  // Presence is inert off the production origins: no websocket even after the deferred start window.
  await page.waitForTimeout(2500);
  expect(sockets).toEqual([]);
  await expect(presence).toHaveAttribute("data-state", "idle");
});

test("the shared shell links Home and Apps and has no social-profile surface", async ({ page }) => {
  await page.goto("/apps");

  const primaryNav = page.getByRole("navigation", { name: "Primary" });
  await expect(primaryNav).toContainText("Fawxzzy");
  await expect(primaryNav.getByRole("link", { name: "Home", exact: true })).toHaveAttribute(
    "href",
    "/",
  );
  await expect(primaryNav.getByRole("link", { name: "Fawxzzy home" })).toHaveAttribute(
    "href",
    "/",
  );
  await expect(primaryNav.getByRole("link", { name: "Apps", exact: true })).toHaveAttribute(
    "href",
    "/apps",
  );
  await expect(primaryNav.getByRole("link", { name: "Account", exact: true })).toHaveAttribute(
    "href",
    "https://account.fawxzzy.com/account",
  );
  await expect(primaryNav.locator('a[aria-current="page"]')).toHaveCount(1);

  const footer = page.getByRole("navigation", { name: "Footer" });
  await expect(footer.getByRole("link")).toHaveText(["Apps", "About me", "Account"]);
  await expect(footer.getByRole("link", { name: "About me" })).toHaveAttribute("href", "/about");
  await expect(footer.getByRole("link", { name: "About me" })).toHaveClass(/site-footer__accent/);
  await expect(footer.getByRole("link", { name: "Account" })).toHaveAttribute(
    "href",
    "https://account.fawxzzy.com/account",
  );
  // The shell links only to Fawxzzy surfaces: no social-profile destination remains.
  await expect(
    page.locator('.site-nav a[href^="http"]:not([href^="https://account.fawxzzy.com/"]), .site-footer a[href^="http"]:not([href^="https://account.fawxzzy.com/"])'),
  ).toHaveCount(0);
  await expect(
    page.locator(".site-nav [data-analytics-event], .site-footer [data-analytics-event]"),
  ).toHaveCount(0);
});

test("public discovery files expose only canonical indexable routes", async ({
  request,
}) => {
  const sitemapResponse = await request.get("/sitemap.xml");
  expect(sitemapResponse.ok()).toBe(true);
  expect(sitemapResponse.headers()["content-type"]).toContain("application/xml");
  const sitemap = await sitemapResponse.text();
  const expectedRoutes = ["/apps", "/about"];

  for (const route of expectedRoutes) {
    expect(sitemap).toContain(`<loc>${new URL(route, productIdentity.canonicalOrigin).href}</loc>`);
  }
  // The root is the bio home: it is the first sitemap entry.
  expect(sitemap).toContain(`<loc>${productIdentity.canonicalOrigin}/</loc>`);
  for (const excluded of [
    "/discover",
    "/trove",
    "/apps/fitness",
    "/apps/mazer",
    "/apps/finance",
    "/newsletter",
    "/account",
    "/login",
    "/auth/confirm",
    "/reset-password",
  ]) {
    expect(sitemap).not.toContain(`<loc>${new URL(excluded, productIdentity.canonicalOrigin).href}</loc>`);
  }

  const robotsResponse = await request.get("/robots.txt");
  expect(robotsResponse.ok()).toBe(true);
  const robots = await robotsResponse.text();
  expect(robots).toContain("Allow: /");
  expect(robots).toContain("Disallow: /account");
  expect(robots).toContain("Disallow: /auth/");
  expect(robots).toContain("Disallow: /trove");
  expect(robots).toContain(`Sitemap: ${productIdentity.canonicalOrigin}/sitemap.xml`);
  expect(robots).toContain(`Host: ${productIdentity.canonicalOrigin}`);
});

test("public routes carry social metadata and grounded structured data", async ({
  page,
}) => {
  const publicRoutes = [
    { path: "/", image: productIdentity.linkPreview.url },
    { path: "/apps", image: productIdentity.linkPreview.url },
    { path: "/about", image: productIdentity.linkPreview.url },
    { path: "/discover", image: productIdentity.linkPreview.url },
  ];

  for (const route of publicRoutes) {
    await page.goto(route.path);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /\S/);
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", /Fawxzzy/);
    await expect(page.locator('meta[property="og:description"]')).toHaveAttribute("content", /\S/);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      "content",
      new URL(route.image, productIdentity.canonicalOrigin).href,
    );
    await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute(
      "content",
      String(productIdentity.linkPreview.width),
    );
    await expect(page.locator('meta[property="og:image:height"]')).toHaveAttribute(
      "content",
      String(productIdentity.linkPreview.height),
    );
    await expect(page.locator('meta[property="og:image:alt"]')).toHaveAttribute(
      "content",
      productIdentity.linkPreview.alt,
    );
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
      "content",
      "summary_large_image",
    );
    await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute(
      "content",
      new URL(route.image, productIdentity.canonicalOrigin).href,
    );
  }

  await page.goto("/apps");
  const siteGraph = JSON.parse(
    (await page.locator("#fawxzzy-site-structured-data").textContent()) ?? "{}",
  );
  expect(siteGraph["@context"]).toBe("https://schema.org");
  expect(siteGraph["@graph"].map((entry: { "@type": string }) => entry["@type"])).toEqual([
    "Organization",
    "WebSite",
  ]);

  // The About page carries the site graph only: the Person graph belongs to the home page.
  await page.goto("/about");
  await expect(page.locator("#fawxzzy-site-structured-data")).toHaveCount(1);
  await expect(page.locator("#fawxzzy-person-structured-data")).toHaveCount(0);

  await page.goto("/apps");
  const catalogGraph = JSON.parse(
    (await page.locator("#fawxzzy-app-catalog-structured-data").textContent()) ?? "{}",
  );
  const applicationList = catalogGraph["@graph"].find(
    (entry: { "@type": string }) => entry["@type"] === "ItemList",
  );
  const applications = catalogGraph["@graph"].filter(
    (entry: { "@type": string }) => entry["@type"] === "SoftwareApplication",
  );

  // An app that is still coming soon is not advertised as software until it is deployed (Finance is live since 2026-12-29, so it is listed).
  const liveApps = apps.filter(isLiveApp);
  expect(applicationList.itemListElement).toHaveLength(liveApps.length);
  expect(applications).toHaveLength(liveApps.length);
  for (const app of apps.filter((candidate) => !isLiveApp(candidate))) {
    expect(applications.find((entry: { name: string }) => entry.name === app.name)).toBeUndefined();
  }
  for (const app of liveApps) {
    const application = applications.find(
      (entry: { name: string }) => entry.name === app.name,
    );
    expect(application.url).toBe(app.origin.current);
    expect(application.sameAs).toBe(app.origin.current);
    expect(application.mainEntityOfPage).toBe(
      `${productIdentity.canonicalOrigin}/apps`,
    );
    // The preview posters are retired as outdated, so no screenshot is advertised; the icon is the image.
    expect(application).not.toHaveProperty("screenshot");
    expect(application.image).toBe(
      new URL(app.display.icon.src, productIdentity.canonicalOrigin).href,
    );
    expect(application.featureList).toEqual(
      app.detail.stories.map(({ title }) => title),
    );
    expect(application).not.toHaveProperty("aggregateRating");
    expect(application).not.toHaveProperty("offers");
    expect(application).not.toHaveProperty("review");
  }
});

test("discover route is a lightweight compatibility entry for Apps", async ({ page }) => {
  await page.goto("/discover");

  await expect(page).toHaveTitle("Fawxzzy");
  await expect(page.locator('main[data-compatibility-identity="discover"]')).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Everything is together now.");
  await expect(page.getByRole("link", { name: "Browse apps" })).toHaveAttribute("href", "/apps");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    `${productIdentity.canonicalOrigin}/apps`,
  );
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(page.locator("[data-app-card], [data-product-showcase], video")).toHaveCount(0);
  await expect(page.locator("[data-analytics-event]")).toHaveCount(0);
  await expect(page.locator('a[href^="http"]:not([href^="https://account.fawxzzy.com/"])')).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Footer" })).toBeVisible();
});

test("retired newsletter route is absent", async ({ page }) => {
  const response = await page.goto("/newsletter");

  expect(response?.status()).toBe(404);
  await expect(page.locator('[data-auth-surface="not-found"]')).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Page not found");
});

test("editorial pages keep clear mobile hierarchy and interaction contracts", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });

  for (const route of ["/discover"]) {
    for (const width of [320, 360, 390]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(route);

      const geometry = await page.evaluate(() => ({
        clientWidth: document.documentElement.clientWidth,
        scrollWidth: document.documentElement.scrollWidth,
      }));
      expect(geometry.scrollWidth, `${route} at ${width}px`).toBeLessThanOrEqual(
        geometry.clientWidth,
      );

      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const targetHeights = await page
        .locator(".app-store-card, .catalog-button, .site-footer a")
        .evaluateAll((elements) => elements.map((element) => element.getBoundingClientRect().height));
      expect(Math.min(...targetHeights), `${route} at ${width}px`).toBeGreaterThanOrEqual(44);
    }
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/discover");
  const motion = await page.getByRole("link", { name: "Browse apps" }).evaluate((element) => {
    const styles = getComputedStyle(element);
    return { animation: styles.animationName, transition: styles.transitionDuration };
  });
  expect(motion.animation).toBe("none");
  expect(motion.transition).toBe("0s");
});

test("apps route is a store-style list with one Open action per app, then install help", async ({ page, request }) => {
  test.setTimeout(120_000);
  await page.goto("/apps");

  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Apps");
  await expect(page.locator("body")).not.toContainText("App catalog");
  await expect(page.locator("body")).not.toContainText("Pick your app.");
  const sectionOrder = await page
    .locator(".catalog-storehead, .catalog-launcher, .catalog-install, .catalog-games, .catalog-dev")
    .evaluateAll((sections) => sections.map((section) => section.className));
  // Apps, install help, then the Games row and the "For developers" card (owner pick 2026-12-29).
  expect(sectionOrder).toEqual([
    "catalog-storehead",
    "catalog-launcher",
    "catalog-install surface-panel",
    "catalog-games",
    "catalog-dev",
  ]);

  // Previews were retired as outdated, and the empty feedback dialog is gone with them.
  await expect(page.getByRole("button")).toHaveCount(0);
  await expect(page.getByText("Preview", { exact: true })).toHaveCount(0);
  await expect(page.locator("dialog")).toHaveCount(0);

  for (const app of apps) {
    const entry = page.locator(`#${app.slug}`);
    await expect(entry).toHaveAttribute("data-app-launcher", app.slug);
    await expect(entry.getByRole("heading", { level: 2, name: app.name, exact: true })).toBeVisible();
    await expect(entry.locator(".app-launcher__category")).toHaveText(app.category);
    await expect(entry.locator(".app-launcher__tagline")).toHaveText(app.tagline);
    await expect(entry.locator(".app-launcher__description")).toHaveText(app.description);
    const facts = entry.getByRole("list", { name: `${app.name} details` });

    // Exactly one link per card: the Open action (a plain site link while the app is coming soon).
    await expect(entry.getByRole("link")).toHaveCount(1);
    if (isLiveApp(app)) {
      await expect(facts.getByRole("listitem")).toHaveText([app.status, "Web app", "Add to home screen"]);
      const openLink = entry.getByRole("link", { name: `Open ${app.name} app`, exact: true });
      await expect(openLink).toHaveAttribute("href", app.origin.current);
      await expect(openLink).toHaveAttribute("target", "_blank");
      await expect(openLink).toHaveAttribute("rel", "noreferrer");
      await expect(openLink).toHaveAttribute("data-analytics-event", "app_launch");
      await expect(openLink).toHaveAttribute("data-analytics-app", app.slug);
      await expect(openLink).toContainText("Open");
    } else {
      // Never claims a live or installable product before it is deployed.
      await expect(facts.getByRole("listitem")).toHaveText([app.status, "Web app"]);
      await expect(entry).not.toContainText(/add to home screen|install/iu);
      await expect(entry.getByRole("link", { name: `Open ${app.name} app` })).toHaveCount(0);
      const siteLink = entry.getByRole("link", { name: `${app.name} site, coming soon`, exact: true });
      await expect(siteLink).toHaveAttribute("href", app.origin.current);
      await expect(siteLink).toHaveAttribute("target", "_blank");
      await expect(siteLink).toHaveAttribute("rel", "noreferrer");
      await expect(siteLink).not.toHaveAttribute("data-analytics-event", /./);
      await expect(siteLink).toContainText(new URL(app.origin.current).host);
    }

    const icon = entry.locator(".app-launcher__icon");
    await expect(icon).toHaveCount(1);
    await expect(icon).toHaveAttribute("src", app.display.icon.src);
    await expect(icon).toHaveAttribute("alt", "");
    if (app.display.poster) {
      await expect(entry.locator(`img[src="${app.display.poster.src}"]`)).toHaveCount(0);
    }
    await expect(entry.locator(`a[href="/apps/${app.slug}"]`)).toHaveCount(0);
    await expect(entry.locator("[data-review-placeholder]")).toHaveCount(0);
    await expect(entry.locator("video")).toHaveCount(0);
    await expect(entry.locator("details")).toHaveCount(0);
    // No invented ratings, counts or prices.
    await expect(entry).not.toContainText(/★|stars?\b|reviews?\b|downloads?\b|\$\d|free\b/iu);

    const response = await request.get(app.display.icon.src);
    expect(response.ok(), `${app.display.icon.src} should be served`).toBe(true);
  }

  await expect(page.locator("details")).toHaveCount(0);
  await expect(page.locator(".meta-chip")).toHaveCount(0);
  await expect(page.locator(".app-store-card__category")).toHaveCount(0);
  await expect(page.locator("[data-review-placeholder]")).toHaveCount(0);
  await expect(page.locator('img[src="/brand/trove-foxmark.png"]')).toHaveCount(0);
  const installGuide = page.getByRole("region", { name: "Add them to your home screen" });
  await expect(installGuide).toBeVisible();
  await expect(installGuide.getByRole("listitem")).toHaveCount(3);
  await expect(installGuide).toContainText("Tap Share, then Add to Home Screen.");
  await expect(installGuide).toContainText("Open the browser menu, then tap Install app.");
  await expect(installGuide).toContainText(
    "Use the install icon in the address bar or browser menu.",
  );
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    "content",
    new URL(productIdentity.linkPreview.url, productIdentity.canonicalOrigin).href,
  );
  await expect(page).toHaveTitle("Apps | Fawxzzy");
  await expect(page.locator("body")).not.toContainText("FawxzzyWeb");
  await expect(page.getByRole("navigation", { name: "Footer" })).toBeVisible();
});

test("apps route lists the older games on itch.io and the Playbook developer card", async ({ page }) => {
  await page.goto("/apps");

  // The data is the single source of truth; pin the three itch.io pages so a link change is deliberate.
  expect(games.map((game) => [game.slug, game.href])).toEqual([
    ["mazer-ue5", "https://clovercode.itch.io/mazer"],
    ["realm-blade", "https://bigpapaergodzillas.itch.io/realm-blade"],
    ["hard-pill-to-swallow", "https://clovercode.itch.io/hard-pill-to-swallow"],
  ]);

  const gamesSection = page.locator("section#games");
  await expect(gamesSection.getByRole("heading", { level: 2, name: "Games", exact: true })).toBeVisible();
  await expect(gamesSection).toContainText("Older games on itch.io");
  await expect(gamesSection.locator("[data-catalog-game]")).toHaveCount(3);
  await expect(gamesSection.getByRole("link")).toHaveCount(3);

  for (const game of games) {
    const card = gamesSection.locator(`[data-catalog-game="${game.slug}"]`);
    await expect(card).toHaveCount(1);
    await expect(card.getByRole("heading", { level: 3, name: game.name, exact: true })).toBeVisible();
    await expect(card.locator(".catalog-game__meta")).toHaveText(game.summary);
    await expect(card).toContainText(game.description);
    // The cover is a decorative name tile; the heading above carries the name for assistive tech.
    await expect(card.locator(".catalog-game__cover")).toHaveAttribute("aria-hidden", "true");
    await expect(card.getByRole("link")).toHaveCount(1);
    const play = card.getByRole("link", { name: /^Play on itch\.io/ });
    await expect(play).toHaveAttribute("href", game.href);
    await expect(play).toContainText(game.name);
  }

  // The games are not apps: they add no launcher cards and no install claims.
  await expect(page.locator("[data-app-launcher]")).toHaveCount(apps.length);
  await expect(gamesSection).not.toContainText(/add to home screen|install/iu);
  await expect(page.locator("body")).not.toContainText("Game covers are placeholders");

  const developer = page.locator('section[data-catalog-developer-tool="playbook"]');
  await expect(developer).toHaveCount(1);
  await expect(developer).toContainText("For developers");
  await expect(developer.getByRole("heading", { level: 2, name: "Playbook", exact: true })).toBeVisible();
  await expect(developer).toContainText(developerTool.description);
  await expect(developer.getByRole("link")).toHaveCount(1);
  const viewOnGitHub = developer.getByRole("link", { name: /^View on GitHub/ });
  await expect(viewOnGitHub).toHaveAttribute("href", "https://github.com/fawxzzy/playbook");
  expect(developerTool.href).toBe("https://github.com/fawxzzy/playbook");
});

test("deep links on Apps and About land below the sticky site header", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  // Every section or card with an id is a deep-link target. The pinned ids keep an empty scan from passing.
  const pinned: Record<string, string[]> = {
    "/apps": ["catalog", ...apps.map((app) => app.slug), "games"],
    "/about": ["experience", "education", "skills"],
  };

  for (const [route, expectedIds] of Object.entries(pinned)) {
    await page.goto(route);
    const ids = await page
      .locator("main section[id], main article[id]")
      .evaluateAll((nodes) => nodes.map((node) => node.id));
    expect(ids).toEqual(expect.arrayContaining(expectedIds));

    for (const id of ids) {
      // A fresh document load, the way a link from another page or site opens the anchor.
      await page.goto("about:blank");
      await page.goto(`${route}#${id}`);
      await expect
        .poll(
          () =>
            page.evaluate((targetId) => {
              const nav = document.querySelector(".site-nav");
              const target = document.getElementById(targetId);
              if (!nav || !target) return { missing: true };
              const navBottom = nav.getBoundingClientRect().bottom;
              const top = target.getBoundingClientRect().top;
              const atBottom =
                Math.ceil(window.scrollY + window.innerHeight) >= document.documentElement.scrollHeight - 1;
              return {
                sticky: getComputedStyle(nav).position === "sticky",
                // The target's top edge is not hidden under the header...
                clear: top >= navBottom - 0.5,
                // ...and the page really scrolled to it (or ran out of page below it).
                reached: top <= navBottom + 48 || atBottom,
              };
            }, id),
          { message: `${route}#${id} opens below the sticky site header` },
        )
        .toEqual({ sticky: true, clear: true, reached: true });
    }
  }
});

test("Apps launches each product without an extra detail page", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });

  await page.goto("/apps");
  const cards = page.locator("[data-app-launcher]");
  await expect(cards).toHaveCount(apps.length);
  for (const app of apps) {
    const card = page.locator(`#${app.slug}`);
    await expect(card.locator(".app-launcher__icon")).toBeVisible();
    await expect(card.locator("video")).toHaveCount(0);
    await expect(card.locator("details")).toHaveCount(0);
    await expect(card.getByRole("link")).toHaveAttribute("href", app.origin.current);
  }
  // Desktop: the two apps sit side by side.
  const desktopTops = await cards.evaluateAll((elements) => elements.map((element) => element.getBoundingClientRect().top));
  expect(desktopTops[1]).toBe(desktopTops[0]);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/apps");
  const launcherRects = await page.locator("[data-app-launcher]").evaluateAll((elements) =>
    elements.map((element) => {
      const rect = element.getBoundingClientRect();
      return { bottom: rect.bottom, left: rect.left, right: rect.right, top: rect.top };
    }),
  );
  // Phone: a single column of full-width cards, each fully inside the viewport.
  expect(launcherRects[1].top).toBeGreaterThanOrEqual(launcherRects[0].bottom);
  expect(launcherRects.every((rect) => rect.left >= 0 && rect.right <= 390)).toBe(true);
  const geometry = await page.evaluate(() => ({
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }));
  expect(geometry.scrollWidth).toBeLessThanOrEqual(geometry.clientWidth);
});

test("Wave 1 interactions retain 44px targets and reduced-motion restraint", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/apps");

  const targetHeights = await page
    .locator(".app-launcher__action, .catalog-game__link, .catalog-dev .catalog-button, .site-footer a")
    .evaluateAll((elements) => elements.map((element) => element.getBoundingClientRect().height));
  expect(targetHeights.length).toBeGreaterThan(apps.length + games.length);
  expect(Math.min(...targetHeights)).toBeGreaterThanOrEqual(44);

  const motion = await page.locator(".app-launcher__action").first().evaluate((element) => {
    const styles = getComputedStyle(element);
    return { animation: styles.animationName, transition: styles.transitionDuration };
  });
  expect(motion.animation).toBe("none");
  expect(motion.transition).toBe("0s");
});

test("public branding stays separate from repository and provider identity", async ({ request }) => {
  expect(productIdentity.publicName).toBe("Fawxzzy");
  expect(productIdentity.repositoryName).toBe("FawxzzyWeb");
  expect(productIdentity.providerSlug).toBe("fawxzzyweb");

  const manifestResponse = await request.get("/manifest.webmanifest");
  expect(manifestResponse.ok()).toBe(true);
  const manifest = await manifestResponse.json();
  expect(manifest.name).toBe("Fawxzzy");
  expect(manifest.short_name).toBe("Fawxzzy");

  for (const iconPath of [
    "/favicon.ico",
    "/favicon-16x16.png",
    "/favicon-32x32.png",
    "/app/icon-192.png",
    "/app/icon-512.png",
    "/icons/apple-touch-icon.png",
  ]) {
    const iconResponse = await request.get(iconPath);
    expect(iconResponse.ok(), `${iconPath} should be publicly available`).toBe(true);
  }

  expect(manifest.icons).toEqual([
    { src: "/app/icon-192.png", sizes: "192x192", type: "image/png" },
    { src: "/app/icon-512.png", sizes: "512x512", type: "image/png" },
  ]);

  expect(await sha256ForPublicAsset("/brand/fawxzzy-banner-v2.png")).toBe(
    "4CB01488B2C3AAFF3E96309B01462E2EF8590AD37489FC95D5E2A4B64AF35594",
  );
});

test("app origins use branded launch homes and preserve legacy rollback entrypoints", () => {
  const compatibilityOrigins = {
    fitness: "https://fawxzzy-fitness-local.vercel.app",
    mazer: "https://fawxzzy-mazer.vercel.app",
  } as const;

  for (const app of apps) {
    const compatibilityOrigin =
      compatibilityOrigins[app.slug as keyof typeof compatibilityOrigins];

    expect(app.origin.current).toBe(`https://${app.slug}.fawxzzy.com`);
    expect(app.origin.plannedCanonical).toBe(`https://${app.slug}.fawxzzy.com`);
    if (isLiveApp(app) && app.slug === "finance") {
      // Born on its own subdomain (2026-12-29): there is no legacy origin to preserve or roll back to.
      expect(compatibilityOrigin).toBeUndefined();
      expect(app.origin.preserveOnCutover).toEqual([]);
    } else if (isLiveApp(app)) {
      expect(compatibilityOrigin, `${app.name} needs a known compatibility origin`).toBeDefined();
      expect(app.origin.current).not.toBe(compatibilityOrigin);
      expect(app.origin.preserveOnCutover).toContain(compatibilityOrigin);
    } else {
      // Not deployed yet: there is no legacy origin to preserve.
      expect(app.origin.preserveOnCutover).toEqual([]);
    }
  }

  // The catalog entry and the OAuth app registry (sign-in) must name the same Finance origin.
  const finance = apps.find((app) => app.slug === "finance");
  expect(finance?.name).toBe("Fawxzzy Finance");
  expect(finance?.origin.current).toBe(oauthApps.finance.origin);
  // Live since 2026-12-29: installable, kept on the device. No account or cloud claims until W-B (sign-in verified).
  expect(finance && isLiveApp(finance)).toBe(true);
  expect(finance?.latestUpdate).toBe("Installable and kept on your device");
  expect(finance?.description).not.toMatch(/account|private|sync|cloud|bank|reminder/iu);
});
// One display name per app: the card title (and detail page, icon alt, structured data) is `app.name`, and the
// account site's sign-in marker and the email marker print the same name, so a short title cannot creep back in.
test("each app card title matches its account-site marker", () => {
  const markers = { fitness: authThemes.fitness, mazer: authThemes.mazer, finance: authThemes.finance } as const;
  expect(apps.find((app) => app.slug === "fitness")?.name).toBe("Fawxzzy Fitness");
  for (const [slug, theme] of Object.entries(markers)) {
    const app = apps.find((entry) => entry.slug === slug);
    expect(app?.name, `${slug} card title`).toBe(theme.kicker);
    expect(theme.accountLabel, `${slug} account label`).toBe(`${theme.kicker} account`);
  }
});


test("vendored media matches its centralized provenance hashes", async () => {
  const fitness = apps.find((app) => app.slug === "fitness");
  const mazer = apps.find((app) => app.slug === "mazer");

  expect(fitness?.latestUpdate).toBe("New 60-second live product walkthrough");
  expect(fitness?.trailer?.durationLabel).toBe("1:00");
  expect(mazer?.latestUpdate).toBe("Current gameplay preview");
  expect(mazer?.trailer?.durationLabel).toBe("0:25");

  for (const app of apps) {
    expect(await sha256ForPublicAsset(app.icon.src)).toBe(app.icon.sha256);
    expect(await sha256ForPublicAsset(app.display.icon.src)).toBe(app.display.icon.sha256);
    if (app.display.poster) {
      expect(await sha256ForPublicAsset(app.display.poster.src)).toBe(app.display.poster.sha256);
    }
    if (app.trailer) {
      expect(await sha256ForPublicAsset(app.trailer.video.src)).toBe(app.trailer.video.sha256);
      expect(await sha256ForPublicAsset(app.trailer.poster.src)).toBe(app.trailer.poster.sha256);
      const captions = await readFile(
        resolve(process.cwd(), "public", app.trailer.captionsSrc.replace(/^\//, "")),
        "utf8",
      );
      expect(captions).toMatch(/^WEBVTT/);
    }
  }
});

test("Trove compatibility points people and search engines to Apps", async ({ page }) => {
  await page.goto("/trove");

  await expect(page.locator('main[data-compatibility-identity="trove"]')).toBeVisible();
  await expect(page.locator('[data-system-state="unavailable"]')).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Trove is now Apps.",
  );
  await expect(page.getByRole("link", { name: "Browse apps" })).toHaveAttribute(
    "href",
    "/apps",
  );
  await expect(page.locator("[data-product-showcase], video")).toHaveCount(0);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    `${productIdentity.canonicalOrigin}/apps`,
  );
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  expect(productIdentity.legacyProviderOrigin).toBe("https://fawxzzy-trove.vercel.app");
});

test("missing routes use the shared recoverable system surface", async ({ page }) => {
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    const response = await page.goto("/this-page-does-not-exist");

    expect(response?.status()).toBe(404);
    // Auth Surface v2 status screen: app icon, title, lead, one dock.
    await expect(page.locator('[data-auth-surface="not-found"]')).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Page not found");
    await expect(page.locator('[data-auth-surface="not-found"] .auth-lead')).toHaveText("That page does not exist.");
    // The brand label sits under the icon and above the title, like the form screens' head.
    const order = await page.locator('[data-auth-surface="not-found"]').evaluate((surface) => {
      const top = (selector: string) => surface.querySelector(selector)?.getBoundingClientRect().top ?? Number.NaN;
      return { icon: top(".auth-app-icon"), kicker: top(".auth-kicker"), title: top(".auth-title") };
    });
    await expect(page.locator('[data-auth-surface="not-found"] .auth-kicker')).toHaveText("Fawxzzy");
    expect(order.kicker).toBeGreaterThan(order.icon);
    expect(order.title).toBeGreaterThan(order.kicker);
    await expect(page.getByRole("link", { name: "Go to account" })).toHaveAttribute(
      "href",
      "https://account.fawxzzy.com/account",
    );
    const geometry = await page.evaluate(() => ({
      clientWidth: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }));
    expect(geometry.scrollWidth).toBeLessThanOrEqual(geometry.clientWidth);
  }

  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(results.violations).toEqual([]);
});

test("route and root error boundaries use explicit shared recovery states", async () => {
  const routeError = await readFile(resolve(process.cwd(), "src", "app", "error.tsx"), "utf8");
  const globalError = await readFile(
    resolve(process.cwd(), "src", "app", "global-error.tsx"),
    "utf8",
  );

  // Auth Surface v2: both boundaries are the "Could not load" status screen with one Try again dock.
  // They ship on every route, so they take the small status-copy leaf, never the whole matrix.
  for (const source of [routeError, globalError]) {
    expect(source).toContain('surface="crash"');
    expect(source).toContain("notice={PAGE_CRASH_NOTICE}");
    expect(source).toContain('from "@/lib/auth/status-copy"');
    expect(source).toContain('from "@/components/account/auth-status"');
    expect(source).not.toContain("@/lib/auth/copy-matrix");
    expect(source).not.toMatch(/Something went wrong/i);
  }
  // Try again is proven by the rendering test below, not by source text. Unstable framework props
  // (Next.js renamed `unstable_retry` to `retry` in 16.3 and dropped the old name) must not come back.
  for (const source of [routeError, globalError]) expect(source).not.toMatch(/\bunstable_/);
  expect(globalError).toContain("<html lang=\"en\">");
  expect(globalError).not.toContain("error.message");
});

// A render fault (test origin only, src/components/system/render-fault-probe.tsx) shows each crash
// screen; Try again must re-render the page once the fault is gone. Fails if the boundary calls a prop
// the installed Next.js does not pass (the 16.4 `unstable_retry` break).
for (const { kind, boundary, globalScreen } of [
  { kind: "route", boundary: "error.tsx", globalScreen: false },
  { kind: "root", boundary: "global-error.tsx", globalScreen: true },
] as const) {
  test(`the ${boundary} crash screen recovers with Try again`, async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));

    await page.goto(`/apps?render_fault=${kind}`);
    const crash = page.locator('[data-auth-surface="crash"]');
    await expect(crash).toBeVisible();
    // The root fault must reach global-error (it replaces the whole document), the route fault error.tsx.
    await expect(page.locator(".system-page--global")).toHaveCount(globalScreen ? 1 : 0);
    await expect(crash.getByText("Could not load")).toBeVisible();

    await page.evaluate(() => window.sessionStorage.setItem("fawxzzy.render-fault", "off"));
    await crash.getByRole("button", { name: "Try again", exact: true }).click();

    await expect(crash).toHaveCount(0);
    // Recovered means the catalog page itself is back. The nav is no proof: the route crash screen
    // (error.tsx) and not-found render SiteNav too, so assert elements only the catalog page renders.
    await expect(page.getByRole("heading", { level: 1, name: "Apps", exact: true })).toBeVisible();
    await expect(page.locator("#catalog")).toBeVisible();
    expect(pageErrors.filter((message) => !message.startsWith("Test render fault"))).toEqual([]);
  });
}

test("provider redirects preserve permanent and reversible compatibility boundaries", async () => {
  const vercelConfig = JSON.parse(await readFile(resolve(process.cwd(), "vercel.json"), "utf8"));
  const readme = await readFile(resolve(process.cwd(), "README.md"), "utf8");

  expect(readme).toContain("Real static fallback pages exist only for `/discover` and `/trove`");
  expect(readme).toContain("`/` is the bio home");
  expect(readme).toContain("paths are provider-only redirects");
  expect(readme).toContain("local and non-Vercel static hosts intentionally return 404");

  expect(vercelConfig.redirects).toContainEqual({
    source: "/apps/fitness/preview",
    destination: "https://fitness.fawxzzy.com",
    permanent: true,
  });
  expect(vercelConfig.redirects).toContainEqual({
    source: "/apps/fitness",
    destination: "https://fitness.fawxzzy.com",
    permanent: true,
  });
  expect(vercelConfig.redirects).toContainEqual({
    source: "/apps/mazer",
    destination: "https://mazer.fawxzzy.com",
    permanent: true,
  });
  expect(vercelConfig.redirects).toContainEqual({
    source: "/apps/finance",
    destination: "https://finance.fawxzzy.com",
    permanent: true,
  });
  // The apex root is the bio home (2026-12-29). The only `/` redirect allowed is the
  // reversible one scoped to the account host, which keeps account.fawxzzy.com/ on Apps.
  expect(
    vercelConfig.redirects.filter((redirect: { source: string }) => redirect.source === "/"),
  ).toEqual([
    {
      source: "/",
      has: [{ type: "host", value: "account.fawxzzy.com" }],
      destination: "/apps",
      permanent: false,
    },
  ]);
  expect(vercelConfig.redirects).toContainEqual({
    source: "/discover",
    destination: "/apps?compatibility=discover",
    permanent: true,
  });
  expect(vercelConfig.redirects).toContainEqual({
    source: "/trove",
    destination: "/apps?compatibility=trove",
    permanent: false,
  });
});

test("public routes load without browser errors or framework overlays", async ({ context }, testInfo) => {
  for (const route of [
    "/",
    "/apps",
    "/about",
    "/discover",
    "/trove",
  ]) {
    const page = await context.newPage();
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") {
        errors.push(`console: ${message.text()}`);
      }
    });
    page.on("pageerror", (error) => {
      // Playwright WebKit 26.5 can throw this inside native modern-media-controls
      // layout. Real Fitness and Mazer playback is verified separately.
      const isKnownWebKitMediaControlsError =
        testInfo.project.name === "mobile-webkit" &&
        error.message === "Temporal.Duration properties must be finite and of consistent sign";

      if (!isKnownWebKitMediaControlsError) {
        errors.push(`page: ${error.message}`);
      }
    });

    await page.goto(route, { waitUntil: "networkidle" });
    await expect(
      page.locator('[data-nextjs-dialog], .vite-error-overlay, #webpack-dev-server-client-overlay'),
    ).toHaveCount(0);
    expect(errors, `${route} should load without browser errors`).toEqual([]);
    await page.close();
  }
});

for (const route of [
  "/",
  "/apps",
  "/about",
  "/discover",
  "/trove",
]) {
  test(`${route} has no automated WCAG A/AA violations`, async ({ page }) => {
    await page.goto(route);
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa"])
      .analyze();

    expect(results.violations).toEqual([]);
  });
}

test("primary navigation adapts without clipping from 320px through desktop", async ({ page }) => {
  const routes = [
    "/",
    "/apps",
    "/about",
    "/discover",
    "/trove",
  ];
  const destinations = [
    ["Home", "/"],
    ["Apps", "/apps"],
  ] as const;

  for (const width of [320, 360]) {
    await page.setViewportSize({ width, height: 844 });

    for (const route of routes) {
      await page.goto(route);
      const dimensions = await page.evaluate(() => ({
        clientWidth: document.documentElement.clientWidth,
        scrollWidth: document.documentElement.scrollWidth,
      }));

      expect(dimensions.scrollWidth, `${route} at ${width}px`).toBeLessThanOrEqual(
        dimensions.clientWidth,
      );
      // <main id="main-content"> is also the crash screen's root, so rule the crash screen out explicitly.
      await expect(page.locator('[data-auth-surface="crash"]')).toHaveCount(0);
      await expect(page.locator("main#main-content")).toBeVisible();

      const primaryNav = page.getByRole("navigation", { name: "Primary" });
      if (!(await primaryNav.count())) continue;

      for (const [name, href] of destinations) {
        const link = primaryNav.getByRole("link", { name, exact: true });
        await expect(link).toBeVisible();
        await expect(link).toHaveAttribute("href", href);
      }

      const geometry = await primaryNav.evaluate((nav) => {
        const brand = nav.querySelector<HTMLElement>(".site-nav__brand");
        const links = nav.querySelector<HTMLElement>(".site-nav__links");
        const targets = [...nav.querySelectorAll<HTMLElement>("a")];

        if (!brand || !links) {
          throw new Error("Primary navigation geometry is incomplete");
        }

        const navRect = nav.getBoundingClientRect();
        const brandRect = brand.getBoundingClientRect();
        const linksRect = links.getBoundingClientRect();
        const targetRects = targets.map((target) => target.getBoundingClientRect());

        return {
          brandBottom: brandRect.bottom,
          linksClientWidth: links.clientWidth,
          linksLeft: linksRect.left,
          linksRight: linksRect.right,
          linksScrollWidth: links.scrollWidth,
          linksTop: linksRect.top,
          minimumTargetHeight: Math.min(...targetRects.map((rect) => rect.height)),
          navLeft: navRect.left,
          navRight: navRect.right,
          targetsInsideNav: targetRects.every(
            (rect) => rect.left >= navRect.left - 1 && rect.right <= navRect.right + 1,
          ),
        };
      });

      expect(geometry.linksTop, `${route} at ${width}px`).toBeLessThan(
        geometry.brandBottom,
      );
      expect(geometry.linksLeft).toBeGreaterThanOrEqual(geometry.navLeft);
      expect(geometry.linksRight).toBeLessThanOrEqual(geometry.navRight);
      expect(geometry.linksScrollWidth).toBeLessThanOrEqual(geometry.linksClientWidth);
      expect(geometry.targetsInsideNav).toBe(true);
      expect(geometry.minimumTargetHeight).toBeGreaterThanOrEqual(44);
      await expect(primaryNav.locator(".site-nav__presence")).toBeVisible();
      // About me is a footer destination, so the primary tabs mark no current page on /about.
      await expect(primaryNav.locator('a[aria-current="page"]'), `${route} current tab`).toHaveCount(
        route === "/about" ? 0 : 1,
      );
    }
  }

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/discover");
  const primaryNav = page.getByRole("navigation", { name: "Primary" });
  const desktopGeometry = await primaryNav.evaluate((nav) => {
    const brand = nav.querySelector<HTMLElement>(".site-nav__brand");
    const links = nav.querySelector<HTMLElement>(".site-nav__links");
    if (!brand || !links) throw new Error("Primary navigation geometry is incomplete");
    const brandRect = brand.getBoundingClientRect();
    const linksRect = links.getBoundingClientRect();
    return {
      brandBottom: brandRect.bottom,
      brandRight: brandRect.right,
      brandTop: brandRect.top,
      linksBottom: linksRect.bottom,
      linksLeft: linksRect.left,
      linksTop: linksRect.top,
    };
  });

  expect(desktopGeometry.brandRight).toBeLessThanOrEqual(desktopGeometry.linksLeft);
  expect(desktopGeometry.brandTop).toBeLessThan(desktopGeometry.linksBottom);
  expect(desktopGeometry.linksTop).toBeLessThan(desktopGeometry.brandBottom);
  await expect(primaryNav.locator('a[aria-current="page"]')).toHaveCount(1);
});

// 2026-12-08: the owner's fourth tab (Projects) wrapped under the brand at 320 and 360px once the live
// "N online" count was showing. The count only renders on production origins, so this test stands the
// live markup in (the same markup `presence-counter.tsx` renders) and requires one row of four tabs.
test("owner navigation keeps Home, Apps, Projects and Account on one row at phone widths", async ({
  context,
  baseURL,
  page,
}) => {
  // The test origin is a local-test account origin, so the tab needs the server's owner answer (stubbed,
  // as in first-party-analytics-account.spec.ts) rather than the hint cookie the main site uses.
  await context.route(`${baseURL}/api/projects/access`, (route) => route.fulfill({ status: 200, json: { owner: true } }));

  for (const width of [320, 360, 375, 390, 430]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/apps?auth_test=session");
    const nav = page.getByRole("navigation", { name: "Primary" });
    await expect(nav.getByRole("link", { name: "Projects", exact: true })).toBeVisible();
    await nav.locator(".site-nav__presence").evaluate((presence) => {
      presence.setAttribute("data-state", "live");
      presence.innerHTML =
        '<span aria-hidden="true" class="site-nav__presence-dot"></span><span class="site-nav__presence-count">12<span class="site-nav__presence-word"> online</span></span>';
    });

    const rows = await nav.evaluate((element) => {
      const links = [...element.querySelectorAll<HTMLElement>(".site-nav__links a")].map((link) => {
        const rect = link.getBoundingClientRect();
        return { left: rect.left, right: rect.right, top: Math.round(rect.top), text: link.textContent?.trim() };
      });
      const navRect = element.getBoundingClientRect();
      const lead = element.querySelector<HTMLElement>(".site-nav__lead")?.getBoundingClientRect();
      return { lead: lead?.right ?? 0, links, navLeft: navRect.left, navRight: navRect.right };
    });

    expect(rows.links.map((link) => link.text), `tabs at ${width}px`).toEqual([
      "Home",
      "Apps",
      "Projects",
      "Account",
    ]);
    expect(new Set(rows.links.map((link) => link.top)).size, `one row at ${width}px`).toBe(1);
    expect(rows.links[0].left, `tabs clear the brand at ${width}px`).toBeGreaterThanOrEqual(rows.lead);
    expect(rows.links[3].right, `tabs inside the nav at ${width}px`).toBeLessThanOrEqual(rows.navRight);
    const scroll = await page.evaluate(() => ({
      client: document.documentElement.clientWidth,
      scroll: document.documentElement.scrollWidth,
    }));
    expect(scroll.scroll, `no sideways scroll at ${width}px`).toBeLessThanOrEqual(scroll.client);
  }
});

test("app names stay inside their store cards", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/apps");
  const cardGeometry = await page.locator("[data-app-launcher]").evaluateAll((cards) =>
    cards.map((card) => {
      const cardRect = card.getBoundingClientRect();
      const headingRect = card.querySelector(".app-launcher__titles h2")?.getBoundingClientRect();
      return {
        cardLeft: cardRect.left,
        cardRight: cardRect.right,
        headingLeft: headingRect?.left ?? 0,
        headingRight: headingRect?.right ?? Number.POSITIVE_INFINITY,
      };
    }),
  );

  for (const geometry of cardGeometry) {
    expect(geometry.headingLeft).toBeGreaterThanOrEqual(geometry.cardLeft);
    expect(geometry.headingRight).toBeLessThanOrEqual(geometry.cardRight);
  }
});

test("primary navigation stays viewport-sticky while the document owns scrolling", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 520 });

  for (const route of [
    "/",
    "/apps",
    "/about",
    "/discover",
  ]) {
    await page.goto(route);

    const primaryNav = page.getByRole("navigation", { name: "Primary" });
    const initial = await primaryNav.evaluate((nav) => {
      const style = getComputedStyle(nav);
      const main = nav.closest<HTMLElement>("main#main-content");

      if (!main) throw new Error("Primary navigation page shell is missing");

      return {
        documentScrollHeight: document.documentElement.scrollHeight,
        mainScrollTop: main.scrollTop,
        position: style.position,
        stickyTop: Number.parseFloat(style.top),
        viewportHeight: window.innerHeight,
      };
    });

    expect(initial.position, `${route} position`).toBe("sticky");
    expect(initial.stickyTop, `${route} sticky top`).toBeGreaterThanOrEqual(0);
    expect(initial.mainScrollTop, `${route} initial main scroll`).toBe(0);
    expect(initial.documentScrollHeight, `${route} document-owned page height`).toBeGreaterThan(
      initial.viewportHeight,
    );

    await page.evaluate(() => {
      window.scrollTo({ top: Math.min(480, document.documentElement.scrollHeight), behavior: "instant" });
    });

    await expect
      .poll(() => page.evaluate(() => window.scrollY), {
        message: `${route} should scroll the document`,
      })
      .toBeGreaterThan(0);
    await expect
      .poll(
        () =>
          primaryNav.evaluate((nav) => {
            const stickyTop = Number.parseFloat(getComputedStyle(nav).top);
            return Math.abs(nav.getBoundingClientRect().top - stickyTop);
          }),
        { message: `${route} navigation should remain at its sticky viewport offset` },
      )
      .toBeLessThanOrEqual(2);

    const settled = await page.evaluate(() => {
      const main = document.querySelector<HTMLElement>("main#main-content");
      if (!main) throw new Error("Primary navigation page shell is missing");

      return {
        clientWidth: document.documentElement.clientWidth,
        mainScrollTop: main.scrollTop,
        scrollWidth: document.documentElement.scrollWidth,
      };
    });

    expect(settled.mainScrollTop, `${route} must not gain nested scrolling`).toBe(0);
    expect(settled.scrollWidth, `${route} horizontal overflow`).toBeLessThanOrEqual(
      settled.clientWidth,
    );
  }
});

test("health and manifest remain available with the public identity", async ({ request }) => {
  const healthResponse = await request.get("/healthz.json");
  expect(healthResponse.ok()).toBe(true);

  const manifestResponse = await request.get("/manifest.webmanifest");
  expect(manifestResponse.ok()).toBe(true);
  const manifest = await manifestResponse.json();
  expect(manifest.name).toBe(productIdentity.publicName);
  expect(manifest.start_url).toBe(productIdentity.appsPath);
});
