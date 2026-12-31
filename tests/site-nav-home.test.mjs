import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { loadPortalModule } from "./helpers/load-portal-ts.mjs";

/**
 * 2026-12-08: a signed-in phone could open Account or Projects (account.fawxzzy.com), tap Apps and
 * then never get back to the main site, because `vercel.json` sends that host's "/" to /apps and
 * the nav's Home link was a relative "/". This runs the real `siteHomeHref` and reads the sources
 * that cannot run without a browser. It also pins the contact rule: no public page carries an email
 * address (owner pick 2026-12-29: the bio home and About show none), and every legal / Help / support
 * surface keeps the support address.
 */
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFileSync(resolve(root, path), "utf8");
const { siteHomeHref } = loadPortalModule("src/lib/site-home-href.ts");

test("on the account host Home points at the main site, not a relative root", () => {
  assert.equal(siteHomeHref("https://account.fawxzzy.com"), "https://fawxzzy.com/");
});

test("every other origin keeps the relative root", () => {
  for (const origin of [
    "https://fawxzzy.com",
    "https://www.fawxzzy.com",
    "http://localhost:3000",
    "http://127.0.0.1:3481",
    "https://fawxzzy-web-abc123.vercel.app",
    "https://example.com",
    "not a url",
    "",
  ]) {
    assert.equal(siteHomeHref(origin), "/", origin);
  }
});

test("the account host really does redirect its root to /apps (the reason for the swap)", () => {
  const { redirects } = JSON.parse(read("vercel.json"));
  const rule = redirects.find((entry) => entry.source === "/" && entry.has?.some((h) => h.value === "account.fawxzzy.com"));
  assert.ok(rule, "expected the account-host root redirect in vercel.json");
  assert.equal(rule.destination, "/apps");
});

