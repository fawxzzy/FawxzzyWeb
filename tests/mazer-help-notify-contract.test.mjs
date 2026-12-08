import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  buildFrom,
  CLAIM_TIMEOUT_MS,
  DEFAULT_TO,
  errorCode,
  FINISH_TIMEOUT_MS,
  handleHelpNotifyRequest,
  MAX_BODY_BYTES,
  MAX_SKEW_SECONDS,
  SEND_BUDGET_MS,
  SIG_HEADER,
  signRequest,
  signatureValid,
  TS_HEADER,
} from "../supabase/functions/mazer-help-notify/handler.mjs";
import {
  cleanMessage,
  isReplyAddress,
  MAX_MESSAGE_CHARS,
  normaliseRow,
  renderHelpEmail,
  RowError,
} from "../supabase/functions/mazer-help-notify/render.mjs";
import { RESEND_ENDPOINT, SEND_TIMEOUT_MS, SendError } from "../supabase/functions/auth-send-email/resend.mjs";

// Obvious dummy values only. None of these is a real credential.
const DUMMY_SECRET = "dummy-notify-secret-for-tests-only-0123456789";
const DUMMY_SERVICE_KEY = "dummy-service-role-key-not-real";
const DUMMY_API_KEY = "re_DUMMY_TEST_KEY_not_real";
const SUPABASE_URL = "https://dummyref.supabase.co";
const ID = "3f2b6c1e-9a4d-4e7b-8c55-0123456789ab";
const PLAYER_EMAIL = "player.one@example.test";

const ENV = {
  MAZER_HELP_NOTIFY_SECRET: DUMMY_SECRET,
  SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY: DUMMY_SERVICE_KEY,
  RESEND_API_KEY: DUMMY_API_KEY,
  AUTH_EMAIL_FROM: "Fawxzzy <no-reply@fawxzzy.com>",
};

function row(overrides = {}) {
  return {
    ref_code: "MZ-ABC234",
    category: "bug",
    message: "The key vanished on level 12.\nSecond line.",
    contact_email: PLAYER_EMAIL,
    signed_in: true,
    user_id: "11111111-2222-4333-8444-555555555555",
    player_level: 12,
    game_mode: "endless",
    build_id: "abc123ef",
    platform: "ios",
    standalone: true,
    viewport: "390x844",
    created_at: "2026-12-07T15:30:00Z",
    ...overrides,
  };
}

/** A fake network: records every call and answers claim / send / finish from the options. */
function network({ claim = { status: "claimed", row: row() }, send = { ok: true, status: 200 }, finish = { ok: true, status: 200 }, claimHttp } = {}) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    const call = { url: String(url), init, body: init?.body ? JSON.parse(init.body) : null };
    calls.push(call);
    if (call.url === RESEND_ENDPOINT) {
      if (send instanceof Error) throw send;
      return new Response(`{"secret_provider_body":"${PLAYER_EMAIL}"}`, { status: send.status });
    }
    if (call.url.endsWith("/mazer_claim_help_notification_v1")) {
      if (claim instanceof Error) throw claim;
      return new Response(JSON.stringify(claim), { status: claimHttp ?? 200 });
    }
    if (call.url.endsWith("/mazer_finish_help_notification_v1")) {
      if (finish instanceof Error) throw finish;
      return new Response(null, { status: finish.status });
    }
    throw new Error(`unexpected url ${call.url}`);
  };
  return { calls, fetchImpl };
}

// A fixed clock keeps the 300 s window edges exact. NOW_S is the unix second the function believes it is.
const NOW_S = 1_800_000_000;
const NOW_MS = NOW_S * 1000;
const now = () => NOW_MS;

/**
 * Signed by default (what the SQL side sends). Overrides: `key` signs with another key, `signId` signs another id,
 * `ts` sets the timestamp, `sig` replaces the signature, and a null ts or sig omits that header.
 */
