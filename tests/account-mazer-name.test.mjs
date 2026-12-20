import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { loadPortalModule } from "./helpers/load-portal-ts.mjs";

/**
 * Mazer name on the account page (MAZER-ACCT-047): the pure rules and failure mapping in
 * src/lib/auth/mazer-name.ts, and the live adapter's use of the existing auth-bound rename function
 * (no new database object: the account site calls the same mazer.mazer_set_username the old in-game
 * editor called).
 */
const mazer = loadPortalModule("src/lib/auth/mazer-name.ts");
const { AUTH_MESSAGES } = loadPortalModule("src/lib/auth/copy-matrix.ts");

test("every id the Mazer name flow can return is a real matrix row", () => {
  const ids = new Set([
    mazer.mazerNameProblem("x", "Mazer-123456")?.id,
    mazer.mazerNameProblem("same", "same")?.id,
    ...[
      { code: "23505" },
      { code: "22023" },
      { message: "MAZER_USERNAME_INVALID" },
      { code: "22023", details: "reason=blocked" },
      { code: "22023", details: "reason=reserved" },
      { code: "28000" },
      { status: 401 },
      { code: "42501" },
      { code: "PGRST202" },
      new TypeError("fetch failed"),
      { status: 429 },
      {},
    ].map(mazer.mazerNameFailure),
    "mazer.namedone",
  ]);
  for (const id of ids) assert.ok(id && Object.hasOwn(AUTH_MESSAGES, id), `missing matrix row ${id}`);
});

test("local checks: 2 to 15 letters, numbers, dot, underscore or hyphen; same name", () => {
  assert.equal(mazer.mazerNameProblem("a", "old")?.id, "signup.userinvalid", "under 2 characters");
  assert.equal(mazer.mazerNameProblem("a".repeat(16), "old")?.id, "signup.userinvalid", "over 15 characters");
  assert.equal(mazer.mazerNameProblem("bad name", "old")?.id, "signup.userinvalid", "no spaces");
  assert.equal(mazer.mazerNameProblem("emoji\u{1F600}", "old")?.id, "signup.userinvalid");
  assert.equal(mazer.mazerNameProblem("ab", "old"), null, "2 characters is fine");
  assert.equal(mazer.mazerNameProblem("a.b_c-9".padEnd(15, "x"), "old"), null, "15 characters is fine");
  assert.equal(mazer.mazerNameProblem(" Mazer-123456 ", "Mazer-123456")?.id, "mazer.namesame");
  assert.equal(mazer.mazerNameProblem("mazer-123456", "Mazer-123456"), null, "a case-only change is a real change");
  assert.equal(mazer.mazerNameProblem("first", null), null, "no profile yet: any valid name");
});

test("database answers map to plain lines (taken, invalid, session, unavailable, offline, rate)", () => {
  assert.equal(mazer.mazerNameFailure({ code: "23505", status: 409 }), "signup.taken");
  assert.equal(mazer.mazerNameFailure({ code: "22023", message: "MAZER_USERNAME_INVALID" }), "signup.userinvalid");
  assert.equal(mazer.mazerNameFailure({ code: "28000" }), "signin.session", "account mismatch");
  assert.equal(mazer.mazerNameFailure({ code: "PGRST301", status: 401 }), "signin.session");
  assert.equal(mazer.mazerNameFailure({ code: "42501", status: 403 }), "change.unavailable");
  assert.equal(mazer.mazerNameFailure({ code: "PGRST106", status: 406 }), "change.unavailable", "schema not exposed");
  assert.equal(mazer.mazerNameFailure({ code: "PGRST202", status: 404 }), "change.unavailable");
  assert.equal(mazer.mazerNameFailure(new TypeError("fetch failed")), "signin.offline");
  assert.equal(mazer.mazerNameFailure({ status: 0 }), "signin.offline");
  assert.equal(mazer.mazerNameFailure({ status: 429 }), "change.rate");
  assert.equal(mazer.mazerNameFailure({ code: "XX000", status: 500 }), "change.savefail");
  assert.equal(mazer.mazerNameFailure(null), "change.savefail");
});

test("a refused name is told apart by the database reason: blocked and reserved get their own lines", () => {
  const refuse = (details, extra = {}) => ({ code: "22023", message: "MAZER_USERNAME_INVALID", details, ...extra });
  assert.equal(mazer.mazerNameFailure(refuse("reason=blocked")), "mazer.nameblocked");
  assert.equal(mazer.mazerNameFailure(refuse("reason=reserved")), "mazer.namereserved");
  // length, charset and letter keep the general rule line.
  for (const reason of ["length", "charset", "letter"]) {
    assert.equal(mazer.mazerNameFailure(refuse(`reason=${reason}`)), "signup.userinvalid", reason);
  }
  // No reason (the database before the name rules apply), an unknown one, or a malformed one: general line.
  assert.equal(mazer.mazerNameFailure({ code: "22023", message: "MAZER_USERNAME_INVALID" }), "signup.userinvalid");
  assert.equal(mazer.mazerNameFailure(refuse("reason=somethingnew")), "signup.userinvalid");
  assert.equal(mazer.mazerNameFailure(refuse("reason=blockedx")), "signup.userinvalid");
  assert.equal(mazer.mazerNameFailure(refuse("")), "signup.userinvalid");
  assert.equal(mazer.mazerNameFailure(refuse(null)), "signup.userinvalid");
  // Only the machine field is read, never matched text elsewhere in the details.
  assert.equal(mazer.mazerNameFailure(refuse("see reason=blocked")), "mazer.nameblocked", "token after a space");
  assert.equal(mazer.mazerNameFailure(refuse("noreason=blocked")), "signup.userinvalid", "must start a token");
  // A client that folds the detail into the message still works.
  assert.equal(
    mazer.mazerNameFailure({ code: "22023", message: "MAZER_USERNAME_INVALID reason=reserved" }),
    "mazer.namereserved",
  );
  // The reason is not trusted without a refusal: a taken name or a dead session never becomes blocked.
  assert.equal(mazer.mazerNameFailure({ code: "23505", details: "reason=blocked" }), "signup.taken");
  assert.equal(mazer.mazerNameFailure({ code: "28000", details: "reason=blocked" }), "signin.session");
  assert.equal(mazer.mazerNameRefusalReason({ details: "reason=blocked" }), "blocked");
  assert.equal(mazer.mazerNameRefusalReason(null), null);
});

