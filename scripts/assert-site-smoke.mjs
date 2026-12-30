import { apps, developerTool, games } from "../src/data/apps.ts";
import { portfolioBio, portfolioContact, portfolioExperience } from "../src/data/portfolio.ts";

const catalogApps = apps.map((app) => ({
  live: app.availability === "live",
  name: app.name,
  origin: app.origin.current,
}));

async function assertRoute(baseUrl, path, expectedText) {
  const response = await fetch(`${baseUrl}${path}`);
  if (!response.ok) {
    throw new Error(`${path} returned ${response.status}.`);
  }

  const html = await response.text();
  if (!html.includes(expectedText)) {
    throw new Error(`${path} did not include the expected Fawxzzy public-brand text.`);
  }

  return html;
}

// Owner pick 2026-12-29: the footer is Apps, About me, Account on every page.
function assertFooterLinks(html, path) {
  const footerHtml = html.slice(html.indexOf('aria-label="Footer"'));
  const footerNavHtml = footerHtml.slice(0, footerHtml.indexOf("</nav>"));
  const footerLinks = [...footerNavHtml.matchAll(/<a [^>]*>([^<]*)<\/a>/g)].map((match) => match[1]);
  if (JSON.stringify(footerLinks) !== JSON.stringify(["Apps", "About me", "Account"])) {
    throw new Error(`The shared footer on ${path} exposed unexpected links: ${footerLinks.join(", ")}.`);
  }
  if (!footerNavHtml.includes('href="/about"')) {
    throw new Error(`The footer About me link on ${path} does not open /about.`);
  }
}

// The home and About pages publish no email and no personal location line (owner pick 2026-12-29).
function assertNoContactDetails(html, path) {
  for (const retired of ["mailto:", '"email":"', "Open to remote"]) {
    if (html.includes(retired)) {
      throw new Error(`${path} published a retired contact detail: ${retired}.`);
    }
  }
}

