import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { loadPortalModule } from "./helpers/load-portal-ts.mjs";

/**
 * Finance on the account portal "like the other apps" (spec finance-webportal-20261230, item 2).
 * One row per place where Fitness and Mazer appear in the portal and its mail: this test fails when
 * Finance drops out of any of them, and when a place that must stay Fitness/Mazer-only (sign-out
 * allowlist, Mazer name row) quietly changes. Synthetic values only; no network, no database.
 */
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFileSync(resolve(root, path), "utf8");

const account = loadPortalModule("src/config/account.ts");
const accountReturn = loadPortalModule("src/config/account-return.ts");
const copy = loadPortalModule("src/lib/auth/copy-matrix.ts");
const oauth = loadPortalModule("src/lib/auth/oauth-apps.mjs");
const registration = loadPortalModule("src/lib/account/service-registration.ts");
const theme = loadPortalModule("supabase/functions/_shared/auth-theme.mjs");
const { apps } = loadPortalModule("src/data/apps.ts");

const FINANCE_CLIENT_ID = "0b4c11cc-5445-40ec-a9ed-33d5a6c4e28e";
const APPS = ["fitness", "mazer", "finance"];

test("copy matrix: the signed-in lead names Fitness, Mazer and Finance, in the catalog order", () => {
  const lead = copy.AUTH_COPY.lead.account;
  assert.equal(lead, "Works in Fitness, Mazer, and Finance.");
  const at = ["Fitness", "Mazer", "Finance"].map((name) => lead.indexOf(name));
  assert.ok(at.every((index) => index >= 0), "every app is named");
  assert.deepEqual([...at].sort((a, b) => a - b), at, "same order as the apps page");
});

test("copy matrix: the consent card and open buttons take Finance's registered name", () => {
  assert.equal(copy.AUTH_COPY.title.continueTo("Fawxzzy Finance"), "Continue to Fawxzzy Finance?");
  assert.equal(copy.AUTH_COPY.button.continueTo("Fawxzzy Finance"), "Continue to Fawxzzy Finance");
  assert.equal(copy.AUTH_COPY.button.open("Fawxzzy Finance"), "Open Fawxzzy Finance");
  assert.equal(oauth.oauthApps.finance.clientName, "Fawxzzy Finance");
});

test("oauth registry: Finance has the registered public client and the exact redirect", () => {
  const finance = oauth.oauthApps.finance;
  assert.equal(finance.clientId(), FINANCE_CLIENT_ID);
  assert.equal(oauth.FINANCE_OAUTH_CLIENT_ID, FINANCE_CLIENT_ID);
  assert.equal(finance.origin, "https://finance.fawxzzy.com");
  assert.equal(finance.redirectUri, "https://finance.fawxzzy.com/");
  assert.deepEqual([...oauth.oauthAppIds].sort(), ["finance", "mazer"]);
  assert.equal(oauth.isOAuthAppId("finance"), true);
  assert.equal(oauth.oauthAppForOrigin?.("https://finance.fawxzzy.com")?.id, "finance");
});

test("experience contexts: Finance sits next to Fitness and Mazer with its own origin, skin and legal links", () => {
  const contexts = account.accountExperienceContexts;
  assert.deepEqual(Object.keys(contexts).sort(), ["finance", "fitness", "mazer", "website"]);
  for (const id of APPS) {
    const context = contexts[id];
    assert.equal(context.id, id);
    assert.ok(context.productName, `${id} has a product marker`);
    assert.match(context.accentRgb, /^\d+ \d+ \d+$/u, `${id} has an accent`);
    assert.equal(context.destinationOrigin, account.accountContract.productOrigins[id]);
    assert.equal(context.legalLinks.length, 2, `${id} has Privacy and Terms`);
  }
  assert.equal(contexts.finance.destinationOrigin, "https://finance.fawxzzy.com");
  assert.equal(contexts.finance.productName, theme.authThemes.finance.kicker);
  assert.equal(account.resolveAccountExperienceContext("finance").id, "finance");
  assert.equal(account.isOAuthAppContext("finance"), true);
  // Fitness is the only app that signs in by handoff; Mazer and Finance share the OAuth path.
  assert.equal(account.isOAuthAppContext("fitness"), false);
  assert.equal(account.isOAuthAppContext("mazer"), true);
});

test("return targets: each app's home is an allowed exact return; look-alikes are not", () => {
  const ok = (target) => accountReturn.sanitizeReturnTarget(target);
  for (const id of APPS) {
    const home = `${account.accountContract.productOrigins[id]}/`;
    assert.equal(ok(home), home, `${id} home is an allowed return`);
  }
  for (const bad of [
    "https://finance.fawxzzy.com.evil.example/",
    "https://evil.example/https://finance.fawxzzy.com/",
    "https://finance.fawxzzy.com/?access_token=x",
  ]) {
    assert.equal(ok(bad), account.accountContract.accountPath, `${bad} falls back to the account page`);
  }
});

test("return targets: a Finance sign-in only returns to Finance, and no app returns to another", () => {
  for (const id of APPS) {
    const context = account.accountExperienceContexts[id];
    const home = `${account.accountContract.productOrigins[id]}/`;
    assert.equal(accountReturn.sanitizeContextReturnTarget(home, context), home);
    for (const other of APPS.filter((name) => name !== id)) {
      const foreign = `${account.accountContract.productOrigins[other]}/`;
      assert.equal(accountReturn.sanitizeContextReturnTarget(foreign, context), home, `${id} never returns to ${other}`);
    }
  }
  const finance = account.accountExperienceContexts.finance;
  assert.equal(accountReturn.sanitizePostAuthReturnTarget("/oauth/authorize", finance), "/oauth/authorize");
});

