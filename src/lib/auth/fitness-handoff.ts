import { accountContract, accountExperienceContexts } from "@/config/account";

export type FitnessHandoffActivation = Readonly<{
  fitnessConsumerMerges: readonly [string, string, string, string, string, string, string];
  state: "active" | "inactive";
}>;

export const FITNESS_HANDOFF_READINESS_CONTRACT_VERSION =
  "fitness.auth-handoff-readiness.v1";
export const FITNESS_HANDOFF_MASTER_PROJECT_REF = "bxtcuhkotumitoqtrcej";

export const FITNESS_HANDOFF_ACTIVATION = Object.freeze({
  fitnessConsumerMerges: [
    // Reviewed Fitness main 2eaa14a8 (PR313-317 fix round; the production build before the e25e953a release).
    "2eaa14a8ba442d84075adf96a02f74cf304c2a90",
    // Reviewed Fitness main e25e953a (PR320-324 wave 2: routine archive, bottom tab bar, simpler logger and History, set-up flows, starter plans and calm Today; live; the rollback after the fe49f4ed release).
    "e25e953ac40b68fe969dde6f167b397d82373e5d",
    // Reviewed Fitness main fe49f4ed (PR330 routine row bottom sheet, PR331 routine-day Exercise Timer columns; the production build before the 2c761f05 release).
    "fe49f4ed89f52da410a944af778e67cbdc38c955",
    // Reviewed Fitness main 2c761f05 (PR332; the production build before the 0c00bdfd release).
    "2c761f0575da0b3456de84e1ea08df20eaa57932",
    // Reviewed Fitness main 0c00bdfd (PR333 sign-up name precheck; the production build before the 82188e7d release).
    "0c00bdfd34f29216c396af87d5bdd25cf7622665",
    // Reviewed Fitness main 82188e7d (live; the rollback after the a07ec0b6 release).
    "82188e7d4e1277daeeb5b233e1304b8d72d17e05",
    // Reviewed Fitness main a07ec0b6 (PR342 session logger Maximum update depth fix); 82188e7d above is the live rollback.
    "a07ec0b63e55c8547a45c8b0e99d99b35c05290a",
  ],
  state: "active",
} as const satisfies FitnessHandoffActivation);

/**
 * The portal may attempt the first, credential-free handshake only from its
 * canonical origin. Fitness must still independently attest the deployed
 * source, master Auth audience, and handoff store before credentials are read.
 */
export function fitnessHandoffRuntimeReady(
  runtimeOrigin: string,
  activation: FitnessHandoffActivation = FITNESS_HANDOFF_ACTIVATION,
): boolean {
  try {
    const candidate = new URL(runtimeOrigin);
    return candidate.origin === accountContract.canonicalOrigin
      && !candidate.username && !candidate.password
      && accountExperienceContexts.fitness.consumerIntegration === "active"
      && activation.state === "active"
      && activation.fitnessConsumerMerges.length === 7
      && new Set(activation.fitnessConsumerMerges).size === 7
      && activation.fitnessConsumerMerges.every((merge) => /^[0-9a-f]{40}$/.test(merge));
  } catch {
    return false;
  }
}

export const FITNESS_HANDOFF_UNAVAILABLE = "Signed in. Could not reach Fitness.";

export class FitnessHandoffError extends Error {
  constructor() {
    super(FITNESS_HANDOFF_UNAVAILABLE);
    this.name = "FitnessHandoffError";
  }
}

const paths = new Set(["/", "/entry", "/today"]);
const origin = accountContract.productOrigins.fitness;
const timeoutMs = 10_000;
const maxTokenLength = 4 * 1024;
const maxRequestBodyBytes = 8 * 1024;
const maxResponseBodyBytes = 16 * 1024;

export function fitnessReturnPath(candidate: string): string {
  try {
    const url = new URL(candidate, origin);
    if (
      url.origin === origin && !url.username && !url.password &&
      !url.search && !url.hash && paths.has(url.pathname) &&
      !candidate.includes("\\") && !candidate.startsWith("//")
    ) return url.pathname;
  } catch { /* Use the fixed safe destination. */ }
  return "/entry";
}

type SessionPair = { accessToken: string; refreshToken: string };
type FitnessRuntimeReadiness = {
  authProjectRef: string;
  contractVersion: string;
  handoffStore: string;
  sourceCommit: string;
};
type Dependencies = {
  enabled: boolean;
  isAttemptCurrent?: () => boolean | Promise<boolean>;
  persistSession: (session: SessionPair) => Promise<void>;
  readSession: () => Promise<SessionPair | null>;
  request?: typeof fetch;
};

