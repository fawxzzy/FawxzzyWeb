import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { loadPortalModule } from "./helpers/load-portal-ts.mjs";

/**
 * Sign-up name precheck: a not-allowed name stops the sign-up before any account is created
 * (src/lib/auth/signup-name-precheck.ts, wired in account-portal.tsx submitSignup). The browser flow
 * (inline message, focus, kept fields, no provider call) is tests/e2e/account-portal.spec.ts.
 */
const precheck = loadPortalModule("src/lib/auth/signup-name-precheck.ts");
const outcomes = loadPortalModule("src/lib/auth/auth-outcomes.ts");
const { AUTH_MESSAGES, AUTH_COPY, authNotice } = loadPortalModule("src/lib/auth/copy-matrix.ts");

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("the database answer is read as allowed, refused with a reason, or not an answer", () => {
  assert.equal(precheck.parseUsernamePrecheckAnswer({ ok: true, reason: null, listVersion: 3 }), null);
  assert.equal(precheck.parseUsernamePrecheckAnswer({ ok: true }), null);
  for (const reason of ["length", "charset", "letter", "blocked", "reserved"]) {
    assert.equal(precheck.parseUsernamePrecheckAnswer({ ok: false, reason, listVersion: 3 }), reason);
  }
  // A refusal with a reason this build does not know is still a refusal.
  assert.equal(precheck.parseUsernamePrecheckAnswer({ ok: false, reason: "newer" }), "unknown");
  assert.equal(precheck.parseUsernamePrecheckAnswer({ ok: false }), "unknown");
  // Not an answer: carry on (the database backstop decides).
  for (const value of [undefined, null, "ok", 1, [], {}, { ok: "yes" }, { ok: true, reason: "blocked" }]) {
    assert.equal(precheck.parseUsernamePrecheckAnswer(value), undefined, JSON.stringify(value));
  }
});

