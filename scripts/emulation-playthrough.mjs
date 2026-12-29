// Emulation playthrough for FawxzzyWeb (Zac standing rule 2026-12-28; manifest docs/emulation-harness.json).
//
//   node scripts/emulation-playthrough.mjs [--device id,id] [--scenario id,id] [--scheme light|dark]
//                                          [--port 4313] [--out test-results/emulation/run] [--no-build]
//
// Serves the static export (out/), then walks every scenario in scripts/emulation-contract.mjs on every device
// preset in both colour schemes. Per page it saves a full-page screenshot and checks: HTTP 200, layout shift
// against the budget, console errors and page errors, horizontal overflow, and any request that leaves the
// local test origin (blocked and counted: test mode never touches a live service). The `/api/projects/*`
// endpoints are answered from a synthetic fixture, so no real board data, account or database is involved.
// A full run (no filters) writes the emulation-receipt.v1 receipt that the Playbook rule `requireReceipt`
// reads (.playbook/emulation-receipt.json, git-ignored). Capture rule: never `networkidle`; a page is ready
// when its own heading and the fonts are in, then two animation frames settle the layout-shift reading.
// Emulation is not a real-device check.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium, devices as playwrightDevices, webkit } from "@playwright/test";
import { readOwnerBoardSnapshot } from "../src/server/projects/owner-board-file.mjs";
import {
  CLS_BUDGET,
  COLOR_SCHEMES,
  DEVICES,
  SCENARIOS,
  syntheticOwnerSnapshot,
} from "./emulation-contract.mjs";
import { writeEmulationReceipt } from "./emulation-receipt.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MANIFEST = "docs/emulation-harness.json";
const knownWebKitMediaControlsError = "Temporal.Duration properties must be finite and of consistent sign";

function parseArgs(argv) {
  const args = { device: null, scenario: null, scheme: null, port: 4313, out: "test-results/emulation/run", build: true };
  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index];
    if (flag === "--no-build") args.build = false;
    else if (["--device", "--scenario", "--scheme", "--port", "--out"].includes(flag)) {
      const value = argv[++index];
      if (!value) throw new Error(`${flag} needs a value`);
      if (flag === "--port") args.port = Number.parseInt(value, 10);
      else if (flag === "--out") args.out = value;
      else args[flag.slice(2)] = value.split(",");
    } else throw new Error(`Unknown flag ${flag}`);
  }
  if (!Number.isInteger(args.port)) throw new Error("--port must be an integer");
  return args;
}

function pick(list, ids, label, key = "id") {
  if (!ids) return list;
  const chosen = list.filter((item) => ids.includes(typeof item === "string" ? item : item[key]));
  if (chosen.length !== ids.length) throw new Error(`Unknown ${label} in ${ids.join(",")}`);
  return chosen;
}

async function waitForServer(child, origin) {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`Static server exited early with code ${child.exitCode}.`);
    try {
      if ((await fetch(`${origin}/healthz.json`)).ok) return;
    } catch {
      // still starting
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error("Static server did not become ready within 30 seconds.");
}

const standaloneInit = () => {
  Object.defineProperty(window.navigator, "standalone", { configurable: true, get: () => true });
  const original = window.matchMedia.bind(window);
  window.matchMedia = (query) =>
    query === "(display-mode: standalone)"
      ? new Proxy(original(query), {
          get(target, key) {
            if (key === "matches") return true;
            const value = Reflect.get(target, key, target);
            return typeof value === "function" ? value.bind(target) : value;
          },
        })
      : original(query);
};

const vitalsInit = () => {
  globalThis.__emulationCls = 0;
  if (PerformanceObserver.supportedEntryTypes.includes("layout-shift")) {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) if (!entry.hadRecentInput) globalThis.__emulationCls += entry.value;
    }).observe({ type: "layout-shift", buffered: true });
  }
};

function contextOptions(device, scheme, webkitDescriptor) {
  const base = device.engine === "webkit" ? webkitDescriptor : {};
  return {
    ...base,
    viewport: { width: device.width, height: device.height },
    deviceScaleFactor: device.dpr,
    isMobile: device.mobile,
    hasTouch: device.touch,
    colorScheme: scheme,
    reducedMotion: "reduce",
  };
}

async function installNetwork(context, origin, ownerSnapshot, stats) {
  await context.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) {
      stats.external.push(`${route.request().method()} ${url.origin}`);
      return route.abort();
    }
    if (url.pathname.startsWith("/api/projects/")) {
      const endpoint = url.pathname.split("/").at(-1);
      return route.fulfill({
        status: 200,
        headers: { "Cache-Control": "private, no-store, max-age=0" },
        json: endpoint === "access" ? { owner: true } : ownerSnapshot,
      });
    }
    return route.continue();
  });
}