function exactObject(value: unknown, keys: string[]): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value) &&
    Object.keys(value).length === keys.length && keys.every((key) => Object.hasOwn(value, key)));
}

function validSessionPair(value: unknown): value is SessionPair {
  return exactObject(value, ["accessToken", "refreshToken"]) &&
    typeof value.accessToken === "string" && typeof value.refreshToken === "string" &&
    Boolean(value.accessToken.trim()) && Boolean(value.refreshToken.trim()) &&
    value.accessToken.length <= maxTokenLength && value.refreshToken.length <= maxTokenLength;
}

function validRuntimeReadiness(
  value: unknown,
  activation: FitnessHandoffActivation = FITNESS_HANDOFF_ACTIVATION,
): value is FitnessRuntimeReadiness {
  return exactObject(value, ["authProjectRef", "contractVersion", "handoffStore", "sourceCommit"])
    && value.authProjectRef === FITNESS_HANDOFF_MASTER_PROJECT_REF
    && value.contractVersion === FITNESS_HANDOFF_READINESS_CONTRACT_VERSION
    && value.handoffStore === "available"
    && typeof value.sourceCommit === "string"
    && activation.fitnessConsumerMerges.some((merge) => merge === value.sourceCommit);
}

async function bounded<T>(operation: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      operation(controller.signal),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => { controller.abort(); reject(new FitnessHandoffError()); }, timeoutMs);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

/** One attempt, fixed endpoints, no credentials or challenge IDs outside POST bodies. */
export async function completeFitnessHandoff(candidate: string, dependencies: Dependencies): Promise<string> {
  if (!dependencies.enabled) throw new FitnessHandoffError();
  const request = dependencies.request ?? fetch;
  const post = (path: string, body: object) => bounded(async (signal) => {
    const serialized = JSON.stringify(body);
    if (new TextEncoder().encode(serialized).byteLength > maxRequestBodyBytes) {
      throw new FitnessHandoffError();
    }
    const response = await request(`${origin}${path}`, {
      method: "POST", mode: "cors", credentials: "include", cache: "no-store",
      redirect: "error", referrerPolicy: "no-referrer", signal,
      headers: { "Content-Type": "application/json" }, body: serialized,
    });
    if (!response.ok || response.redirected ||
      response.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase() !== "application/json") {
      throw new FitnessHandoffError();
    }
    // Never include an error body, URL, or provider detail in the thrown error.
    const reader = response.body?.getReader();
    if (!reader) throw new FitnessHandoffError();
    const chunks: Uint8Array[] = [];
    let length = 0;
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        length += value.byteLength;
        if (length > maxResponseBodyBytes) throw new FitnessHandoffError();
        chunks.push(value);
      }
    } finally {
      void reader.cancel().catch(() => undefined);
      reader.releaseLock();
    }
    const bytes = new Uint8Array(length);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    return JSON.parse(new TextDecoder().decode(bytes)) as unknown;
  });

  try {
    const assertCurrent = async () => {
      if (dependencies.isAttemptCurrent && !await dependencies.isAttemptCurrent()) {
        throw new FitnessHandoffError();
      }
    };
    const returnTo = fitnessReturnPath(candidate);
    const started = await post("/auth/session-handoff", { returnTo });
    if (!exactObject(started, ["ok", "handoffId", "readiness", "returnTo"]) || started.ok !== true ||
      typeof started.handoffId !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(started.handoffId) ||
      !validRuntimeReadiness(started.readiness) || started.returnTo !== returnTo) {
      throw new FitnessHandoffError();
    }
    await assertCurrent();

    // Tokens stay inside this invocation; they never enter PortalSession or React state.
    const pair = await bounded(() => dependencies.readSession());
    if (!validSessionPair(pair)) throw new FitnessHandoffError();
    await assertCurrent();
    const finished = await post("/auth/session-sync", {
      handoffId: started.handoffId, accessToken: pair.accessToken, refreshToken: pair.refreshToken,
    });
    if (!exactObject(finished, ["ok", "returnTo", "session"])) throw new FitnessHandoffError();
    const rotatedSession = finished.session;
    if (finished.ok !== true || finished.returnTo !== returnTo ||
      !validSessionPair(rotatedSession)) throw new FitnessHandoffError();
    await assertCurrent();
    // Local persistence is awaited to completion rather than deadline-raced. A timed-out
    // promise must never continue later and overwrite a sign-out or newer login.
    await dependencies.persistSession(rotatedSession);
    await assertCurrent();
    return `${origin}${returnTo}`;
  } catch {
    throw new FitnessHandoffError();
  }
}
