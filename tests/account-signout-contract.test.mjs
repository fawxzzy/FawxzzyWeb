import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { loadPortalModule } from "./helpers/load-portal-ts.mjs";

/**
 * MAZER-ACCT-041: contract for GET https://account.fawxzzy.com/signout?returnTo=<url> and for the
 * password-reset session revocation. It runs the real route logic (the return allowlist) and reads
 * the sources that cannot be run without a browser, so a change that opens the redirect, widens
 * the allowlist, or reorders/drops the "end the other sessions" call fails here.
 */
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFileSync(resolve(root, path), "utf8");
const signout = loadPortalModule("src/config/account-signout.ts");
const ACCOUNT = "https://account.fawxzzy.com";
const LOGIN = `${ACCOUNT}/login`;
const resolveTo = (raw, origin = ACCOUNT) => signout.resolveSignOutDestination(raw, origin);

test("the allowlist is exactly the Mazer product origin and the account host", () => {
  assert.deepEqual([...signout.SIGNOUT_ALLOWED_ORIGINS].sort(), [
    "https://account.fawxzzy.com",
    "https://mazer.fawxzzy.com",
  ]);
});

test("allowed targets are followed, keeping origin, path and query only", () => {
  assert.equal(resolveTo("https://mazer.fawxzzy.com"), "https://mazer.fawxzzy.com/");
  assert.equal(resolveTo("https://mazer.fawxzzy.com/"), "https://mazer.fawxzzy.com/");
  assert.equal(resolveTo("https://mazer.fawxzzy.com/play?x=1"), "https://mazer.fawxzzy.com/play?x=1");
  assert.equal(resolveTo("https://mazer.fawxzzy.com/#access_token=secret"), "https://mazer.fawxzzy.com/");
  assert.equal(resolveTo("https://account.fawxzzy.com/login?app=mazer"), `${ACCOUNT}/login?app=mazer`);
  assert.equal(resolveTo("/login?app=mazer"), `${ACCOUNT}/login?app=mazer`);
  assert.equal(resolveTo("/account"), `${ACCOUNT}/account`);
});

test("missing or empty returnTo goes to the account sign-in page", () => {
  for (const raw of [undefined, null, "", "   "]) assert.equal(resolveTo(raw), LOGIN);
});

test("Finance is deliberately NOT a sign-out target until it ships a sign-out caller", () => {
  assert.ok(!signout.SIGNOUT_ALLOWED_ORIGINS.includes("https://finance.fawxzzy.com"));
  assert.equal(resolveTo("https://finance.fawxzzy.com/"), LOGIN);
});

const HOSTILE = [
  "//evil.example",
  "//evil.example/path",
  "///evil.example",
  "////evil.example",
  "/\\evil.example",
  "\\\\evil.example",
  "\\/evil.example",
  "https://evil.example",
  "https://evil.example/https://mazer.fawxzzy.com",
  "https://mazer.fawxzzy.com.evil.example",
  "https://mazer.fawxzzy.com.evil.example/",
  "https://evilmazer.fawxzzy.com",
  "https://mazer.fawxzzy.com@evil.example",
  "https://mazer.fawxzzy.com:evil@evil.example",
  "https://user:pass@mazer.fawxzzy.com/",
  "https://evil.example#@mazer.fawxzzy.com",
  "https://evil.example?https://mazer.fawxzzy.com",
  "https://mazer.fawxzzy.com:444/",
  "https://mazer.fawxzzy.com:80/",
  "http://mazer.fawxzzy.com/",
  "http://account.fawxzzy.com/",
  "ftp://mazer.fawxzzy.com/",
  "javascript:alert(1)",
  "JaVaScRiPt:alert(1)",
  "  javascript:alert(1)",
  "java\nscript:alert(1)",
  "data:text/html,<script>alert(1)</script>",
  "vbscript:msgbox(1)",
  "blob:https://mazer.fawxzzy.com/abc",
  "file:///etc/passwd",
  "about:blank",
  "https%3A%2F%2Fevil.example",
  "%2F%2Fevil.example",
  "https:%2F%2Fevil.example",
  "https://evil.example%2F@mazer.fawxzzy.com",
  "https://mazer.fawxzzy.com%2F.evil.example",
  "https://mazer.fawxzzy.com%00.evil.example",
  "https://mazer%2Efawxzzy.com.evil.example",
  "https://mazer.fawxzzy.com\\@evil.example",
  "https://mazer.fawxzzy.com\t.evil.example",
  "https://xn--mazer-fawxzzy.com/",
  "https://fawxzzy-mazer.vercel.app/",
  "https://fitness.fawxzzy.com/",
  "https://finance.fawxzzy.com/",
  "https://finance.fawxzzy.com",
  "https://fawxzzy.com/",
  "https://www.fawxzzy.com/",
  "https://fawxzzy.com.evil.example/",
  `${ACCOUNT}/signout`,
  `${ACCOUNT}/signout?returnTo=${encodeURIComponent("https://mazer.fawxzzy.com")}`,
  "/signout",
  "https://mazer.fawxzzy.com/" + "a".repeat(3000),
  "\u0000https://mazer.fawxzzy.com",
  "https://mazer.fawxzzy.com/\u0000",
];

