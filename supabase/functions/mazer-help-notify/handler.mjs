import { isSafeFromAddress, sendViaResend, SendError } from "../auth-send-email/resend.mjs";
import { constantTimeEqual } from "../auth-send-email/standard-webhooks.mjs";
import { renderHelpEmail, RowError } from "./render.mjs";

/**
 * Mazer Help notification: the database trigger and the pg_cron sweep call this
 * with `{"id": "<uuid>"}` and a shared secret header. The function claims the row
 * (atomic, capped, in SQL), emails the owner through Resend, then records the result.
 *
 * Contract (docs/runbooks/mazer-help-notify.md):
 *  - POST only; `x-mazer-notify-secret` compared in constant time; 401 otherwise.
 *  - Body is exactly `{"id": <uuid>}`.
 *  - 200 `{"status":"sent"|"skip"|"capped"}`; 502 `{"status":"failed"}` when the
 *    claim, send or finish step failed (the row stays retryable, the sweep retries).
 *  - Nothing the player typed, no email address, no secret and no provider body is
 *    ever logged or returned. Logs carry fixed phrases and error CODES only.
 *  - The whole request stays inside a 5 s budget: claim 1 s + send 2.5 s + finish 1 s.
 */

export const SECRET_HEADER = "x-mazer-notify-secret";
export const DEFAULT_TO = "fawxzzy@gmail.com";
export const CLAIM_TIMEOUT_MS = 1_000;
export const SEND_BUDGET_MS = 2_500;
export const FINISH_TIMEOUT_MS = 1_000;
export const MAX_BODY_BYTES = 256;

const JSON_HEADERS = { "Content-Type": "application/json" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SKIP_REASONS = new Set(["already_sent", "not_found", "attempts_exhausted", "in_progress", "skipped"]);
const SENDER_ADDRESS = /([^\s<>@]+@[^\s<>@]+\.[^\s<>@]+?)>?$/;

function reply(status, body) {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
}

/** Sender is always `Mazer Help <address>`; the address comes from the configured value. */
export function buildFrom(configured) {
  if (!isSafeFromAddress(configured)) return null;
  const match = SENDER_ADDRESS.exec(configured.trim());
  return match ? `Mazer Help <${match[1]}>` : null;
}

function configProblem(env) {
  const missing = ["MAZER_HELP_NOTIFY_SECRET", "SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "RESEND_API_KEY"].filter(
    (name) => !env[name],
  );
  const fromValue = env.MAZER_HELP_NOTIFY_FROM || env.AUTH_EMAIL_FROM;
  if (!fromValue) missing.push("MAZER_HELP_NOTIFY_FROM or AUTH_EMAIL_FROM");
  if (missing.length > 0) return `missing ${missing.join(", ")}`;
  if (!buildFrom(fromValue)) return "sender is not a single-line address";
  const to = env.MAZER_HELP_NOTIFY_TO || DEFAULT_TO;
  if (!isSafeFromAddress(to) || /[<>,;\s]/.test(to)) return "recipient is not a single plain address";
  try {
    if (new URL(env.SUPABASE_URL).protocol !== "https:") return "SUPABASE_URL is not https";
  } catch {
    return "SUPABASE_URL is not a URL";
  }
  return null;
}

async function sha256(value) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
}

/** Constant-time on the secret: both sides are hashed to 32 bytes first, so the length does not leak either. */
export async function secretMatches(provided, expected) {
  const [a, b] = await Promise.all([sha256(provided ?? ""), sha256(expected)]);
  return constantTimeEqual(a, b) && typeof provided === "string" && provided.length > 0;
}

async function readBody(request) {
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) return null;
  const text = await request.text();
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) return null;
  try {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const keys = Object.keys(parsed);
    if (keys.length !== 1 || keys[0] !== "id" || typeof parsed.id !== "string" || !UUID.test(parsed.id)) return null;
    return parsed.id.toLowerCase();
  } catch {
    return null;
  }
}

