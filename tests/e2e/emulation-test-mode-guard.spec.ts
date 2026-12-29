import { expect, test } from "@playwright/test";
import { classifyRuntimeOrigin, isLocalAuthTestOrigin } from "../../src/config/account";
import { resolvePortalAuthAdapter } from "../../src/lib/auth/browser-adapter";

// Production guard of the emulation harness (docs/emulation-harness.json `testMode.productionGuard`):
// the `?auth_test=<scenario>` test mode must only ever work on a local test origin. On every real origin the
// query is ignored, so it can neither reach the fixture adapter nor grant a session, an account or an owner view.
// The dependencies are injected, so nothing here creates a Supabase client or touches the network.
const noLiveServices = {
  createLiveAdapter: () => {
    throw new Error("a live adapter must not be created by this guard test");
  },
  readPublicConfig: () => null,
};

const realOrigins = [
  "https://account.fawxzzy.com",
  "https://fawxzzy.com",
  "https://www.fawxzzy.com",
  "https://fawxzzyweb-example.vercel.app",
  "https://account.fawxzzy.com.evil.test",
  "https://fitness.fawxzzy.com",
  "https://mazer.fawxzzy.com",
];

test("test mode is inert on every real origin, whatever the scenario", () => {
  for (const origin of realOrigins) {
    expect(isLocalAuthTestOrigin(origin), origin).toBe(false);
    for (const scenario of ["success", "session", "oauth-auto", "delete-support", "mazer-name"]) {
      const resolution = resolvePortalAuthAdapter({ origin, search: `?auth_test=${scenario}` }, noLiveServices);
      expect(resolution.status, `${origin} ?auth_test=${scenario}`).toBe("setup-pending");
    }
  }
});

test("test mode works on the local test origins the harness serves", () => {
  for (const origin of ["http://127.0.0.1:3210", "http://127.0.0.1:4312", "http://127.0.0.1:4313", "http://localhost:4313"]) {
    expect(classifyRuntimeOrigin(origin), origin).toBe("local-test");
    expect(resolvePortalAuthAdapter({ origin, search: "?auth_test=session" }, noLiveServices).status, origin).toBe("ready");
  }
  // An unknown scenario name is never accepted, even locally: it falls through to the (unconfigured) live path.
  expect(resolvePortalAuthAdapter({ origin: "http://127.0.0.1:4313", search: "?auth_test=not-a-scenario" }, noLiveServices).status).toBe(
    "setup-pending",
  );
});