test("the nav's wolf mark and Home tab both use the swapping link, never a bare relative link", () => {
  const nav = read("src/components/site/site-nav.tsx");
  const uses = nav.match(/<SiteHomeLink/g) ?? [];
  assert.equal(uses.length, 2, "brand mark and Home tab");
  assert.doesNotMatch(nav, /href="\/"/);
  assert.doesNotMatch(nav, /StaticLink[^>]*href=\{?["']\/["']\}?/);
});

test("the Carbon rail's fox mark and Home tab both use the swapping link, never a bare relative link", () => {
  const rail = read("src/components/carbon/chrome.tsx");
  const uses = rail.match(/<SiteHomeLink/g) ?? [];
  assert.equal(uses.length, 2, "brand mark and Home tab");
  assert.doesNotMatch(rail, /href="\/"/);
});

test("no component renders a bare relative root link: every way home goes through SiteHomeLink", () => {
  // Same class as the nav bug: on account.fawxzzy.com a plain href="/" lands on Apps. The app
  // detail page's "Back home" link had the same bare "/" and was found by this sweep (2026-12-09).
  const offenders = [];
  for (const entry of readdirSync(resolve(root, "src"), { recursive: true })) {
    const path = String(entry).replaceAll("\\", "/");
    if (!path.endsWith(".tsx")) continue;
    const text = read(`src/${path}`);
    if (/\bhref=(?:"\/"|'\/'|\{\s*["'`]\/["'`]\s*\})/u.test(text)) offenders.push(`src/${path}`);
  }
  assert.deepEqual(offenders, [], "use <SiteHomeLink> for a link to the main site's home");
  assert.match(read("src/components/catalog/app-detail-experience.tsx"), /<SiteHomeLink className="app-detail-back">/);
});

test("the home swap runs only after hydration, so the static HTML still says /", () => {
  const link = read("src/components/site/site-home-link.tsx");
  assert.match(link, /useState\("\/"\)/);
  assert.match(link, /useEffect/);
  assert.match(link, /siteHomeHref\(window\.location\.origin\)/);
});

const EMAIL_ADDRESS = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;

test("the home and About pages and their data carry no email address (owner pick 2026-12-29)", () => {
  const portfolio = read("src/data/portfolio.ts");
  assert.doesNotMatch(portfolio, /export const portfolioEmail\b/);
  assert.deepEqual(portfolio.match(EMAIL_ADDRESS), null, "src/data/portfolio.ts names no email address");
  for (const path of [
    "src/app/page.tsx",
    "src/app/about/page.tsx",
    "src/components/carbon/home.tsx",
    "src/components/carbon/about.tsx",
  ]) {
    const source = read(path);
    assert.doesNotMatch(source, /mailto:/, `${path} has no mailto link`);
    assert.doesNotMatch(source, /\bemail\s*:/, `${path} passes no email (Person JSON-LD included)`);
  }
  // The old dossier home (Projects, Experience, Contact with the career address) is gone, not hidden.
  assert.throws(() => read("src/components/portfolio/portfolio-experience.tsx"), { code: "ENOENT" });
});

test("every legal / Help / support surface names only the support address", () => {
  const legal = read("src/config/legal.ts");
  assert.deepEqual([...new Set(legal.match(EMAIL_ADDRESS))], ["support@fawxzzy.com"]);
});

test("the site smoke script fails a page that shows an email instead of requiring one", () => {
  const smoke = read("scripts/assert-site-smoke.mjs");
  assert.doesNotMatch(smoke, /href="mailto:[^"]+"/, "the smoke script requires no mailto link");
  assert.match(smoke, /"mailto:"/, "the smoke script rejects mailto: on the home and About pages");
});

/**
 * 2026-12-09: https://fawxzzy.com/login said "Sign-in is unavailable right now" while
 * https://account.fawxzzy.com/login worked. Every account page is in the one static export, so the
 * hub serves it too, but `resolvePortalAuthAdapter` only runs live on the account origin and the
 * hub copy fell to `setup-pending`. Owner decision: the hub sends account pages to the account
 * host. Same class as the Home link above: one origin check (`classifyRuntimeOrigin`) decides.
 */
const { accountHostRedirectUrl } = loadPortalModule("src/config/account.ts");

test("on the hub every account page goes to the same address on the account host, query and hash kept", () => {
  const cases = [
    ["https://fawxzzy.com/login", "https://account.fawxzzy.com/login"],
    ["https://fawxzzy.com/login?returnTo=%2Faccount", "https://account.fawxzzy.com/login?returnTo=%2Faccount"],
    ["https://fawxzzy.com/login?app=fitness&intent=signup", "https://account.fawxzzy.com/login?app=fitness&intent=signup"],
    ["https://fawxzzy.com/account", "https://account.fawxzzy.com/account"],
    ["https://fawxzzy.com/reset-password?recovery=1&app=mazer", "https://account.fawxzzy.com/reset-password?recovery=1&app=mazer"],
    ["https://fawxzzy.com/signout?app=fitness", "https://account.fawxzzy.com/signout?app=fitness"],
    ["https://fawxzzy.com/auth/callback?code=abc#state=x", "https://account.fawxzzy.com/auth/callback?code=abc#state=x"],
    ["https://fawxzzy.com/auth/confirm?token_hash=t&type=signup", "https://account.fawxzzy.com/auth/confirm?token_hash=t&type=signup"],
    ["https://fawxzzy.com/oauth/authorize?authorization_id=abc", "https://account.fawxzzy.com/oauth/authorize?authorization_id=abc"],
  ];
  for (const [from, to] of cases) assert.equal(accountHostRedirectUrl(from), to, from);
});

test("the account host, local, preview and foreign origins never redirect (no loop on the account host)", () => {
  for (const href of [
    "https://account.fawxzzy.com/login",
    "https://account.fawxzzy.com/login?returnTo=%2Faccount",
    "http://127.0.0.1:3210/login",
    "http://localhost:3000/account",
    "https://fawxzzyweb-abc123.vercel.app/login",
    "https://account.fawxzzy.com.evil.test/login",
    "https://evil.test/login",
    "not a url",
    "",
  ]) {
    assert.equal(accountHostRedirectUrl(href), null, href);
  }
});

test("a hub path that starts with // cannot move the redirect off the account host", () => {
  // Since the allowlist (2026-12-09) such a path is not an account-only page at all, so nothing is
  // built; the URL-object assignment stays as the second line of defence.
  for (const href of ["https://fawxzzy.com//evil.test/login?x=1", "https://fawxzzy.com//login", "https://fawxzzy.com///login"]) {
    assert.equal(accountHostRedirectUrl(href), null, href);
  }
});

test("every portal page and the Mazer authorization page leave the hub before any Auth work starts", () => {
  const hook = read("src/components/account/use-account-host-redirect.ts");
  assert.match(hook, /accountHostRedirectUrl\(window\.location\.href\)/);
  assert.match(hook, /window\.location\.replace\(target\)/);
  const portal = read("src/components/account/account-portal.tsx");
  assert.match(
    portal,
    /export function AccountPortal[\s\S]*?const leavingForAccountHost = useAccountHostRedirect\(\);\s*if \(leavingForAccountHost\) return null;\s/,
  );
  const oauth = read("src/components/account/mazer-oauth-authorization.tsx");
  assert.match(oauth, /hydrated && !leavingForAccountHost \? resolvePortalAuthAdapter\(window\.location\) : null/);
  // Every route that renders the portal or the authorization page is covered by those two (the
  // route list itself is pinned against accountHostOnlyPaths below).
});

/**
 * 2026-12-09 review of #254: the helper used to redirect ANY hub path it was handed. It now
 * redirects only the account-only pages, and `accountHostOnlyPaths` is the one list of them: this
 * scans src/app for every page that renders the portal or the Mazer authorization page and fails
 * when the list and the pages disagree in either direction.
 */
const { accountHostOnlyPaths, isAccountHostOnlyPath, accountCanonicalUrl, accountUrls } =
  loadPortalModule("src/config/account.ts");

function appPages(dir = "src/app") {
  const out = [];
  for (const entry of readdirSync(resolve(root, dir), { withFileTypes: true })) {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) out.push(...appPages(path));
    else if (entry.name === "page.tsx") out.push(path);
  }
  return out;
}

function routeOf(pageFile) {
  const route = pageFile.slice("src/app".length, -"/page.tsx".length).replace(/\/\([^/]+\)/g, "");
  return route || "/";
}

test("accountHostOnlyPaths names exactly the routes that render an account-only page", () => {
  const found = new Map();
  for (const page of appPages()) {
    const source = read(page);
    const portal = source.match(/<AccountPortal mode="([a-z]+)"/);
    if (portal) found.set(portal[1], routeOf(page));
    if (/<MazerOAuthAuthorization \/>/.test(source)) found.set("oauthAuthorize", routeOf(page));
  }
  assert.ok(found.size >= 7, `expected at least 7 account-only pages, found ${found.size}`);
  assert.deepEqual(Object.fromEntries([...found].sort()), Object.fromEntries(Object.entries(accountHostOnlyPaths).sort()));
});

test("on the hub a page that is not account-only is never redirected", () => {
  for (const href of [
    "https://fawxzzy.com/",
    "https://fawxzzy.com/apps",
    "https://fawxzzy.com/apps?compatibility=discover",
    "https://fawxzzy.com/privacy",
    "https://fawxzzy.com/terms",
    "https://fawxzzy.com/legal/mazer/privacy",
    "https://fawxzzy.com/projects",
    "https://fawxzzy.com/operations",
    "https://fawxzzy.com/loginx",
    "https://fawxzzy.com/login-help",
    "https://fawxzzy.com/login/extra",
    "https://fawxzzy.com/LOGIN",
    "https://fawxzzy.com/auth",
    "https://fawxzzy.com/auth/other",
    "https://fawxzzy.com/account/extra",
    "https://fawxzzy.com/oauth",
    "https://fawxzzy.com//evil.test/login",
    "https://fawxzzy.com/not-found#access_token=fake",
  ]) {
    assert.equal(accountHostRedirectUrl(href), null, href);
  }
});

test("every account-only path redirects, with one trailing slash too, path query and hash exact", () => {
  for (const path of Object.values(accountHostOnlyPaths)) {
    for (const variant of [path, `${path}/`]) {
      const suffix = "?a=1&b=%2F#c=d&type=recovery";
      assert.equal(
        accountHostRedirectUrl(`https://fawxzzy.com${variant}${suffix}`),
        `https://account.fawxzzy.com${variant}${suffix}`,
        variant,
      );
    }
  }
  assert.equal(isAccountHostOnlyPath("/"), false);
  assert.equal(isAccountHostOnlyPath("//"), false);
  // The recovery link the emails carry is the reset page with a query.
  assert.equal(new URL(accountUrls.recovery).pathname, accountHostOnlyPaths.reset);
});

test("a recovery token in the hash survives the hub redirect byte for byte", () => {
  const hash = "#access_token=fake-not-a-real-token.aaa.bbb&expires_at=1&expires_in=3600&refresh_token=fake-refresh&token_type=bearer&type=recovery";
  assert.equal(
    accountHostRedirectUrl(`https://fawxzzy.com/reset-password?recovery=1&app=mazer${hash}`),
    `https://account.fawxzzy.com/reset-password?recovery=1&app=mazer${hash}`,
  );
});

test("cross-host URL builders refuse a path that could name another host", () => {
  assert.equal(accountCanonicalUrl("/login"), "https://account.fawxzzy.com/login");
  for (const bad of ["//evil.test/login", "evil.test/login", "https://evil.test/", "/\\evil.test", ""]) {
    assert.throws(() => accountCanonicalUrl(bad), /root-relative site path/, bad);
  }
  const { absolutePublicUrl } = loadPortalModule("src/lib/seo.ts");
  assert.equal(absolutePublicUrl("/apps"), "https://fawxzzy.com/apps");
  for (const bad of ["//evil.test/x", "x", "https://evil.test/"]) {
    assert.throws(() => absolutePublicUrl(bad), /root-relative site path/, bad);
  }
});

/**
 * With JavaScript off an account page used to show a sign-in form that cannot submit (and the hub
 * cannot redirect). Every account-only page renders the noscript card directly before its panel;
 * the card hides only the panel (an Auth surface or data-auth-js-panel; never every later sibling) and asks for a
 * reload with JavaScript on: a reload keeps the query and hash, a link would drop them. No meta
 * refresh: the same HTML is served on the account host, where it would reload forever.
 */
test("every account-only page shows the no-JavaScript card instead of a dead panel", () => {
  const card = read("src/components/account/account-host-noscript.tsx");
  assert.match(card, /<noscript data-auth-noscript="">/);
  assert.match(
    card,
    /"\[data-auth-noscript\]~\.auth-surface,\[data-auth-noscript\]~\[data-auth-js-panel\]\{display:none!important\}"/,
  );
  assert.doesNotMatch(card, /~ ?\*/, "the hide rule is scoped to the marked panel, never every later sibling");
  assert.doesNotMatch(stripCodeComments(card), /AuthDock|href=/, "no link: it would drop the query and hash");
  assert.doesNotMatch(stripCodeComments(card), /http-?equiv|refresh/i, "no meta refresh on account pages");
  const portal = read("src/components/account/account-portal.tsx");
  assert.match(
    portal,
    /if \(leavingForAccountHost\) return null;[\s\S]*?<AccountHostNoScript \/>\s*<PortalPanel /,
  );
  const oauth = read("src/components/account/mazer-oauth-authorization.tsx");
  assert.match(oauth, /<AccountHostNoScript app="mazer" \/>\s*<div \{\.\.\.accountHostJsPanelAttribute\} aria-busy="true" className="oauth-bare"/);
});

test("the /operations forwarder also moves with JavaScript off, to a different path", () => {
  const source = read("src/components/operations/operations-redirect.tsx");
  assert.match(source, /<noscript>\s*<meta content="0;url=\/projects" httpEquiv="refresh" \/>\s*<\/noscript>/);
});

function stripCodeComments(source) {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");
}