test("hostile and lookalike targets all fall back to the account sign-in page", () => {
  for (const raw of HOSTILE) {
    const destination = resolveTo(raw);
    assert.equal(destination, LOGIN, `open redirect for ${JSON.stringify(raw).slice(0, 80)} -> ${destination}`);
  }
});

test("the destination is always on an allowlisted origin, whatever the input", () => {
  const allowed = new Set(signout.SIGNOUT_ALLOWED_ORIGINS);
  const alphabet = ["https://", "http://", "//", "/", "\\", "@", ":", ".", "%2F", "%40", "mazer", "fawxzzy", "com", "evil", "account", "#", "?", "javascript:", " ", "\t", "signout", "="];
  let seed = 0x2f6e2b1;
  const next = () => (seed = (seed * 1664525 + 1013904223) >>> 0);
  for (let i = 0; i < 4000; i += 1) {
    let raw = "";
    for (let j = 0, n = 1 + (next() % 8); j < n; j += 1) raw += alphabet[next() % alphabet.length];
    const destination = new URL(resolveTo(raw));
    assert.ok(allowed.has(destination.origin), `escaped allowlist for ${JSON.stringify(raw)} -> ${destination.href}`);
    assert.equal(destination.hash, "");
    assert.equal(destination.username + destination.password, "");
  }
});

test("on a local test origin that origin counts as the account host, nothing else is added", () => {
  const local = "http://127.0.0.1:3210";
  assert.equal(resolveTo("/login?app=mazer", local), `${local}/login?app=mazer`);
  assert.equal(resolveTo("https://mazer.fawxzzy.com/", local), "https://mazer.fawxzzy.com/");
  assert.equal(resolveTo("https://evil.example/", local), `${local}/login`);
  assert.equal(resolveTo("http://127.0.0.1:3211/", local), `${local}/login`);
});

test("the sign-out page ends the session locally, clears the owner hint, and only then navigates", () => {
  const portal = read("src/components/account/account-portal.tsx");
  const start = portal.indexOf("function SignOutPanel");
  assert.ok(start > 0, "SignOutPanel missing");
  const panel = portal.slice(start, portal.indexOf("export function AccountPortal"));
  const order = [
    'adapter.signOut("this-session")',
    "writeOwnerHint(false)",
    "resolveSignOutDestination(",
    "window.location.replace(destination)",
  ].map((needle) => {
    const index = panel.indexOf(needle);
    assert.ok(index > 0, `${needle} missing from SignOutPanel`);
    return index;
  });
  assert.deepEqual(order, [...order].sort((a, b) => a - b), "sign-out steps are out of order");
  assert.ok(!panel.includes('signOut("everywhere")'), "/signout must not end the person's other devices");
  assert.ok(!/location\.(?:assign|replace)\([^)]*returnTo/i.test(panel), "returnTo must go through the allowlist");
  const page = read("src/app/signout/page.tsx");
  assert.match(page, /AccountPortal mode="signout"/);
  assert.match(page, /"\/signout"/);
});