test("return targets: the OAuth continuation keeps the app param for Mazer and Finance", () => {
  for (const id of ["mazer", "finance"]) {
    const url = new URL(account.accountConfirmUrl(id, undefined, "/oauth/authorize"));
    assert.equal(url.searchParams.get("app"), id);
    assert.equal(url.searchParams.get("returnTo"), "/oauth/authorize");
    const recovery = new URL(account.accountRecoveryUrl(id, "/oauth/authorize"));
    assert.equal(recovery.searchParams.get("app"), id);
    assert.equal(recovery.searchParams.get("returnTo"), "/oauth/authorize");
  }
});

test("sign-out allowlist: Finance stays deliberately OFF (Mazer-only until Finance ships a caller)", () => {
  const signout = loadPortalModule("src/config/account-signout.ts");
  assert.ok(!signout.SIGNOUT_ALLOWED_ORIGINS.includes("https://finance.fawxzzy.com"));
  assert.ok(signout.SIGNOUT_ALLOWED_ORIGINS.includes("https://mazer.fawxzzy.com"));
});

test("service registration: Finance is a human account service next to Fitness and Mazer", () => {
  const ids = registration.humanAccountServices.map((service) => service.id).sort();
  assert.deepEqual(ids, ["finance", "fitness", "mazer"]);
  const finance = registration.humanAccountServices.find((service) => service.id === "finance");
  assert.equal(finance.name, "Fawxzzy Finance");
  assert.equal(finance.canonicalDestination, "https://finance.fawxzzy.com");
  assert.equal(finance.currentDestination, oauth.oauthApps.finance.origin);
});

test("email theme: Finance has a name, accent, icon and PNG icon like the other apps", () => {
  for (const id of APPS) {
    const entry = theme.authThemes[id];
    assert.ok(entry.kicker && entry.accentRgb && entry.iconPath && entry.emailIconPath, `${id} theme is complete`);
  }
  assert.equal(theme.authThemes.finance.kicker, "Fawxzzy Finance");
  assert.match(theme.authThemes.finance.emailIconPath, /finance-192\.png$/u);
});

test("auth status screens: every experience context has an icon", () => {
  const source = read("src/components/account/auth-status.tsx");
  for (const id of ["website", ...APPS]) {
    assert.match(source, new RegExp(`\\b${id}: authThemes\\.${id}\\.iconPath`, "u"), `${id} icon is mapped`);
  }
});

test("catalog: the apps page copy and Finance card name Finance and its account", () => {
  assert.match(read("src/app/apps/page.tsx"), /Fitness, Mazer, and Fawxzzy Finance/u);
  // The install-steps panel was removed from /apps (owner 2026-12-30): the catalog is the three apps only.
  assert.doesNotMatch(read("src/components/catalog/catalog-experience.tsx"), /Open Fitness, Mazer, or Finance first/u);
  const finance = apps.find((app) => app.slug === "finance");
  assert.ok(finance, "Finance is in the catalog");
  assert.equal(finance.origin.current, oauth.oauthApps.finance.origin);
  assert.match(finance.description, /private to your own Fawxzzy account/u);
  assert.doesNotMatch(finance.description, /sync|cloud|bank|reminder/iu);
  assert.doesNotMatch(JSON.stringify(finance), /no sign-in yet/iu);
});

test("authorize page is not a Mazer-only page: its title and description name no single app", () => {
  const page = read("src/app/oauth/authorize/page.tsx");
  assert.doesNotMatch(page, /Mazer sign-in/u);
  assert.match(page, /"App sign-in"/u);
  assert.match(page, /Mazer or Fawxzzy Finance/u);
});

test("docs: the auth surface family names Finance in the lead and in the installed-app boundary", () => {
  const docs = read("docs/auth-surface-family.md");
  assert.match(docs, /"Works in Fitness, Mazer, and Finance\."/u);
  assert.match(docs, /installed Fitness, Mazer, or Finance app cannot/u);
  assert.match(docs, /client `0b4c11cc-5445-40ec-a9ed-33d5a6c4e28e`/u);
  assert.match(docs, /exact redirect `https:\/\/finance\.fawxzzy\.com\/`/u);
});

test("Finance-only account wording stays inside what is true: no Mazer-only rows, no extra data promises", () => {
  const lead = copy.AUTH_COPY.lead.account;
  assert.doesNotMatch(lead, /sync|cloud|bank|reminder/iu);
  // The "Mazer name" row is the leaderboard name, a Mazer-only store: Finance never gets one.
  // Pinned on the real gate functions (not a source regex): the row and the sole-username collapse
  // are Mazer-only unless the account already holds a Mazer name (a Mazer user opening Finance).
  const mazerName = loadPortalModule("src/lib/auth/mazer-name.ts");
  assert.equal(mazerName.showMazerNameRow("finance", null), false);
  assert.equal(mazerName.showMazerNameRow("fitness", null), false);
  assert.equal(mazerName.showMazerNameRow("mazer", null), true);
  assert.equal(mazerName.mazerNameIsSoleUsername("finance", true), false);
  assert.equal(mazerName.mazerNameIsSoleUsername("mazer", true), true);
});