test("every refusal reason maps to a real matrix line, shown inline, never naming the word", () => {
  const expected = {
    blocked: "signup.nameblocked",
    reserved: "signup.namereserved",
    letter: "signup.nameletter",
    length: "signup.namerule",
    charset: "signup.namerule",
    unknown: "signup.namerule",
  };
  const texts = new Set();
  for (const [reason, id] of Object.entries(expected)) {
    assert.equal(precheck.usernamePrecheckFailure(reason), id, reason);
    assert.ok(Object.hasOwn(AUTH_MESSAGES, id), id);
    assert.equal(AUTH_MESSAGES[id][0], "error");
    assert.ok(precheck.isInlineNameNotice(id), `${id} renders under the username field`);
    assert.deepEqual(outcomes.fieldsFor(id), ["username"], `${id} outlines the username field`);
    const { text } = authNotice(id);
    texts.add(text);
    // Plain reason, no hint of the matched word or rule, no generated-name offer.
    assert.doesNotMatch(text, /bad word|profan|swear|banned|list|suggest|try\s+["“]|Mazer-\d/i, text);
  }
  assert.equal(texts.size, 4, "blocked, reserved, letter and rule each read differently");
  assert.equal(authNotice("signup.nameblocked").text, "That name is not allowed.");
  assert.equal(authNotice("signup.namereserved").text, "That name is reserved.");
  // length/charset keep the existing rule sentence.
  assert.equal(authNotice("signup.namerule").text, authNotice("signup.userinvalid").text);
  assert.equal(AUTH_COPY.hint.nameShownToPlayers, "Names are shown to other players, so some words are blocked.");
  assert.equal(AUTH_COPY.hint.pickAnotherName, "Pick a different name, then press Create account again.");
  // The inline set is exactly these four: the local format check and "taken" keep the page notice.
  assert.equal(precheck.isInlineNameNotice("signup.userinvalid"), false);
  assert.equal(precheck.isInlineNameNotice("signup.taken"), false);
  assert.equal(precheck.isInlineNameNotice(undefined), false);
});

test("the precheck call carries the name only as p_username to the mazer schema's precheck function", () => {
  assert.equal(precheck.MAZER_USERNAME_PRECHECK_RPC, "mazer_username_precheck_v1");
  assert.equal(precheck.SIGNUP_NAME_PRECHECK_TIMEOUT_MS, 4000);
  const source = read("src/lib/auth/browser-adapter.ts");
  const live = source.slice(source.indexOf("async precheckUsername(username) {"), source.indexOf("async signUp(email, password"));
  assert.match(live, /\.schema\(MAZER_SCHEMA\)\s*\.rpc\(MAZER_USERNAME_PRECHECK_RPC, \{ p_username: username \}\)/);
  assert.match(live, /\.abortSignal\(signal\)/);
});

test("runUsernamePrecheck: allowed and refused answers", async () => {
  const skips = [];
  const onSkip = (reason) => skips.push(reason);
  assert.deepEqual(
    await precheck.runUsernamePrecheck(async () => ({ data: { ok: true, reason: null, listVersion: 1 }, error: null }), { onSkip }),
    { ok: true, checked: true },
  );
  assert.deepEqual(
    await precheck.runUsernamePrecheck(async () => ({ data: { ok: false, reason: "blocked", listVersion: 1 }, error: null }), { onSkip }),
    { ok: false, reason: "blocked" },
  );
  assert.deepEqual(skips, []);
});

test("runUsernamePrecheck: a missing function, an outage, a throw or a bad payload never blocks", async () => {
  const cases = [
    ["missing", async () => ({ data: null, error: { code: "PGRST202", message: "Could not find the function" } })],
    ["missing", async () => ({ data: null, error: { code: "42883", message: "function does not exist" } })],
    ["unreachable", async () => ({ data: null, error: { code: "500", message: "boom" } })],
    ["unreachable", async () => { throw new TypeError("fetch failed"); }],
    ["unreachable", () => { throw new Error("sync throw"); }],
    ["malformed", async () => ({ data: "ok", error: null })],
    ["malformed", async () => ({ data: { ok: true, reason: "blocked" }, error: null })],
  ];
  for (const [expectedReason, call] of cases) {
    const skips = [];
    const result = await precheck.runUsernamePrecheck(call, { onSkip: (reason) => skips.push(reason) });
    assert.deepEqual(result, { ok: true, checked: false });
    assert.deepEqual(skips, [expectedReason]);
  }
});

test("runUsernamePrecheck: a call that never answers is cut at the cap and aborted", async () => {
  const skips = [];
  let signal;
  const started = Date.now();
  const result = await precheck.runUsernamePrecheck(
    (given) => {
      signal = given;
      return new Promise(() => undefined);
    },
    { onSkip: (reason) => skips.push(reason), timeoutMs: 40 },
  );
  assert.deepEqual(result, { ok: true, checked: false });
  assert.deepEqual(skips, ["timeout"]);
  assert.equal(signal.aborted, true);
  assert.ok(Date.now() - started < 2000);
});

test("a diagnostic that throws cannot change the outcome and the name never reaches it", async () => {
  const result = await precheck.runUsernamePrecheck(
    async () => ({ data: null, error: { code: "PGRST202", message: "secret-name-here" } }),
    { onSkip: () => { throw new Error("logger broke"); } },
  );
  assert.deepEqual(result, { ok: true, checked: false });
  // The logged text is a fixed sentence plus the reason: no argument carries the name.
  const source = read("src/lib/auth/browser-adapter.ts");
  assert.match(source, /function logPrecheckSkip\(reason: UsernamePrecheckSkip\) \{\s*console\.warn\(`\[sign-up\] name precheck skipped \(\$\{reason\}\); the database check decides\.`\);/);
});

test("the sign-up asks first: the name is checked before a captcha token or the provider is used", () => {
  const portal = read("src/components/account/account-portal.tsx");
  const submit = portal.slice(portal.indexOf("async function submitSignup("), portal.indexOf("async function submit(event"));
  const precheckAt = submit.indexOf("adapter.precheckUsername(values.username)");
  assert.ok(precheckAt > 0, "submitSignup runs the precheck");
  assert.ok(precheckAt < submit.indexOf("getToken()"), "before the captcha token is spent");
  assert.ok(precheckAt < submit.indexOf("settleSignupAttempt("), "before the provider is asked to create anything");
  // A refusal returns at once: it shows the line, queues focus on the username field and stops.
  assert.match(
    submit,
    /if \(!precheck\.ok\) \{\s*form\.show\(usernamePrecheckFailure\(precheck\.reason\)\);\s*pendingFocus\.current = LOGIN_FIELD_IDS\.username;\s*return;\s*\}/,
  );
  // No generated-name fallback anywhere in the sign-up path.
  assert.doesNotMatch(submit, /Mazer-\$\{|generate|suggest/i);
  // The password is read from the form by the caller and never copied into state or storage here.
  assert.doesNotMatch(submit, /setItem|sessionStorage|localStorage|setPassword/);
});

test("a database backstop refusal with a username present stays the generic failure line", () => {
  // What the provider reports when the backstop trigger aborts user creation: no claim about the cause.
  const error = Object.assign(new Error("Database error saving new user"), { code: "unexpected_failure", status: 500 });
  assert.equal(outcomes.signUpFailure(error), "page.crash");
  assert.deepEqual(outcomes.fieldsFor("page.crash"), []);
});