test("the live adapter hands the database DETAIL on to the failure mapping", () => {
  const adapter = readFileSync("src/lib/auth/browser-adapter.ts", "utf8");
  // saveMazerName copies code, details, message and status of the rename error (and of the ensure error).
  const copies = adapter.match(/details: (?:result|ensured).error.details/g) ?? [];
  assert.equal(copies.length, 2, "both the rename and the ensure error keep their details");
});

test("a missing profile is recognised by code or marker", () => {
  assert.equal(mazer.isMazerProfileMissing({ code: "P0002" }), true);
  assert.equal(mazer.isMazerProfileMissing({ message: "MAZER_PROFILE_MISSING" }), true);
  assert.equal(mazer.isMazerProfileMissing({ code: "23505" }), false);
  assert.equal(mazer.isMazerProfileMissing(null), false);
});

test("the row shows for a Mazer profile or a visit from Mazer, never for a Fitness-only account", () => {
  assert.equal(mazer.showMazerNameRow("website", "Mazer-123456"), true);
  assert.equal(mazer.showMazerNameRow("fitness", "zac"), true);
  assert.equal(mazer.showMazerNameRow("mazer", null), true);
  assert.equal(mazer.showMazerNameRow("fitness", null), false);
  assert.equal(mazer.showMazerNameRow("website", null), false);
});

test("only Mazer collapses to one name, labelled Username; every other context keeps both rows", () => {
  assert.equal(mazer.mazerNameIsSoleUsername("mazer", true), true);
  assert.equal(mazer.mazerNameIsSoleUsername("mazer", false), false);
  assert.equal(mazer.mazerNameIsSoleUsername("website", true), false);
  assert.equal(mazer.mazerNameIsSoleUsername("fitness", true), false);
});

test("the live adapter uses the existing auth-bound Mazer functions, bound to the signed-in id", () => {
  assert.equal(mazer.MAZER_SCHEMA, "mazer");
  assert.equal(mazer.MAZER_SET_USERNAME_RPC, "mazer_set_username");
  assert.equal(mazer.MAZER_ENSURE_PROFILE_RPC, "mazer_ensure_profile");
  const source = readFileSync(new URL("../src/lib/auth/browser-adapter.ts", import.meta.url), "utf8");
  const live = source.slice(source.indexOf("async saveMazerName(name) {"), source.indexOf("async requestEmailChange("));
  assert.match(live, /mazer\.rpc\(MAZER_SET_USERNAME_RPC, \{ p_expected_user_id: userId, p_username: name \}\)/);
  assert.match(live, /mazer\.rpc\(MAZER_ENSURE_PROFILE_RPC, \{/);
  // One ensure, one retry: the rename call appears exactly twice (first try + retry), never in a loop.
  assert.equal((live.match(/await rename\(\)/g) ?? []).length, 2);
  assert.doesNotMatch(live, /\bwhile\b|\bfor\s*\(/);
  // No direct table write: the profile row is read only.
  assert.doesNotMatch(source, /from\(MAZER_PROFILE_TABLE\)[\s\S]{0,80}\.(update|insert|upsert|delete)\(/);
});

test("a rename sits behind the same password check as Change username, before any save", () => {
  const portal = readFileSync(new URL("../src/components/account/account-portal.tsx", import.meta.url), "utf8");
  const panel = portal.slice(portal.indexOf("function MazerNamePanel("), portal.indexOf("const DELETE_FIELD_IDS = {"));
  assert.ok(panel.length > 0, "MazerNamePanel exists");
  assert.match(panel, /useState<"password" \| "value">\("password"\)/, "starts on the password step");
  assert.match(panel, /await adapter\.reauthenticate\(password, captchaToken\)/);
  assert.match(panel, /<TurnstileField /);
  // The save only runs from the value step.
  assert.match(panel, /if \(step === "password"\) \{\s*await confirmPassword\([\s\S]*?\} else \{\s*await saveName\(\);/);
});

test("the Mazer name copy stays within the matrix rules", () => {
  assert.equal(AUTH_MESSAGES["mazer.namedone"][0], "success");
  assert.equal(AUTH_MESSAGES["mazer.namesame"][0], "error");
  const blocked = AUTH_MESSAGES["mazer.nameblocked"];
  const reserved = AUTH_MESSAGES["mazer.namereserved"];
  assert.equal(blocked[0], "error");
  assert.equal(reserved[0], "error");
  assert.notEqual(blocked[1], reserved[1], "the two refusals read differently");
  assert.notEqual(blocked[1], AUTH_MESSAGES["signup.userinvalid"][1]);
  assert.notEqual(reserved[1], AUTH_MESSAGES["signup.userinvalid"][1]);
  // One short plain sentence or two, no punctuation tricks, and neither reveals the rule or a word.
  for (const text of [blocked[1], reserved[1]]) {
    assert.ok(text.length <= 80, text);
    assert.doesNotMatch(text, /[–—!]|bad word|profan|swear|banned/i, text);
  }
});