test("password reset ends the other sessions first, then the recovery session itself", () => {
  const portal = read("src/components/account/account-portal.tsx");
  const update = portal.indexOf("await adapter.updatePassword(password)");
  const others = portal.indexOf('await adapter.signOut("other-sessions")');
  const local = portal.indexOf('await adapter.signOut("this-session")', update);
  assert.ok(update > 0 && others > update && local > others, "expected updatePassword, other-sessions, this-session in that order");
});

test("the scope mapping matches the installed supabase-js sign-out API", () => {
  // browser-adapter.ts imports the SDK, which the sandbox loader cannot run: read the mapping.
  const source = read("src/lib/auth/browser-adapter.ts");
  const mapping = /PORTAL_SIGN_OUT_SCOPES = \{([^}]+)\}/.exec(source)?.[1] ?? "";
  assert.deepEqual(
    [...mapping.matchAll(/"?([a-z-]+)"?:\s*"([a-z]+)"/g)].map((m) => [m[1], m[2]]),
    [["everywhere", "global"], ["this-session", "local"], ["other-sessions", "others"]],
  );
  const types = read("node_modules/@supabase/auth-js/dist/module/lib/types.d.ts");
  assert.match(types, /scope\?: 'global' \| 'local' \| 'others'/);
  const client = read("node_modules/@supabase/auth-js/dist/module/GoTrueClient.js");
  // 'others' keeps the local session (no removal, no sign-out event): the caller must follow up.
  assert.match(client, /if \(scope !== 'others'\)/);
});