/** One PostgREST RPC call into schema `mazer` with the service-role key. Returns parsed JSON or throws a code. */
async function rpc({ env, fetchImpl, name, args, timeoutMs, expectBody }) {
  let response;
  try {
    response = await fetchImpl(new URL(`/rest/v1/rpc/${name}`, env.SUPABASE_URL).href, {
      method: "POST",
      headers: {
        apikey: env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
        "Content-Type": "application/json",
        Accept: "application/json",
        "Content-Profile": "mazer",
      },
      body: JSON.stringify(args),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    throw new Error("RPC_UNREACHABLE");
  }
  if (!response.ok) throw new Error(`RPC_HTTP_${response.status}`);
  if (!expectBody) return null;
  try {
    return await response.json();
  } catch {
    throw new Error("RPC_BAD_RESPONSE");
  }
}

/** Map any failure to a stored/logged code matching ^[A-Z0-9_]{1,64}$. Never includes provider or player text. */
export function errorCode(error) {
  if (error instanceof SendError) {
    return error.providerStatus ? `RESEND_HTTP_${error.providerStatus}` : "RESEND_UNREACHABLE";
  }
  if (error instanceof RowError) return "BAD_ROW";
  return "UNEXPECTED";
}

/**
 * @param {Request} request
 * @param {{ env: Record<string,string|undefined>, fetchImpl: typeof fetch }} deps
 */
export async function handleHelpNotifyRequest(request, { env, fetchImpl }) {
  if (request.method !== "POST") return reply(405, { error: "method_not_allowed" });

  if (!env.MAZER_HELP_NOTIFY_SECRET) {
    console.error("mazer-help-notify: configuration problem: missing MAZER_HELP_NOTIFY_SECRET");
    return reply(500, { error: "not_configured" });
  }
  if (!(await secretMatches(request.headers.get(SECRET_HEADER), env.MAZER_HELP_NOTIFY_SECRET))) {
    console.error("mazer-help-notify: rejected: bad or missing secret");
    return reply(401, { error: "unauthorized" });
  }

  const problem = configProblem(env);
  if (problem) {
    console.error(`mazer-help-notify: configuration problem: ${problem}`);
    return reply(500, { error: "not_configured" });
  }

  const id = await readBody(request);
  if (!id) return reply(400, { error: "bad_request" });

  let claim;
  try {
    claim = await rpc({
      env,
      fetchImpl,
      name: "mazer_claim_help_notification_v1",
      args: { p_id: id },
      timeoutMs: CLAIM_TIMEOUT_MS,
      expectBody: true,
    });
  } catch (error) {
    console.error(`mazer-help-notify: claim failed: ${error.message}`);
    return reply(502, { status: "failed" });
  }

  const status = claim && typeof claim === "object" ? claim.status : undefined;
  if (status === "skip") {
    return reply(200, { status: "skip", reason: SKIP_REASONS.has(claim.reason) ? claim.reason : "unknown" });
  }
  if (status === "capped") {
    const wait = Number.isInteger(claim.retry_after_seconds) && claim.retry_after_seconds >= 0 ? claim.retry_after_seconds : null;
    return reply(200, { status: "capped", ...(wait === null ? {} : { retry_after_seconds: wait }) });
  }
  if (status !== "claimed") {
    console.error("mazer-help-notify: claim returned an unexpected shape");
    return reply(502, { status: "failed" });
  }

  // From here the row is `sending`: every path must end in finish(ok or code).
  let ok = false;
  let code = "UNEXPECTED";
  try {
    const message = renderHelpEmail(claim.row, { to: env.MAZER_HELP_NOTIFY_TO || DEFAULT_TO });
    await sendViaResend({
      fetchImpl,
      apiKey: env.RESEND_API_KEY,
      from: buildFrom(env.MAZER_HELP_NOTIFY_FROM || env.AUTH_EMAIL_FROM),
      message,
      timeoutMs: SEND_BUDGET_MS,
    });
    ok = true;
  } catch (error) {
    code = errorCode(error);
    console.error(`mazer-help-notify: send failed: ${code}`);
  }

  try {
    await rpc({
      env,
      fetchImpl,
      name: "mazer_finish_help_notification_v1",
      args: { p_id: id, p_ok: ok, p_error: ok ? null : code },
      timeoutMs: FINISH_TIMEOUT_MS,
      expectBody: false,
    });
  } catch (error) {
    // The row stays `sending` and becomes claimable again after 10 minutes.
    console.error(`mazer-help-notify: finish failed: ${error.message}`);
    return reply(502, { status: "failed" });
  }

  return ok ? reply(200, { status: "sent" }) : reply(502, { status: "failed" });
}