async function request({ method = "POST", key = DUMMY_SECRET, body = { id: ID }, headers = {}, ts = NOW_S, sig, signId } = {}) {
  const bodyId = typeof body === "object" && body !== null && typeof body.id === "string" ? body.id : ID;
  const signature = sig === undefined ? await signRequest(key, signId ?? bodyId, ts) : sig;
  const auth = {};
  if (ts !== null) auth[TS_HEADER] = String(ts);
  if (signature !== null) auth[SIG_HEADER] = signature;
  return new Request(`${SUPABASE_URL}/functions/v1/mazer-help-notify`, {
    method,
    headers: { "Content-Type": "application/json", ...auth, ...headers },
    body: method === "GET" || method === "HEAD" ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
}

async function run(requestInit, net = network(), env = ENV) {
  const errors = [];
  const original = console.error;
  console.error = (...args) => errors.push(args.join(" "));
  try {
    const response = await handleHelpNotifyRequest(await request(requestInit), { env, fetchImpl: net.fetchImpl, now });
    const text = await response.text();
    return { response, text, net, errors };
  } finally {
    console.error = original;
  }
}

const sends = (net) => net.calls.filter((call) => call.url === RESEND_ENDPOINT);
const rpcs = (net, name) => net.calls.filter((call) => call.url.endsWith(`/${name}`));

function assertNoLeak(result, label = "") {
  const everything = [result.text, ...result.errors].join("\n");
  for (const forbidden of [DUMMY_SECRET, DUMMY_SERVICE_KEY, DUMMY_API_KEY, PLAYER_EMAIL, "secret_provider_body", "vanished"]) {
    assert.ok(!everything.includes(forbidden), `${label} leaked ${forbidden}`);
  }
}

test("only POST is accepted", async () => {
  const result = await run({ method: "GET" });
  assert.equal(result.response.status, 405);
  assert.equal(result.net.calls.length, 0);
});

async function assertRejected(init, label) {
  const result = await run(init);
  assert.equal(result.response.status, 401, label);
  assert.deepEqual(JSON.parse(result.text), { error: "unauthorized" }, label);
  assert.equal(result.net.calls.length, 0, label);
  assertNoLeak(result, label);
  return result;
}

test("a valid signature is accepted", async () => {
  const result = await run({});
  assert.equal(result.response.status, 200);
  assert.deepEqual(JSON.parse(result.text), { status: "sent" });
});

test("the signature scheme is HMAC-SHA256 over <id>.<ts>, lowercase hex, keyed by the secret as UTF-8 (computed independently)", async () => {
  const { createHmac } = await import("node:crypto");
  const expected = createHmac("sha256", Buffer.from(DUMMY_SECRET, "utf8")).update(`${ID}.${NOW_S}`, "utf8").digest("hex");
  assert.equal(await signRequest(DUMMY_SECRET, ID, NOW_S), expected);
  assert.match(expected, /^[0-9a-f]{64}$/);
  const result = await run({ sig: expected });
  assert.equal(result.response.status, 200);
});

test("a wrong signature, wrong key or altered signature is a uniform 401 that touches nothing", async () => {
  const good = await signRequest(DUMMY_SECRET, ID, NOW_S);
  const flipped = (good[0] === "0" ? "1" : "0") + good.slice(1);
  for (const [label, init] of [
    ["wrong key", { key: "another-dummy-key-0123456789" }],
    ["flipped first char", { sig: flipped }],
    ["truncated", { sig: good.slice(0, -1) }],
    ["too long", { sig: good + "0" }],
    ["uppercase hex", { sig: good.toUpperCase() }],
    ["not hex", { sig: "z".repeat(64) }],
    ["empty", { sig: "" }],
    ["signature of the secret itself", { sig: DUMMY_SECRET }],
  ]) {
    await assertRejected(init, label);
  }
});

test("the signed id must be the body id", async () => {
  const other = "11111111-2222-4333-8444-555555555555";
  await assertRejected({ signId: other }, "signed another id");
  await assertRejected({ body: { id: other } , sig: await signRequest(DUMMY_SECRET, ID, NOW_S) }, "body id swapped after signing");
  // Signed over the exact string sent: an upper-case id signed as upper-case is accepted, signed as lower-case is not.
  const upper = ID.toUpperCase();
  const accepted = await run({ body: { id: upper } });
  assert.equal(accepted.response.status, 200);
  await assertRejected({ body: { id: upper }, signId: ID }, "case differs from signed id");
});

test("missing ts or sig is a uniform 401", async () => {
  await assertRejected({ ts: null }, "no ts");
  await assertRejected({ sig: null }, "no sig");
  await assertRejected({ ts: null, sig: null }, "neither");
});

test("a ts that is not a plain integer is a 401 even when the signature matches that text", async () => {
  for (const ts of ["", "abc", "1.5", "-1", "+1800000000", "1800000000.0", " 1800000000", "1e9", "0x10", "999999999999999999"]) {
    const sig = await signRequest(DUMMY_SECRET, ID, ts);
    await assertRejected({ ts, sig }, `ts=${JSON.stringify(ts)}`);
  }
});

test("the 300 s window is inclusive at the edge and closed one second beyond, past and future", async () => {
  assert.equal(MAX_SKEW_SECONDS, 300);
  for (const offset of [0, -299, -300, 299, 300]) {
    const result = await run({ ts: NOW_S + offset });
    assert.equal(result.response.status, 200, String(offset));
  }
  for (const offset of [-301, 301, -3600, 86_400]) {
    await assertRejected({ ts: NOW_S + offset }, String(offset));
  }
});

test("a replayed signature is only good for its own id and its own window", async () => {
  const sig = await signRequest(DUMMY_SECRET, ID, NOW_S - 10);
  const replay = await handleHelpNotifyRequest(await request({ ts: NOW_S - 10, sig }), {
    env: ENV,
    fetchImpl: network().fetchImpl,
    now: () => NOW_MS + 400_000,
  });
  assert.equal(replay.status, 401);
});

test("the old x-mazer-notify-secret header alone is rejected and its value never echoed", async () => {
  const result = await assertRejected({ ts: null, sig: null, headers: { "x-mazer-notify-secret": DUMMY_SECRET } }, "old header only");
  assert.ok(!result.text.includes("x-mazer-notify-secret"));
  // Even next to bad signing headers the old header grants nothing.
  await assertRejected({ sig: "0".repeat(64), headers: { "x-mazer-notify-secret": DUMMY_SECRET } }, "old header plus bad signature");
});

test("signatureValid refuses empty secret, missing id and malformed inputs", async () => {
  const sig = await signRequest(DUMMY_SECRET, ID, NOW_S);
  const base = { secret: DUMMY_SECRET, id: ID, ts: String(NOW_S), sig, nowMs: NOW_MS };
  assert.equal(await signatureValid(base), true);
  for (const patch of [{ secret: "" }, { secret: undefined }, { id: null }, { id: "" }, { ts: null }, { sig: null }, { sig: undefined }]) {
    assert.equal(await signatureValid({ ...base, ...patch }), false, JSON.stringify(patch));
  }
});

test("a rejected request logs a fixed phrase without the secret, signature, headers or body", async () => {
  const sig = "f".repeat(64);
  const result = await assertRejected({ sig }, "log");
  assert.deepEqual(result.errors, ["mazer-help-notify: rejected: bad or missing signature"]);
  for (const text of result.errors) assert.ok(!text.includes(sig) && !text.includes(ID));
});

test("a body that is not exactly {id: uuid} is a 401 when unsigned and a 400 when signed", async () => {
  await assertRejected({ body: "not json", sig: "0".repeat(64) }, "garbage unsigned");
  await assertRejected({ body: { id: ID, extra: 1 }, sig: "0".repeat(64) }, "extra key unsigned");
  const signed = await signRequest(DUMMY_SECRET, ID, NOW_S);
  const extra = await run({ body: { id: ID, extra: 1 }, sig: signed });
  assert.equal(extra.response.status, 400);
  assert.equal(extra.net.calls.length, 0);
  const notUuid = await run({ body: { id: "nope" } });
  assert.equal(notUuid.response.status, 400);
});

test("a missing function secret is a configuration error, never an open door", async () => {
  const result = await run({}, network(), { ...ENV, MAZER_HELP_NOTIFY_SECRET: undefined });
  assert.equal(result.response.status, 500);
  assert.equal(result.net.calls.length, 0);
});

test("configuration problems return 500 and name only the missing setting", async () => {
  for (const [patch, hint] of [
    [{ RESEND_API_KEY: undefined }, "RESEND_API_KEY"],
    [{ SUPABASE_SERVICE_ROLE_KEY: undefined }, "SUPABASE_SERVICE_ROLE_KEY"],
    [{ SUPABASE_URL: "http://insecure.example.test" }, "https"],
    [{ AUTH_EMAIL_FROM: "bad\r\nBcc: x@example.test" }, "single-line"],
    [{ MAZER_HELP_NOTIFY_TO: "a@example.test, b@example.test" }, "recipient"],
  ]) {
    const result = await run({}, network(), { ...ENV, ...patch });
    assert.equal(result.response.status, 500, hint);
    assert.ok(result.errors.join(" ").includes(hint), hint);
    assert.equal(result.net.calls.length, 0);
    assertNoLeak(result, hint);
  }
});

test("the body must be exactly {id: uuid}", async () => {
  const bad = [
    "",
    "not json",
    "[]",
    "null",
    "{}",
    { id: "not-a-uuid" },
    { id: 7 },
    { id: ID, extra: "x" },
    { id: ID, message: "hi" },
    { ID },
    { id: `${ID}\n` },
    { id: `${ID}'; drop table x;--` },
    { id: ID, id2: ID },
    JSON.stringify({ id: ID, pad: "x".repeat(MAX_BODY_BYTES) }),
  ];
  for (const body of bad) {
    const result = await run({ body });
    // A body carrying no string id (or too large to read) cannot be signed, so it is the uniform 401; one that carries a
    // signed string id but is not exactly {id: uuid} is a 400.
    const text = typeof body === "string" ? body : JSON.stringify(body);
    let signable = false;
    try {
      const parsed = JSON.parse(text);
      signable = Boolean(parsed) && typeof parsed === "object" && typeof parsed.id === "string" && text.length <= MAX_BODY_BYTES;
    } catch {}
    assert.equal(result.response.status, signable ? 400 : 401, text.slice(0, 60));
    assert.equal(result.net.calls.length, 0);
  }
});

test("claimed: exactly one Resend call with the right Reply-To, subject, sender and recipient, then finish ok", async () => {
  const result = await run({});
  assert.equal(result.response.status, 200);
  assert.deepEqual(JSON.parse(result.text), { status: "sent" });
  const claim = rpcs(result.net, "mazer_claim_help_notification_v1");
  assert.equal(claim.length, 1);
  assert.equal(claim[0].url, `${SUPABASE_URL}/rest/v1/rpc/mazer_claim_help_notification_v1`);
  assert.deepEqual(claim[0].body, { p_id: ID });
  assert.equal(claim[0].init.headers["Content-Profile"], "mazer");
  assert.equal(claim[0].init.headers.Authorization, `Bearer ${DUMMY_SERVICE_KEY}`);
  assert.equal(claim[0].init.headers.apikey, DUMMY_SERVICE_KEY);

  const mail = sends(result.net);
  assert.equal(mail.length, 1);
  assert.equal(mail[0].init.headers.Authorization, `Bearer ${DUMMY_API_KEY}`);
  assert.equal(mail[0].body.from, "Mazer Help <no-reply@fawxzzy.com>");
  assert.deepEqual(mail[0].body.to, [DEFAULT_TO]);
  assert.equal(mail[0].body.reply_to, PLAYER_EMAIL);
  assert.equal(mail[0].body.subject, "[Mazer Help] Bug · L12 · MZ-ABC234");
  assert.ok(mail[0].body.text.includes("The key vanished on level 12."));
  assert.ok(mail[0].body.html.includes("The key vanished on level 12.<br>Second line."));

  const finish = rpcs(result.net, "mazer_finish_help_notification_v1");
  assert.equal(finish.length, 1);
  assert.deepEqual(finish[0].body, { p_id: ID, p_ok: true, p_error: null });
  assert.equal(finish[0].init.headers["Content-Profile"], "mazer");
  assert.deepEqual(
    result.net.calls.map((call) => call.url.split("/").pop()),
    ["mazer_claim_help_notification_v1", "emails", "mazer_finish_help_notification_v1"],
  );
  assertNoLeak(result);
});

test("the sender and recipient follow MAZER_HELP_NOTIFY_FROM / _TO when set", async () => {
  const net = network();
  await run({}, net, {
    ...ENV,
    MAZER_HELP_NOTIFY_FROM: "support@fawxzzy.com",
    MAZER_HELP_NOTIFY_TO: "owner@example.test",
  });
  assert.equal(sends(net)[0].body.from, "Mazer Help <support@fawxzzy.com>");
  assert.deepEqual(sends(net)[0].body.to, ["owner@example.test"]);
  assert.equal(buildFrom("Someone Else <a@b.co>"), "Mazer Help <a@b.co>");
  assert.equal(buildFrom("a@b.co"), "Mazer Help <a@b.co>");
  assert.equal(buildFrom("a@b.co\r\nBcc: x@y.zz"), null);
  assert.equal(buildFrom("no address"), null);
});

test("skip answers 200, sends nothing and never calls finish", async () => {
  for (const reason of ["already_sent", "not_found", "attempts_exhausted", "in_progress", "skipped"]) {
    const net = network({ claim: { status: "skip", reason } });
    const result = await run({}, net);
    assert.equal(result.response.status, 200);
    assert.deepEqual(JSON.parse(result.text), { status: "skip", reason });
    assert.equal(sends(net).length, 0);
    assert.equal(rpcs(net, "mazer_finish_help_notification_v1").length, 0);
  }
  const odd = await run({}, network({ claim: { status: "skip", reason: `<script>${PLAYER_EMAIL}` } }));
  assert.deepEqual(JSON.parse(odd.text), { status: "skip", reason: "unknown" });
});

test("in_progress and skipped claim reasons are passed through, not folded into unknown", async () => {
  for (const reason of ["in_progress", "skipped"]) {
    const net = network({ claim: { status: "skip", reason } });
    const result = await run({}, net);
    assert.equal(result.response.status, 200);
    assert.deepEqual(JSON.parse(result.text), { status: "skip", reason });
    assert.equal(sends(net).length, 0);
  }
});

test("capped answers 200 with the retry hint, sends nothing and never calls finish", async () => {
  const net = network({ claim: { status: "capped", retry_after_seconds: 1234 } });
  const result = await run({}, net);
  assert.equal(result.response.status, 200);
  assert.deepEqual(JSON.parse(result.text), { status: "capped", retry_after_seconds: 1234 });
  assert.equal(sends(net).length, 0);
  assert.equal(rpcs(net, "mazer_finish_help_notification_v1").length, 0);
  const junk = await run({}, network({ claim: { status: "capped", retry_after_seconds: "soon" } }));
  assert.deepEqual(JSON.parse(junk.text), { status: "capped" });
});

test("a failed claim (HTTP error, network error, bad shape) is a 502 that sends nothing", async () => {
  for (const net of [
    network({ claim: { message: `boom ${PLAYER_EMAIL}` }, claimHttp: 500 }),
    network({ claim: new TypeError(`fetch failed ${DUMMY_SERVICE_KEY}`) }),
    network({ claim: { status: "mystery" } }),
    network({ claim: null }),
  ]) {
    const result = await run({}, net);
    assert.equal(result.response.status, 502);
    assert.deepEqual(JSON.parse(result.text), { status: "failed" });
    assert.equal(sends(net).length, 0);
    assertNoLeak(result);
  }
});

test("a Resend failure calls finish(false, CODE) and never echoes the provider body", async () => {
  for (const [send, code] of [
    [{ ok: false, status: 429 }, "RESEND_HTTP_429"],
    [{ ok: false, status: 422 }, "RESEND_HTTP_422"],
    [{ ok: false, status: 500 }, "RESEND_HTTP_500"],
    [new TypeError(`getaddrinfo ${DUMMY_API_KEY} ${PLAYER_EMAIL}`), "RESEND_UNREACHABLE"],
  ]) {
    const net = network({ send });
    const result = await run({}, net);
    assert.equal(result.response.status, 502);
    assert.deepEqual(JSON.parse(result.text), { status: "failed" });
    const finish = rpcs(net, "mazer_finish_help_notification_v1");
    assert.equal(finish.length, 1);
    assert.deepEqual(finish[0].body, { p_id: ID, p_ok: false, p_error: code });
    assert.match(finish[0].body.p_error, /^[A-Z0-9_]{1,64}$/);
    assertNoLeak(result, code);
  }
});

test("a row that cannot be rendered is finished as BAD_ROW and nothing is sent", async () => {
  for (const bad of [row({ ref_code: "MZ-<script>" }), row({ message: "   " }), null]) {
    const net = network({ claim: { status: "claimed", row: bad } });
    const result = await run({}, net);
    assert.equal(result.response.status, 502);
    assert.equal(sends(net).length, 0);
    assert.deepEqual(rpcs(net, "mazer_finish_help_notification_v1")[0].body, { p_id: ID, p_ok: false, p_error: "BAD_ROW" });
  }
});

test("if finish fails the answer is 502 and the error names no player data", async () => {
  for (const finish of [{ ok: false, status: 500 }, new TypeError(`down ${PLAYER_EMAIL}`)]) {
    const result = await run({}, network({ finish }));
    assert.equal(result.response.status, 502);
    assertNoLeak(result);
  }
});

test("errorCode maps failures to stored-code shapes only", () => {
  assert.equal(errorCode(new SendError("x", 502, 429)), "RESEND_HTTP_429");
  assert.equal(errorCode(new SendError("x", 502)), "RESEND_UNREACHABLE");
  assert.equal(errorCode(new RowError("x")), "BAD_ROW");
  assert.equal(errorCode(new Error(`anything with ${PLAYER_EMAIL}`)), "UNEXPECTED");
});

test("the whole request fits the 5 s budget", () => {
  assert.ok(CLAIM_TIMEOUT_MS + SEND_BUDGET_MS + FINISH_TIMEOUT_MS <= 4_500);
  assert.ok(SEND_BUDGET_MS <= SEND_TIMEOUT_MS);
});

test("each outbound call carries its own timeout signal", async () => {
  const net = network();
  await run({}, net);
  for (const call of net.calls) assert.ok(call.init.signal instanceof AbortSignal, call.url);
});

test("the message is HTML-escaped in the HTML part and kept verbatim in the text part", () => {
  const nasty = `<script>alert("x")</script> & 'quote' <img src=x onerror=alert(1)>`;
  const mail = renderHelpEmail(row({ message: nasty }), { to: DEFAULT_TO });
  assert.ok(!/<script|<img/i.test(mail.html), "no raw tag in html");
  assert.ok(mail.html.includes("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;quote&#39;"));
  assert.ok(mail.text.includes(nasty));
  assert.ok(!/<a\s|<img|src=|href=/i.test(mail.html.replace(/&lt;[^]*?&gt;/g, "")), "no link or image markup built");
});

test("the email address and every other field are escaped too, and no link is built from player text", () => {
  const mail = renderHelpEmail(row({ contact_email: `"><b>x</b>@example.test`, build_id: "<b>", game_mode: "<i>" }), { to: DEFAULT_TO });
  assert.ok(!/<b>|<i>/.test(mail.html));
  assert.ok(mail.html.includes("&lt;b&gt;x&lt;/b&gt;@example.test"));
  assert.equal(mail.replyTo, undefined);
  assert.ok(mail.text.includes("not usable as Reply-To"));
  assert.ok(!mail.html.includes("mailto:"));
  assert.ok(!/https?:\/\//.test(mail.html), "no URL at all in the html");
});

test("CR/LF header injection through the email or the message cannot reach a header or the subject", async () => {
  const attacks = [
    `a@example.test\r\nBcc: attacker@example.test`,
    `a@example.test\nSubject: pwned`,
    `a@example.test%0d%0aBcc: x@example.test`,
    `a@example.test, attacker@example.test`,
    `<attacker@example.test>`,
  ];
  for (const attack of attacks) {
    const net = network({ claim: { status: "claimed", row: row({ contact_email: attack, message: `hello\r\nBcc: attacker@example.test\r\nSubject: pwned` }) } });
    const result = await run({}, net);
    const body = sends(net)[0].body;
    assert.equal(body.reply_to, undefined, JSON.stringify(attack));
    assert.ok(!/[\r\n]/.test(body.subject));
    assert.equal(body.subject, "[Mazer Help] Bug · L12 · MZ-ABC234");
    assert.ok(!/[\r\n]/.test(body.from));
    assert.deepEqual(Object.keys(body).sort(), ["from", "html", "subject", "text", "to"]);
    assert.ok(!/\r/.test(body.text));
    assertNoLeak({ ...result, text: result.text }, "attack");
  }
  assert.equal(isReplyAddress(PLAYER_EMAIL), true);
  assert.equal(isReplyAddress("a+tag@sub.example.test"), true);
  for (const bad of ["a b@example.test", "a@example", "@example.test", "a@@example.test", `${"a".repeat(65)}@example.test`, 'a"b@example.test', "a,b@example.test", 42, null]) {
    assert.equal(isReplyAddress(bad), false, String(bad));
  }
});

test("the subject uses only validated enums, ints and the reference code", () => {
  const cases = [
    [row({ category: "idea", player_level: 3 }), "[Mazer Help] Idea · L3 · MZ-ABC234"],
    [row({ category: "question", player_level: null }), "[Mazer Help] Question · L? · MZ-ABC234"],
    [row({ category: "other" }), "[Mazer Help] Message · L12 · MZ-ABC234"],
    [row({ category: null }), "[Mazer Help] Message · L12 · MZ-ABC234"],
    [row({ category: "<script>", player_level: "12; drop" }), "[Mazer Help] Message · L? · MZ-ABC234"],
    [row({ category: "__proto__", player_level: -1 }), "[Mazer Help] Message · L? · MZ-ABC234"],
    [row({ category: "toString", player_level: 1.5 }), "[Mazer Help] Message · L? · MZ-ABC234"],
  ];
  for (const [input, subject] of cases) assert.equal(renderHelpEmail(input, { to: DEFAULT_TO }).subject, subject);
  for (const ref of ["MZ-ABC23", "MZ-ABC2345", "mz-abc234", "MZ-ABCO34", "MZ-ABC23\n", "x"]) {
    assert.throws(() => renderHelpEmail(row({ ref_code: ref }), { to: DEFAULT_TO }), RowError, ref);
  }
});

test("the body lists the fields in the contracted order, with both time zones and the footer", () => {
  const mail = renderHelpEmail(row(), { to: DEFAULT_TO });
  const order = [
    "Message:",
    "Reply email: player.one@example.test",
    "Category: Bug",
    "Player: Signed in (user id 11111111-2222-4333-8444-555555555555)",
    "Level: 12",
    "Game mode: endless",
    "Build: abc123ef",
    "Platform: iOS",
    "Installed app or browser tab: Installed app",
    "Screen size: 390 x 844",
    "Sent (New York): Dec 7, 2026",
    "Sent (UTC): 2026-12-07 15:30 UTC",
    "Reference: MZ-ABC234",
    "Reply to this email to answer the player.",
  ];
  let at = -1;
  for (const label of order) {
    const found = mail.text.indexOf(label);
    assert.ok(found > at, `${label} appears after the previous field`);
    at = found;
  }
  assert.ok(mail.text.includes("10:30 AM EST"), "New York time is EST in December");
  assert.ok(mail.html.includes("Reply to this email to answer the player."));
});

test("guests and missing optional fields render plainly", () => {
  const mail = renderHelpEmail(
    row({ signed_in: false, user_id: "11111111-2222-4333-8444-555555555555", player_level: null, game_mode: "Bad Mode!", build_id: "x y", platform: "toaster", standalone: null, viewport: "huge", category: null, created_at: "nope" }),
    { to: DEFAULT_TO },
  );
  assert.ok(mail.text.includes("Player: Guest\n"), "a guest never shows a user id");
  assert.ok(!mail.text.includes("11111111-2222"));
  for (const label of ["Level", "Game mode", "Build", "Platform", "Installed app or browser tab", "Screen size"]) {
    assert.ok(mail.text.includes(`${label}: not given`), label);
  }
  assert.ok(mail.text.includes("Sent (New York): unknown"));
});

test("a huge or control-laden message is shortened and cleaned, not rejected", async () => {
  const huge = "a".repeat(MAX_MESSAGE_CHARS * 5);
  const net = network({ claim: { status: "claimed", row: row({ message: huge }) } });
  const result = await run({}, net);
  assert.equal(result.response.status, 200);
  const mail = sends(net)[0].body;
  assert.ok(mail.text.length < MAX_MESSAGE_CHARS + 1_500);
  assert.ok(mail.text.includes("[message shortened]"));
  assert.equal(cleanMessage("a\u0000b\u001bc\r\nd\re\u2028f\tg"), "abc\nd\nef\tg");
  assert.equal(normaliseRow(row({ message: "😀".repeat(MAX_MESSAGE_CHARS + 5) })).message.startsWith("😀"), true);
});

test("normaliseRow only accepts objects", () => {
  for (const bad of [null, undefined, "x", 1, []]) assert.throws(() => normaliseRow(bad), RowError);
});

test("thrown and logged errors never contain secrets or player data", async () => {
  const net = network({ send: new TypeError(`${DUMMY_API_KEY} ${PLAYER_EMAIL} vanished`) });
  const result = await run({}, net);
  assertNoLeak(result);
  const rpcFailure = await run({}, network({ claim: new TypeError(`${DUMMY_SERVICE_KEY}`) }));
  assertNoLeak(rpcFailure);
  for (const line of [...result.errors, ...rpcFailure.errors]) {
    assert.match(line, /^mazer-help-notify: /);
  }
});

test("source contract: verify_jwt is off, the function is registered, and no secret value is committed", async () => {
  const config = await readFile("supabase/config.toml", "utf8");
  assert.match(config, /\[functions\.mazer-help-notify\]\s*\r?\nverify_jwt = false/);
  assert.match(config, /schemas = \[[^\]]*"mazer"/);
  const sources = await Promise.all(
    ["handler.mjs", "render.mjs", "index.ts"].map((file) => readFile(`supabase/functions/mazer-help-notify/${file}`, "utf8")),
  );
  for (const source of sources) {
    assert.ok(!/re_[A-Za-z0-9]{20,}/.test(source), "no Resend key shape");
    assert.ok(!/eyJ[A-Za-z0-9_-]{20,}/.test(source), "no JWT shape");
    assert.ok(!/console\.(log|error|warn|info)\([^)]*(contact_email|\brow\b|\bbody\b|view\.)/.test(source), "no logging of player data");
  }
  const entry = await readFile("supabase/functions/mazer-help-notify/index.ts", "utf8");
  for (const name of ["MAZER_HELP_NOTIFY_SECRET", "MAZER_HELP_NOTIFY_FROM", "MAZER_HELP_NOTIFY_TO", "AUTH_EMAIL_FROM", "RESEND_API_KEY", "SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"]) {
    assert.ok(entry.includes(`Deno.env.get("${name}")`), name);
  }
});
