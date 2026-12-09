import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Lint-style guards for three patterns that PR #251 (the Next.js security upgrade) turned up. They read
// source text only; nothing here starts a server or touches the network.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SELF = path.join('tests', 'repo-hygiene.test.mjs');
const SKIP_DIRS = new Set(['node_modules', 'out', '.next', '.git', '.playbook', 'test-results', 'playwright-report', 'visual-baselines']);
const SOURCE = /\.(mjs|cjs|js|ts|tsx)$/u;

function sourceFiles(dir = root, found = []) {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (!SKIP_DIRS.has(entry)) sourceFiles(full, found);
    } else if (SOURCE.test(entry)) {
      found.push(path.relative(root, full));
    }
  }
  return found;
}

const files = sourceFiles().filter((file) => file !== SELF);
const read = (file) => readFileSync(path.join(root, file), 'utf8');

test('the scan sees the repo (a green run is not an empty scan)', () => {
  for (const expected of ['scripts/verify-production-release.mjs', 'playwright.config.ts', 'src/app/error.tsx',
    'tests/e2e/owner-projects.spec.ts']) assert.ok(files.includes(path.normalize(expected)), expected);
  assert.ok(files.length > 100, `only ${files.length} source files scanned`);
});

// (a) Deep imports into next/dist reach into build internals (compiled copies, private modules) that move
// between patch releases. The only admitted one is the CLI entry the wrapper spawns.
const DEEP_NEXT_IMPORT = /(?:\bfrom\s*|\bimport\s*\(\s*|\brequire(?:\.resolve)?\s*\(\s*|\bimport\s+)['"`](next\/dist\/[^'"`]*)['"`]/gu;
const ADMITTED_DEEP_IMPORTS = new Map([[path.join('scripts', 'next-cli.mjs'), new Set(['next/dist/bin/next'])]]);

test('no source file deep-imports next/dist/** beyond the admitted CLI entry', () => {
  const offenders = [];
  for (const file of files) {
    for (const match of read(file).matchAll(DEEP_NEXT_IMPORT)) {
      if (!ADMITTED_DEEP_IMPORTS.get(file)?.has(match[1])) offenders.push(`${file}: ${match[1]}`);
    }
  }
  assert.deepEqual(offenders, []);
  assert.ok(read('scripts/next-cli.mjs').includes('next/dist/bin/next'), 'the admitted entry still exists (drop it from the list when it goes)');
});

test('the deep-import pattern catches every import form', () => {
  for (const line of [
    "import x from 'next/dist/compiled/node-html-parser/index.js';",
    'import("next/dist/server/next.js")',
    "const y = require('next/dist/compiled/a')",
    "const z = require.resolve('next/dist/bin/next')",
    "import 'next/dist/foo';",
  ]) assert.equal([...line.matchAll(DEEP_NEXT_IMPORT)].length, 1, line);
  assert.equal([...`import next from 'next'; import { x } from 'next/server';`.matchAll(DEEP_NEXT_IMPORT)].length, 0);
});

test('the release verifier uses its own pinned node-html-parser, not the copy vendored in Next', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.match(pkg.devDependencies?.['node-html-parser'] ?? '', /^\d+\.\d+\.\d+$/u, 'exact devDependency pin');
  assert.equal(pkg.dependencies?.['node-html-parser'], undefined, 'a release-script tool does not ship to the runner image');
  const lock = JSON.parse(read('package-lock.json'));
  assert.equal(lock.packages['node_modules/node-html-parser']?.version, pkg.devDependencies['node-html-parser']);
  assert.match(read('scripts/verify-production-release.mjs'), /^import htmlParser from 'node-html-parser';$/mu);
});

// (b) <main id="main-content">, the primary nav, the footer and the ambient background are rendered by the
// crash and not-found screens too, so a test that only asserts them cannot tell a crashed page from a good one.
const e2eSpecs = files.filter((file) => file.startsWith(path.join('tests', 'e2e') + path.sep) && file.endsWith('.spec.ts'));

test('no e2e spec uses a shared element as its only proof that a page rendered', () => {
  const offenders = [];
  for (const file of e2eSpecs) {
    const lines = read(file).split(/\r?\n/u);
    lines.forEach((line, index) => {
      const at = `${file}:${index + 1}`;
      // <main> alone is not the page.
      if (/getByRole\(["']main["']\)\)\.toBeVisible\(\)/u.test(line)) offenders.push(`${at} getByRole("main") visible`);
      // main#main-content visible needs the crash screen ruled out within the three lines above.
      if (/locator\(["']main#main-content["']\)\)\.toBeVisible\(\)/u.test(line)
        && !lines.slice(Math.max(0, index - 3), index).some((above) => above.includes('data-auth-surface="crash"'))) {
        offenders.push(`${at} main#main-content visible without a crash-screen check`);
      }
      // The Apps nav link visible as a one-line "the page rendered" signal.
      if (/getByRole\(["']navigation["'], \{ name: ["']Primary["'] \}\)\.getByRole\(["']link["'], \{ name: ["']Apps["'], exact: true \}\)\)\.toBeVisible\(\)/u.test(line)) {
        const above = lines.slice(Math.max(0, index - 2), index).join('\n');
        if (!/heading\(|getByRole\(["']heading["']/u.test(above) && !/catalogHeading\(/u.test(above)) offenders.push(`${at} Apps nav link as the only page proof`);
      }
    });
  }
  assert.deepEqual(offenders, []);
});

test('the e2e shared-element guard flags the patterns it names', () => {
  const nav = 'await expect(page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Apps", exact: true })).toBeVisible();';
  assert.match(nav, /getByRole\(["']navigation["'], \{ name: ["']Primary["'] \}\)\.getByRole\(["']link["'], \{ name: ["']Apps["'], exact: true \}\)\)\.toBeVisible\(\)/u);
  assert.match('await expect(page.getByRole("main")).toBeVisible();', /getByRole\(["']main["']\)\)\.toBeVisible\(\)/u);
});

// (c) The e2e server runs on the port FAWXZZYWEB_TEST_PORT picks (3210 by default, 4312 as the second slot;
// the app's local-test origin allowlist admits only those). A spec that navigates, fetches or sets a cookie
// against a literal 3210 breaks the moment a second copy runs on 4312, so it must use baseURL. Origin
// constants fed to pure functions (classifyRuntimeOrigin and friends) are not servers and stay as they are.
const SERVER_CALL = /\.goto\(|\.fetch\(|addCookies\(|\.get\(|\.post\(|\burl:|waitForURL\(/u;
const LITERAL_TEST_PORT = /(?:127\.0\.0\.1|localhost):3210/u;

test('no e2e spec points a browser call at a hard-coded server port', () => {
  const offenders = [];
  for (const file of e2eSpecs) {
    read(file).split(/\r?\n/u).forEach((line, index) => {
      if (LITERAL_TEST_PORT.test(line) && SERVER_CALL.test(line)) offenders.push(`${file}:${index + 1}`);
    });
  }
  assert.deepEqual(offenders, []);
  assert.match(read('playwright.config.ts'), /outputDir: `test-results\/port-\$\{testPort\}`/u, 'copies on two ports write separate output');
});

test('the hard-coded port guard flags the owner-projects pattern', () => {
  for (const line of [
    'const response = await route.fetch({ url: `http://127.0.0.1:3210${url.pathname}` });',
    'await other.addCookies([{ name: HINT, value: "1", url: "http://127.0.0.1:3210" }]);',
  ]) assert.ok(LITERAL_TEST_PORT.test(line) && SERVER_CALL.test(line), line);
  assert.ok(!(LITERAL_TEST_PORT.test('expect(classifyRuntimeOrigin("http://127.0.0.1:3210")).toBe("local-test");') && SERVER_CALL.test('expect(classifyRuntimeOrigin("http://127.0.0.1:3210")).toBe("local-test");')));
});