async function visit({ context, device, scheme, scenario, origin, outDir, stats }) {
  const page = await context.newPage();
  const problems = [];
  const consoleErrors = [];
  page.on("pageerror", (error) => {
    if (device.engine === "webkit" && error.message === knownWebKitMediaControlsError) return;
    consoleErrors.push(`pageerror: ${error.message}`);
  });
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(`console: ${message.text()}`);
  });
  if (device.engine === "chromium" && device.insets) {
    try {
      const session = await context.newCDPSession(page);
      await session.send("Emulation.setSafeAreaInsetsOverride", { insets: device.insets });
    } catch (error) {
      stats.notes.add(`safe-area override unavailable: ${error.message}`);
    }
  }

  const externalBefore = stats.external.length;
  const response = await page.goto(`${origin}${scenario.path}`, { waitUntil: "load" });
  const status = response?.status() ?? 0;
  if (status !== 200) problems.push(`HTTP ${status}`);
  await page.locator("h1").first().waitFor({ timeout: 20_000 }).catch(() => problems.push("no h1 rendered"));
  if (scenario.ready) {
    await page.locator(scenario.ready).first().waitFor({ timeout: 20_000 }).catch(() => problems.push(`not ready: ${scenario.ready}`));
  }
  await page.evaluate(
    () => document.fonts.ready.then(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))),
  );

  const measured = await page.evaluate(() => ({
    cls: Number((globalThis.__emulationCls ?? 0).toFixed(4)),
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
    standalone: window.matchMedia("(display-mode: standalone)").matches,
    dark: window.matchMedia("(prefers-color-scheme: dark)").matches,
    dpr: window.devicePixelRatio,
    innerWidth: window.innerWidth,
  }));
  if (measured.scrollWidth > measured.clientWidth) problems.push(`horizontal overflow ${measured.scrollWidth}>${measured.clientWidth}`);
  if (measured.cls > CLS_BUDGET) problems.push(`CLS ${measured.cls} over ${CLS_BUDGET}`);
  if (device.standalone && !measured.standalone) problems.push("standalone mode not applied");
  if (measured.dark !== (scheme === "dark")) problems.push("colour scheme not applied");
  if (consoleErrors.length > 0) problems.push(`${consoleErrors.length} console error(s)`);
  const externalAttempts = stats.external.length - externalBefore;
  if (externalAttempts > 0) problems.push(`${externalAttempts} request(s) left the test origin (blocked)`);

  const relative = `${outDir}/${device.id}/${scheme}/${scenario.id}.png`;
  mkdirSync(path.dirname(path.join(repoRoot, relative)), { recursive: true });
  await page.screenshot({ path: path.join(repoRoot, relative), fullPage: true, animations: "disabled", scale: "css" });
  await page.close();
  return {
    device: device.id,
    scheme,
    scenario: scenario.id,
    screenshot: relative,
    cls: measured.cls,
    consoleErrors,
    problems,
    passed: problems.length === 0,
  };
}

async function writeContactSheets(results, outDir, browser) {
  const sheets = [];
  for (const device of [...new Set(results.map((row) => row.device))]) {
    const rows = results.filter((row) => row.device === device);
    const cells = rows
      .map(
        (row) => `<figure><figcaption>${row.scenario} / ${row.scheme}${row.passed ? "" : " / FAIL"}</figcaption><img src="${pathToFileURL(path.join(repoRoot, row.screenshot)).href}"></figure>`,
      )
      .join("");
    const html = `<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:12px;background:#222;color:#ddd;font:12px system-ui}main{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px}figure{margin:0}img{display:block;width:100%;max-height:760px;object-fit:cover;object-position:top;background:#000}figcaption{padding:2px 0}</style><h3 style="margin:0 0 8px">${device}</h3><main>${cells}</main>`;
    const htmlPath = path.join(repoRoot, outDir, `contact-${device}.html`);
    writeFileSync(htmlPath, html);
    const page = await browser.newPage({ viewport: { width: 2400, height: 900 } });
    await page.goto(pathToFileURL(htmlPath).href, { waitUntil: "load" });
    await page.evaluate(() => Promise.all([...document.images].map((img) => img.decode().catch(() => {}))));
    const sheet = `${outDir}/contact-${device}.png`;
    await page.screenshot({ path: path.join(repoRoot, sheet), fullPage: true });
    await page.close();
    sheets.push(sheet);
  }
  return sheets;
}