test("a failed other-sessions sign-out after a saved password still lands on the saved line", () => {
  // Auth Surface v2: the copy matrix has no separate "saved, other devices still signed in" line
  // (reported gap). The password is saved, so the person must never read "not saved"; the recovery
  // session still ends and sign in shows signin.resetdone.
  const source = read("src/components/account/account-portal.tsx");
  const save = source.slice(source.indexOf("async function saveNewPassword"), source.indexOf("async function requestLink"));
  assert.match(save, /await adapter\.updatePassword\(password\);[\s\S]*try \{\s*await adapter\.signOut\("other-sessions"\);\s*\} catch \{/);
  assert.match(save, /await adapter\.signOut\("this-session"\);[\s\S]*\/login\?\$\{LOGIN_NOTICE_PARAM\}=resetdone/);
  const outcomes = loadPortalModule("src/lib/auth/auth-outcomes.ts");
  assert.equal(outcomes.loginNoticeFromQuery(["resetdone"]), "signin.resetdone");
});

test("sign out everywhere: global scope, owner hint, then the portal sign-in with the done line", () => {
  const portal = read("src/components/account/account-portal.tsx");
  const start = portal.indexOf("async function signOutEverywhere");
  assert.ok(start > 0, "signOutEverywhere missing");
  const body = portal.slice(start, portal.indexOf("function askSignOutEverywhere"));
  const order = [
    'await adapter.signOut("everywhere")',
    "writeOwnerHint(false)",
    "contextualPath(`/login?${LOGIN_NOTICE_PARAM}=everywhere`, context)",
    "window.location.replace(destination)",
    'setNotice(authNotice("change.unavailable"))',
  ].map((needle) => {
    const index = body.indexOf(needle);
    assert.ok(index > 0, `${needle} missing from signOutEverywhere`);
    return index;
  });
  assert.deepEqual(order, [...order].sort((a, b) => a - b), "sign out everywhere steps are out of order");
  // Step 1 only asks: the link never signs out by itself.
  const ask = portal.slice(portal.indexOf("function askSignOutEverywhere"), portal.indexOf("const unavailable"));
  assert.ok(!ask.includes("adapter.signOut"), "the first tap must not sign out");
  // In-page confirm only: no browser dialogs anywhere on the portal.
  assert.ok(!/(?<![.\w])(?:window\.)?(?:confirm|alert|prompt)\(/.test(portal), "no browser confirm/alert/prompt dialogs");
  assert.ok(!/window\.(?:confirm|alert|prompt)\b/.test(portal), "no browser confirm/alert/prompt dialogs");
  const outcomes = loadPortalModule("src/lib/auth/auth-outcomes.ts");
  assert.equal(outcomes.loginNoticeFromQuery(["everywhere"]), "signin.everywhere");
});

test("the dock Sign out ends this device only; only the Sign out everywhere link is global", () => {
  const portal = read("src/components/account/account-portal.tsx");
  const dock = portal.slice(portal.indexOf("async function signOut()"), portal.indexOf("async function signOutEverywhere"));
  assert.ok(dock.includes('await adapter.signOut("this-session")'), "the dock must sign out with the local scope");
  assert.ok(!/signOut\(\s*"everywhere"/.test(dock), "the dock must not sign out everywhere");
  assert.ok(!/adapter\.signOut\(\s*\)/.test(dock), "the dock must name its scope");
  const everywhere = portal.slice(portal.indexOf("async function signOutEverywhere"), portal.indexOf("function askSignOutEverywhere"));
  assert.ok(everywhere.includes('await adapter.signOut("everywhere")'));
  const adapterSource = read("src/lib/auth/browser-adapter.ts");
  assert.match(adapterSource, /everywhere: "global",\s*"this-session": "local"/);
  assert.equal((adapterSource.match(/async signOut\(scope = "this-session"\)/g) ?? []).length, 2, "a bare signOut() must stay local");
  // Nothing the dock shows or lands on claims other devices were signed out.
  const matrix = loadPortalModule("src/lib/auth/copy-matrix.ts");
  assert.ok(!/every|other|all devices/i.test(matrix.AUTH_COPY.button.signOut + matrix.AUTH_COPY.working.signingOut));
  assert.ok(!/device|every/i.test(matrix.authNotice("account.signoutfail").text));
});

test("sign out everywhere copy lives in the matrix, sentence case and plain", () => {
  const matrix = loadPortalModule("src/lib/auth/copy-matrix.ts");
  assert.equal(matrix.AUTH_COPY.link.signOutEverywhere, "Sign out everywhere");
  assert.deepEqual(matrix.authNotice("account.everywhereconfirm"), {
    id: "account.everywhereconfirm",
    tone: "info",
    text: "Sign out on every device and app?",
    action: "Sign out everywhere",
  });
  assert.deepEqual(matrix.authNotice("signin.everywhere"), {
    id: "signin.everywhere",
    tone: "success",
    text: "You are signed out on every device.",
  });
  // The failure is the shared unavailable line, word for word.
  assert.equal(matrix.authNotice("change.unavailable").text, "Changes are unavailable right now. Try again in a minute.");
  for (const text of ["Sign out on every device and app?", "You are signed out on every device."]) {
    assert.doesNotMatch(text, /session|token|scope|global|revoke/i, "no jargon");
  }
});

test("the sign-out capability ping answers 204 for Mazer only, with no cookies or credentials", () => {
  const ping = loadPortalModule("api/account/signout-ping.ts");
  for (const method of ["GET", "HEAD", "OPTIONS"]) {
    const response = ping[method](new Request("https://account.fawxzzy.com/signout/ping", { method }));
    assert.equal(response.status, 204, method);
    assert.equal(response.headers.get("access-control-allow-origin"), "https://mazer.fawxzzy.com");
    assert.match(response.headers.get("access-control-allow-methods"), /GET/);
    assert.equal(response.headers.get("vary"), "Origin");
    assert.match(response.headers.get("cache-control"), /no-store/);
    assert.equal(response.headers.get("set-cookie"), null);
    assert.equal(response.headers.get("access-control-allow-credentials"), null);
  }
  assert.equal(ping.POST().status, 405);
  const config = JSON.parse(read("vercel.json"));
  assert.deepEqual(config.rewrites, [{ source: "/signout/ping", destination: "/api/account/signout-ping" }]);
});

test("the Mazer authorization loader follows Mazer's timeline: bare under 150 ms, shown holds 350 ms", () => {
  const timing = loadPortalModule("src/lib/auth/mazer-loader-timing.ts");
  assert.equal(timing.LOADER_SHOW_DELAY_MS, 150);
  assert.equal(timing.LOADER_MIN_HOLD_MS, 350);
  assert.equal(timing.LOADER_FADE_IN_MS, 200);
  // Finished before the icon would show: leave at once (bare dark page only).
  for (const elapsed of [0, 40, 149.9]) assert.equal(timing.loaderHoldRemainingMs(elapsed), 0);
  // Shown at 150 ms, held until 500 ms after the first paint.
  assert.equal(timing.loaderHoldRemainingMs(150), 350);
  assert.equal(timing.loaderHoldRemainingMs(300), 200);
  assert.equal(timing.loaderHoldRemainingMs(500), 0);
  assert.equal(timing.loaderHoldRemainingMs(5000), 0);
  assert.equal(timing.loaderHoldRemainingMs(Number.NaN), 0);
  const css = read("src/styles/page-families/account-forms.css");
  assert.match(css, /animation: oauth-loader-in 200ms ease 150ms both;/);
  assert.match(css, /animation: oauth-loader-breathe 1\.2s ease-in-out infinite;/);
  const icon = read("src/components/account/mazer-loader-icon.ts");
  assert.match(icon, /"data:image\/webp;base64,[A-Za-z0-9+/=]+"/);
  // Mazer fox icon (Mazer src/brand/bootLoaderIconData.ts WEBP_SHA256); the 2026-12-30 swap replaced the M.
  const loaderWebp = Buffer.from(icon.match(/base64,([A-Za-z0-9+/=]+)"/)[1], "base64");
  assert.equal(createHash("sha256").update(loaderWebp).digest("hex"), "99910ed97e64618d9f29e13e94934eae6b4b578b68e293448d38620ffdcd1d1d");
});

test("the Mazer authorization loading state has no visible text", () => {
  const source = read("src/components/account/mazer-oauth-authorization.tsx");
  assert.ok(!source.includes("One moment."), "the pending card is replaced by Mazer's loader");
  assert.ok(!source.includes('title="One moment."'));
  // Sign-in redirect, already-approved redirect, auto-approve redirect, and the return to Mazer's
  // sign-in with a notice (returnToMazerSignIn).
  assert.equal((source.match(/await holdLoader\(\);/g) ?? []).length, 4, "every loader exit holds the minimum");
  assert.match(source, /className="oauth-bare"/);
  assert.match(read("src/styles/page-families/account-forms.css"), /\.oauth-bare \{[^}]*background: #02080f;/);
});

test("unavailable notices share one ending, and no retry label or 'can not' is left", () => {
  const matrix = loadPortalModule("src/lib/auth/copy-matrix.ts");
  assert.equal(matrix.authNotice("signout.unavailable").text, "Sign-out is unavailable right now. Try again in a minute.");
  for (const id of Object.keys(matrix.AUTH_MESSAGES)) {
    const notice = matrix.authNotice(id, "zac@icloud.com");
    if (/unavailable right now/.test(notice.text)) assert.match(notice.text, /Try again in a minute\.$/, id);
    assert.doesNotMatch(notice.text, /can not|Try again later/, id);
    assert.notEqual(notice.action, "Retry", id);
  }
});

// MAZER-UI-100: Sign out and Reset progress for Mazer live only on the account page; both hand back
// into Mazer with one closed-set key and never a token, code or user id.
test("Mazer account actions hand back with one closed-set key on the Mazer origin", () => {
  const actions = loadPortalModule("src/config/mazer-account-actions.ts");
  assert.equal(actions.MAZER_ACCOUNT_ACTION_PARAM, "accountAction");
  assert.deepEqual([...actions.MAZER_ACCOUNT_ACTIONS], ["signed-out", "reset-progress"]);
  assert.equal(actions.mazerAccountActionUrl("signed-out"), "https://mazer.fawxzzy.com/?accountAction=signed-out");
  assert.equal(actions.mazerAccountActionUrl("reset-progress"), "https://mazer.fawxzzy.com/?accountAction=reset-progress");
  // The hand-back target is on the sign-out allowlist, so it can never point off the Mazer origin.
  assert.equal(resolveTo(actions.mazerAccountActionUrl("signed-out")), "https://mazer.fawxzzy.com/?accountAction=signed-out");
  const portal = read("src/components/account/account-portal.tsx");
  assert.match(portal, /if \(context\.id === "mazer"\) destination\.searchParams\.set\(MAZER_ACCOUNT_ACTION_PARAM, "signed-out"\);/);
  assert.match(portal, /mazerAccountActionUrl\("reset-progress", context\.destinationOrigin\)/);
  assert.match(portal, /session && adapter && context\.id === "mazer" \? \(/, "the Reset progress row is Mazer-only");
});