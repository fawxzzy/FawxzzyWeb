import type { AuthMessageId } from "@/lib/auth/copy-matrix";
import type { MazerNameRefusal } from "@/lib/auth/mazer-name";

/**
 * Sign-up name precheck. Before the account is created, the sign-up form asks the database whether the
 * chosen name is allowed on the Mazer leaderboard (`mazer.mazer_username_precheck_v1(p_username)`:
 * anon-callable, reads only the word list, answers `{ ok, reason, listVersion }`). A refused name stops
 * the sign-up before any account exists, so a refused name can never leave a half-made account with no
 * Mazer profile. The function is a courtesy check in front of the database's own atomic backstop
 * trigger: when it cannot be reached (not applied yet, offline, slow) sign-up carries on and the
 * backstop decides.
 *
 * Pure: no DOM, no provider client. The adapter supplies the call; this module maps the answer, applies
 * the time cap and reports diagnostics without ever carrying the typed name.
 */

export const MAZER_USERNAME_PRECHECK_RPC = "mazer_username_precheck_v1";

/** Longest the sign-up waits for the precheck before carrying on without it. */
export const SIGNUP_NAME_PRECHECK_TIMEOUT_MS = 4000;

export type UsernamePrecheckResult =
  /** `checked` is false when no answer was obtained (the sign-up carries on). */
  | { ok: true; checked: boolean }
  | { ok: false; reason: MazerNameRefusal | "unknown" };

/** Why no answer was obtained; the only thing ever logged. */
export type UsernamePrecheckSkip = "missing" | "timeout" | "unreachable" | "malformed";

const REASONS: readonly string[] = ["length", "charset", "letter", "blocked", "reserved"];

/**
 * The database answer as a refusal reason, `null` for an allowed name, `undefined` for anything that
 * is not an answer. A refusal with a reason this build does not know is still a refusal ("unknown").
 */
export function parseUsernamePrecheckAnswer(value: unknown): MazerNameRefusal | "unknown" | null | undefined {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return undefined;
  const answer = value as Record<string, unknown>;
  if (answer.ok === true) return answer.reason === null || answer.reason === undefined ? null : undefined;
  if (answer.ok !== false) return undefined;
  return typeof answer.reason === "string" && REASONS.includes(answer.reason)
    ? (answer.reason as MazerNameRefusal)
    : "unknown";
}

/** Fields the function-missing answers carry (PostgREST PGRST202, Postgres 42883). Read, never shown. */
export function isPrecheckMissing(error: unknown) {
  if (typeof error !== "object" || error === null) return false;
  const code = (error as { code?: unknown }).code;
  return typeof code === "string" && (code === "PGRST202" || code === "42883");
}

/**
 * One copy-matrix line for a refused name. Every line says why in plain words and none names the
 * matched word or the rule, so the list is not revealed. length, charset and any reason this build does
 * not know share the rule line; there is no generated-name fallback anywhere.
 */
export function usernamePrecheckFailure(reason: MazerNameRefusal | "unknown"): AuthMessageId {
  switch (reason) {
    case "blocked":
      return "signup.nameblocked";
    case "reserved":
      return "signup.namereserved";
    case "letter":
      return "signup.nameletter";
    default:
      return "signup.namerule";
  }
}

/** The copy-matrix ids shown inline under the username field (with the "what to do" hint). */
export const INLINE_NAME_NOTICE_IDS: readonly AuthMessageId[] = [
  "signup.nameblocked",
  "signup.namereserved",
  "signup.nameletter",
  "signup.namerule",
];

export function isInlineNameNotice(id: AuthMessageId | undefined) {
  return id !== undefined && INLINE_NAME_NOTICE_IDS.includes(id);
}

type RpcAnswer = { data: unknown; error: unknown };

/**
 * Runs the precheck call with the time cap. Never throws and never blocks on a failure: every way of
 * not getting an answer resolves `{ ok: true, checked: false }` after one diagnostic.
 */
export async function runUsernamePrecheck(
  call: (signal: AbortSignal) => PromiseLike<RpcAnswer>,
  options: {
    timeoutMs?: number;
    /** Receives the skip reason only (no name, no provider text). */
    onSkip?: (reason: UsernamePrecheckSkip) => void;
  } = {},
): Promise<UsernamePrecheckResult> {
  const timeoutMs = options.timeoutMs ?? SIGNUP_NAME_PRECHECK_TIMEOUT_MS;
  const skip = (reason: UsernamePrecheckSkip): UsernamePrecheckResult => {
    try {
      options.onSkip?.(reason);
    } catch {
      // A diagnostic must never change the outcome.
    }
    return { ok: true, checked: false };
  };
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timedOut = new Promise<"timeout">((resolve) => {
    timer = setTimeout(() => {
      controller.abort();
      resolve("timeout");
    }, timeoutMs);
  });
  try {
    const settled = await Promise.race([Promise.resolve(call(controller.signal)), timedOut]);
    if (settled === "timeout") return skip("timeout");
    if (settled.error) return skip(isPrecheckMissing(settled.error) ? "missing" : "unreachable");
    const answer = parseUsernamePrecheckAnswer(settled.data);
    if (answer === undefined) return skip("malformed");
    return answer === null ? { ok: true, checked: true } : { ok: false, reason: answer };
  } catch {
    return skip("unreachable");
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}