const args = parseArgs(process.argv.slice(2));
const devices = pick(DEVICES, args.device, "device");
const scenarios = pick(SCENARIOS, args.scenario, "scenario");
const schemes = pick(COLOR_SCHEMES, args.scheme, "scheme");
const fullRun = !args.device && !args.scenario && !args.scheme;
const outDir = args.out.replace(/\\/g, "/").replace(/\/$/u, "");
const origin = `http://127.0.0.1:${args.port}`;

if (!existsSync(path.join(repoRoot, "out", "index.html"))) {
  if (!args.build) throw new Error("out/ is missing; run `npm run build` first (or drop --no-build).");
  console.log("[emulation] out/ is missing: running npm run build");
  const built = spawnSync("npm run build", { cwd: repoRoot, stdio: "inherit", shell: true });
  if (built.status !== 0) throw new Error("npm run build failed");
}

rmSync(path.join(repoRoot, outDir), { recursive: true, force: true });
mkdirSync(path.join(repoRoot, outDir), { recursive: true });

const server = spawn(process.execPath, ["scripts/start-static.mjs", "--host", "127.0.0.1", "--port", String(args.port)], {
  cwd: repoRoot,
  stdio: ["ignore", "pipe", "pipe"],
});
let serverOutput = "";
server.stdout.on("data", (chunk) => { serverOutput += chunk; });
server.stderr.on("data", (chunk) => { serverOutput += chunk; });

const results = [];
const stats = { external: [], notes: new Set() };
const launchers = { chromium, webkit };
const browsers = {};
let sheets = [];
try {
  await waitForServer(server, origin);
  const ownerSnapshot = syntheticOwnerSnapshot(readOwnerBoardSnapshot());
  for (const device of devices) {
    browsers[device.engine] ??= await launchers[device.engine].launch();
    for (const scheme of schemes) {
      const context = await browsers[device.engine].newContext(
        contextOptions(device, scheme, playwrightDevices["iPhone 14"]),
      );
      await context.addInitScript(vitalsInit);
      if (device.standalone) await context.addInitScript(standaloneInit);
      await installNetwork(context, origin, ownerSnapshot, stats);
      for (const scenario of scenarios) {
        const row = await visit({ context, device, scheme, scenario, origin, outDir, stats });
        results.push(row);
        console.log(`[emulation] ${row.passed ? "ok  " : "FAIL"} ${device.id} ${scheme} ${scenario.id} cls=${row.cls}${row.problems.length ? ` :: ${row.problems.join("; ")}` : ""}`);
      }
      await context.close();
    }
  }
  sheets = await writeContactSheets(results, outDir, browsers.chromium ?? (browsers.chromium = await chromium.launch()));
} catch (error) {
  if (serverOutput.trim()) console.error(serverOutput.trim());
  throw error;
} finally {
  for (const browser of Object.values(browsers)) await browser.close().catch(() => {});
  if (server.exitCode === null) server.kill("SIGTERM");
}

const deviceRows = devices.map((device) => ({
  name: device.id,
  category: device.category,
  engine: device.engine,
  passed: results.filter((row) => row.device === device.id).every((row) => row.passed),
}));
const worstCls = Math.max(0, ...results.map((row) => row.cls));
const consoleErrorCount = results.reduce((total, row) => total + row.consoleErrors.length, 0);
const failed = results.filter((row) => !row.passed);

writeFileSync(
  path.join(repoRoot, outDir, "report.json"),
  `${JSON.stringify({ origin, devices: deviceRows, schemes, scenarios: scenarios.map((s) => s.id), pages: results.length, failed: failed.length, worstCls, consoleErrors: consoleErrorCount, externalRequestsBlocked: stats.external, notes: [...stats.notes], contactSheets: sheets, results }, null, 2)}\n`,
);

let exitStatus = failed.length > 0 ? 1 : 0;
if (fullRun) {
  const { receipt, outPath } = writeEmulationReceipt({
    repoRoot,
    manifest: MANIFEST,
    devices: deviceRows,
    scenarios: scenarios.map((scenario) => scenario.id),
    screenshots: results.map((row) => row.screenshot),
    cls: { value: worstCls, budget: CLS_BUDGET },
    consoleErrors: consoleErrorCount,
  });
  console.log(`[emulation] receipt ${path.relative(repoRoot, outPath)} appSha=${receipt.appSha.slice(0, 8)} exitStatus=${receipt.exitStatus}`);
  exitStatus ||= receipt.exitStatus;
} else {
  console.log("[emulation] filtered run: no receipt written (a receipt needs the full device x scenario x scheme matrix)");
}
console.log(`[emulation] ${results.length} pages, ${failed.length} failed, worst CLS ${worstCls}, console errors ${consoleErrorCount}, blocked external requests ${stats.external.length}`);
process.exitCode = exitStatus;