export async function assertSiteSmoke(baseUrl) {
  // `/` is the bio home (owner pick 2026-12-29; a real static page since 2026-11-30, not a redirect).
  const rootHtml = await assertRoute(baseUrl, "/", "Zachariah Redfield");
  if (rootHtml.includes('http-equiv="refresh"') || rootHtml.includes("data-compatibility-identity")) {
    throw new Error("The root still rendered the retired Apps redirect fallback.");
  }
  for (const required of [
    "Software Engineer",
    portfolioBio.headline,
    portfolioBio.byline,
    "/brand/fawxzzy-wolf.png",
    `href="${portfolioContact.linkedin.href}"`,
    `href="${portfolioContact.github.href}"`,
    'id="fawxzzy-person-structured-data"',
  ]) {
    if (!rootHtml.includes(required)) {
      throw new Error(`The bio home is missing ${required}.`);
    }
  }
  const seeMyApps = rootHtml.match(/<a\b[^>]*>See my apps<\/a>/);
  if (!seeMyApps || !seeMyApps[0].includes('href="/apps"')) {
    throw new Error("The bio home did not link See my apps to /apps.");
  }
  for (const retired of [
    "Built by Fawxzzy.",
    "Creator. Builder. Fitness. Gamer.",
    "/brand/fawxzzy-banner-v2-hero.webp",
    "creator-profile",
    "storefront-hero",
    "tiktok.com",
    // The 2026-11-30 dossier home: its resume moved to /about, the rest was dropped (owner pick 2026-12-29).
    "portfolio-dossier",
    'id="projects"',
    'id="experience"',
    'id="contact"',
    "Newest first",
  ]) {
    if (rootHtml.includes(retired)) {
      throw new Error(`The bio home rendered retired Home content: ${retired}.`);
    }
  }
  assertNoContactDetails(rootHtml, "/");
  assertFooterLinks(rootHtml, "/");
  if (rootHtml.includes("data-app-card") || rootHtml.includes("data-app-launcher")) {
    throw new Error("The bio home duplicated the app catalog instead of linking to it.");
  }
  const appsHtml = await assertRoute(
    baseUrl,
    "/apps",
    "Add them to your home screen",
  );
  for (const app of catalogApps) {
    if (!appsHtml.includes(`href="${app.origin}"`)) {
      throw new Error(`/apps did not link ${app.name} directly to ${app.origin}.`);
    }
    if (app.live && !appsHtml.includes(`aria-label="Open ${app.name} app"`)) {
      throw new Error(`/apps did not render the direct app-icon launch action for ${app.name}.`);
    }
    if (!app.live) {
      // A coming-soon app must not be offered as launchable or installable.
      if (appsHtml.includes(`aria-label="Open ${app.name} app"`)) {
        throw new Error(`/apps offered Open for ${app.name} before it is live.`);
      }
      if (!appsHtml.includes(`aria-label="${app.name} site, coming soon"`)) {
        throw new Error(`/apps did not render the coming-soon site link for ${app.name}.`);
      }
    }
    if (appsHtml.includes(`href="/apps/${app.name.toLowerCase()}"`)) {
      throw new Error(`/apps still rendered the retired ${app.name} detail route.`);
    }
  }
  for (const asset of [
    "/apps/fitness/storefront-icon.webp",
    "/apps/mazer/storefront-icon.webp",
    "/apps/finance/storefront-icon.webp",
  ]) {
    if (!appsHtml.includes(asset)) {
      throw new Error(`/apps did not render centralized catalog asset ${asset}.`);
    }
  }
  const disclosureCount = (appsHtml.match(/<details\b/g) ?? []).length;
  if (disclosureCount !== 0) {
    throw new Error(`/apps rendered ${disclosureCount} retired trailer disclosures.`);
  }
  const primaryTrailerCount = (appsHtml.match(/class="trailer-player"/g) ?? []).length;
  if (primaryTrailerCount !== 0) {
    throw new Error(`/apps rendered ${primaryTrailerCount} trailer players before a product was selected.`);
  }
  if (appsHtml.includes('/brand/trove-foxmark.png')) {
    throw new Error("The retired Trove hero image is still present on /apps.");
  }
  if ((appsHtml.match(/data-app-launcher=/g) ?? []).length !== catalogApps.length) {
    throw new Error("The Apps page did not render one launcher tile per app.");
  }
  if ((appsHtml.match(/data-review-placeholder=/g) ?? []).length !== 0) {
    throw new Error("The app catalog still advertises reviews that do not exist.");
  }
  if (!appsHtml.includes("Add them to your home screen")) {
    throw new Error("The app catalog did not render the brief installation guide.");
  }
  // Owner pick 2026-12-29: a Games row (older itch.io games) and a "For developers" Playbook card
  // sit under the install steps.
  if (!appsHtml.includes('id="games"')) {
    throw new Error("/apps did not render the Games row.");
  }
  for (const game of games) {
    if (!appsHtml.includes(`data-catalog-game="${game.slug}"`) || !appsHtml.includes(`href="${game.href}"`)) {
      throw new Error(`/apps did not render ${game.name} with its itch.io link ${game.href}.`);
    }
  }
  if ((appsHtml.match(/data-catalog-game=/g) ?? []).length !== games.length) {
    throw new Error("/apps did not render exactly one card per game.");
  }
  if (appsHtml.includes("Game covers are placeholders")) {
    throw new Error("/apps shipped the placeholder-cover note the owner pick left out.");
  }
  if (
    !appsHtml.includes(`data-catalog-developer-tool="${developerTool.name.toLowerCase()}"`) ||
    !appsHtml.includes(`href="${developerTool.href}"`)
  ) {
    throw new Error(`/apps did not render the ${developerTool.name} developer card linking ${developerTool.href}.`);
  }
  // Previews are retired as outdated: no preview or feedback controls and no preview posters.
  if (/storefront-poster|data-app-preview|data-app-feedback|<dialog\b/u.test(appsHtml)) {
    throw new Error("/apps still rendered retired preview or feedback controls.");
  }
  if (appsHtml.includes("Pick your app.") || appsHtml.includes("App catalog")) {
    throw new Error("The Apps page rendered retired catalog-introduction copy.");
  }
  if (!appsHtml.includes('aria-label="Footer"')) {
    throw new Error("The app catalog did not render the shared site footer.");
  }
  if (!appsHtml.includes('href="https://account.fawxzzy.com/account"')) {
    throw new Error("The app catalog did not link to the canonical Fawxzzy account.");
  }
  if (!appsHtml.includes('href="/">Home</a>')) {
    throw new Error("The shared navigation did not link Home to the portfolio at /.");
  }
  if (appsHtml.includes(">Discover</a>")) {
    throw new Error("The shared navigation or footer still exposed a retired Discover link.");
  }
  if (appsHtml.includes('href="/newsletter"')) {
    throw new Error("The app catalog still linked to the retired newsletter archive.");
  }
  assertFooterLinks(appsHtml, "/apps");

  // `/about` carries the resume material that left the home (owner pick 2026-12-29), with no email.
  const aboutHtml = await assertRoute(baseUrl, "/about", "Zachariah Redfield");
  for (const required of ['id="experience"', 'id="education"', 'id="skills"', "Jun 2025", "Apr 2024"]) {
    if (!aboutHtml.includes(required)) {
      throw new Error(`/about is missing ${required}.`);
    }
  }
  for (const role of portfolioExperience) {
    if (!aboutHtml.includes(role.dates)) {
      throw new Error(`/about did not render the ${role.organization} dates ${role.dates}.`);
    }
  }
  assertNoContactDetails(aboutHtml, "/about");
  assertFooterLinks(aboutHtml, "/about");

  const discoverHtml = await assertRoute(
    baseUrl,
    "/discover",
    "Everything is together now.",
  );
  if (!discoverHtml.includes('data-compatibility-identity="discover"')) {
    throw new Error("Discover compatibility identity was not rendered.");
  }
  if (!discoverHtml.includes('href="/apps"')) {
    throw new Error("/discover did not point to the canonical Apps page.");
  }
  if (discoverHtml.includes("data-app-card") || discoverHtml.includes("data-product-showcase")) {
    throw new Error("/discover duplicated product content instead of remaining lightweight.");
  }
  const externalDiscoverLinks = [...discoverHtml.matchAll(/<a [^>]*href="(https?:[^"]+)"/g)]
    .map((match) => match[1])
    .filter((href) => !href.startsWith("https://account.fawxzzy.com/"));
  if (externalDiscoverLinks.length > 0) {
    throw new Error(`/discover rendered retired external destinations: ${externalDiscoverLinks.join(", ")}.`);
  }

  const compatibilityHtml = await assertRoute(
    baseUrl,
    "/trove",
    "The app catalog has a shorter name",
  );
  if (!compatibilityHtml.includes('data-compatibility-identity="trove"')) {
    throw new Error("Trove compatibility identity was not rendered.");
  }

  // Auth Surface v2: each route's first static paint is its titled screen (copy matrix titles).
  const accountRoutes = [
    ["/login", ">Welcome<"],
    ["/account", ">Checking your account…<"],
    ["/auth/confirm", ">Confirming your email…<"],
    ["/auth/callback", ">Signing you in…<"],
    ["/reset-password", ">Reset password<"],
  ];
  for (const [path, expectedText] of accountRoutes) {
    const html = await assertRoute(baseUrl, path, expectedText);
    if (!html.includes("https://account.fawxzzy.com")) {
      throw new Error(`${path} did not carry the canonical shared-account origin.`);
    }
  }

  const healthResponse = await fetch(`${baseUrl}/healthz.json`);
  if (!healthResponse.ok) {
    throw new Error(`Health route returned ${healthResponse.status}.`);
  }

  const health = await healthResponse.json();
  if (
    health.status !== "ok" ||
    health.app !== "fawxzzyweb" ||
    health.accountPortalCapability !== "phase1-source" ||
    health.catalogCapability !== "trove"
  ) {
    throw new Error("Health payload did not match the FawxzzyWeb compatibility contract.");
  }

  const manifestResponse = await fetch(`${baseUrl}/manifest.webmanifest`);
  if (!manifestResponse.ok) {
    throw new Error("Manifest route did not respond successfully.");
  }

  const manifest = await manifestResponse.json();
  if (
    manifest.name !== "Fawxzzy" ||
    manifest.short_name !== "Fawxzzy" ||
    manifest.start_url !== "/apps"
  ) {
    throw new Error("Manifest identity did not match the Fawxzzy public-brand contract.");
  }
}
