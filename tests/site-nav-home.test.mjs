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
 * that cannot run without a browser. It also pins the contact split: the portfolio home carries the
 * career address, every legal / Help / support surface keeps the support address.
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

test("the portfolio home carries the career address and nothing else carries it", () => {
  assert.match(read("src/data/portfolio.ts"), /export const portfolioEmail = "zjhredfield@icloud\.com";/);
  assert.doesNotMatch(read("src/data/portfolio.ts"), /fawxzzy@gmail\.com"/);
  const legal = read("src/config/legal.ts");
  assert.match(legal, /fawxzzy@gmail\.com/);
  assert.doesNotMatch(legal, /zjhredfield@icloud\.com/);
});

test("the home smoke script requires the career mailto; the page and its Person JSON-LD read the same constant", () => {
  assert.match(read("scripts/assert-site-smoke.mjs"), /mailto:zjhredfield@icloud\.com/);
  assert.match(read("src/app/page.tsx"), /email: portfolioContact\.email/);
  assert.match(read("src/components/portfolio/portfolio-experience.tsx"), /mailto:\$\{portfolioContact\.email\}/);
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
  const target = new URL(accountHostRedirectUrl("https://fawxzzy.com//evil.test/login?x=1"));
  assert.equal(target.origin, "https://account.fawxzzy.com");
  assert.equal(target.pathname, "//evil.test/login");
  assert.equal(target.search, "?x=1");
});

test("every portal page and the Mazer authorization page leave the hub before any Auth work starts", () => {
  const hook = read("src/components/account/use-account-host-redirect.ts");
  assert.match(hook, /accountHostRedirectUrl\(window\.location\.href\)/);
  assert.match(hook, /window\.location\.replace\(target\)/);
  const portal = read("src/components/account/account-portal.tsx");
  assert.match(
    portal,
    /export function AccountPortal[\s\S]*?const leavingForAccountHost = useAccountHostRedirect\(\);\s*if \(leavingForAccountHost\) return null;\s*switch \(mode\)/,
  );
  const oauth = read("src/components/account/mazer-oauth-authorization.tsx");
  assert.match(oauth, /hydrated && !leavingForAccountHost \? resolvePortalAuthAdapter\(window\.location\) : null/);
  // Every route that renders the portal or the authorization page is covered by those two.
  for (const page of [
    "src/app/login/page.tsx",
    "src/app/account/page.tsx",
    "src/app/reset-password/page.tsx",
    "src/app/signout/page.tsx",
    "src/app/auth/callback/page.tsx",
    "src/app/auth/confirm/page.tsx",
  ]) {
    assert.match(read(page), /<AccountPortal mode="/, page);
  }
  assert.match(read("src/app/oauth/authorize/page.tsx"), /<MazerOAuthAuthorization \/>/);
});
