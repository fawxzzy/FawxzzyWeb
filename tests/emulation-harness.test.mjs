import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { validateFourBoardSnapshot } from "../src/data/project-board-adapter.mjs";
import { readOwnerBoardSnapshot } from "../src/server/projects/owner-board-file.mjs";
import {
  CLS_BUDGET,
  COLOR_SCHEMES,
  DEVICE_CATEGORIES,
  DEVICES,
  SCENARIOS,
  syntheticOwnerSnapshot,
} from "../scripts/emulation-contract.mjs";
import { buildEmulationReceipt, writeEmulationReceipt } from "../scripts/emulation-receipt.mjs";

// Keeps the emulation harness honest (docs/emulation-harness.json, scripts/emulation-playthrough.mjs): the
// manifest, the device/scenario contract and the account adapter's test-mode gate cannot drift apart. The
// behavioural production guard (test mode inert on every real origin) is tests/e2e/emulation-test-mode-guard.spec.ts.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (relative) => readFileSync(path.join(root, relative), "utf8");
const manifest = JSON.parse(read("docs/emulation-harness.json"));

test("manifest paths exist and the device list matches the contract presets", () => {
  for (const relative of [
    manifest.testMode.productionGuard,
    manifest.stateJump.index,
    manifest.mockServer.path,
    manifest.devicePresets,
    manifest.playthrough.script,
  ]) {
    assert.ok(existsSync(path.join(root, relative)), `${relative} must exist`);
  }
  assert.equal(manifest.testMode.grantsRealEffects, false);
  assert.equal(manifest.mockServer.writesLive, false);
  assert.deepEqual(
    manifest.devices.map(({ name, category }) => [name, category]),
    DEVICES.map(({ id, category }) => [id, category]),
    "manifest devices must list exactly the contract presets",
  );
  for (const check of ["layout-shift", "console-errors"]) assert.ok(manifest.playthrough.checks.includes(check));
  assert.ok(manifest.playthrough.saves.includes("screenshots"));
});

test("devices cover all seven categories; webkit and standalone really are webkit and standalone", () => {
  assert.deepEqual([...new Set(DEVICES.map((device) => device.category))].sort(), [...DEVICE_CATEGORIES].sort());
  assert.equal(new Set(DEVICES.map((device) => device.id)).size, DEVICES.length);
  assert.ok(DEVICES.filter((d) => d.category === "safari-webkit").every((d) => d.engine === "webkit"));
  assert.ok(DEVICES.filter((d) => d.category === "standalone").every((d) => d.standalone === true));
  assert.ok(DEVICES.some((d) => d.width <= 375), "a small phone width is required");
  assert.ok(DEVICES.some((d) => d.width >= 1280), "a desktop width is required");
  assert.deepEqual(COLOR_SCHEMES, ["light", "dark"]);
  assert.ok(CLS_BUDGET > 0 && CLS_BUDGET <= 0.1);
});

test("every state-jump scenario names a test state the account adapter really accepts", () => {
  const adapter = read("src/lib/auth/browser-adapter.ts");
  const start = adapter.indexOf("export function resolvePortalAuthAdapter");
  const gate = adapter.slice(start, adapter.indexOf("if (!isLiveAccountAdapterOrigin", start));
  const accepted = new Set([...gate.matchAll(/^\s+"([a-z-]+)",$/gmu)].map((match) => match[1]));
  assert.ok(accepted.size > 20, "the accepted auth_test list was not found");
  // The gate must stay a conjunction with the local-origin check: a scenario alone never selects test mode.
  assert.match(gate, /\]\.includes\(scenario\)\s*&&\s*isLocalAuthTestOrigin\(location\.origin\)/u);
  assert.equal(new Set(SCENARIOS.map((scenario) => scenario.id)).size, SCENARIOS.length);
  for (const scenario of SCENARIOS) {
    const url = new URL(scenario.path, "http://127.0.0.1");
    assert.equal(url.searchParams.get("auth_test"), scenario.testState, `${scenario.id} path and testState must agree`);
    if (scenario.testState) assert.ok(accepted.has(scenario.testState), `${scenario.id}: unknown auth_test ${scenario.testState}`);
  }
  assert.ok(SCENARIOS.some((s) => s.path.startsWith("/account")), "account portal must be covered");
  assert.ok(SCENARIOS.some((s) => s.path.startsWith("/projects")), "boards/projects must be covered");
});

test("the projects fixture is synthetic, valid for the real board adapter, and carries no real card text", () => {
  const real = readOwnerBoardSnapshot();
  const fixture = syntheticOwnerSnapshot(real);
  validateFourBoardSnapshot(fixture);
  const realText = new Set(real.boards.flatMap((board) => board.cards.flatMap((card) => [card.title, card.summary])));
  for (const board of fixture.boards) {
    assert.ok(board.cards.length > 0);
    for (const card of board.cards) {
      assert.match(card.title, /^Sample card \d+\.\d+$/u);
      assert.ok(!realText.has(card.title) && !realText.has(card.summary));
    }
  }
});

function receiptInput(dir, overrides = {}) {
  mkdirSync(path.join(dir, "shots"), { recursive: true });
  writeFileSync(path.join(dir, "shots", "a.png"), "png-bytes");
  return {
    repoRoot: dir,
    appSha: "a".repeat(40),
    manifest: "docs/emulation-harness.json",
    devices: DEVICES.map(({ id, category, engine }) => ({ name: id, category, engine, passed: true })),
    scenarios: SCENARIOS.map((scenario) => scenario.id),
    screenshots: ["shots/a.png"],
    cls: { value: 0, budget: CLS_BUDGET },
    consoleErrors: 0,
    ...overrides,
  };
}

test("the receipt is green for a clean run and red when a device, CLS or console check fails", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "emulation-receipt-"));
  const clean = buildEmulationReceipt(receiptInput(dir));
  assert.equal(clean.exitStatus, 0);
  assert.equal(clean.schema, "emulation-receipt.v1");
  assert.equal(clean.screenshots[0].path, "shots/a.png");

  const failedDevice = receiptInput(dir);
  failedDevice.devices[0].passed = false;
  assert.equal(buildEmulationReceipt(failedDevice).exitStatus, 1);
  assert.equal(buildEmulationReceipt(receiptInput(dir, { cls: { value: 0.4, budget: CLS_BUDGET } })).exitStatus, 1);
  assert.equal(buildEmulationReceipt(receiptInput(dir, { consoleErrors: 2 })).exitStatus, 1);

  const written = writeEmulationReceipt(receiptInput(dir, { outPath: "out/receipt.json" }));
  assert.ok(existsSync(written.outPath));
  assert.throws(() => buildEmulationReceipt(receiptInput(dir, { screenshots: ["shots/missing.png"] })), /does not exist/u);
});
