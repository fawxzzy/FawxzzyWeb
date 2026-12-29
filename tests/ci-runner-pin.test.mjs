import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Guard for the "floating runner image" class (run 48458813870): ubuntu-latest moved to 26.04, where
// `playwright install-deps` could not locate its apt packages and the composite setup action failed with
// exit 100. Any workflow job that installs Playwright browsers or apt packages, directly or through the
// setup action with `browsers: "true"`, must run on an exact ubuntu-NN.NN image. The scan reads workflow
// text only (no YAML dependency, no network).
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const workflowDir = path.join(root, '.github', 'workflows');
const PINNED = /^ubuntu-\d{2}\.\d{2}$/u;
const SYSTEM_INSTALL = /\b(playwright\s+install(-deps)?|apt(-get)?\s+install)\b/u;

// Splits a workflow into jobs by indentation (jobs: / two-space job id / four-space keys), which is the
// shape every workflow in this repo uses.
export function splitJobs(text) {
  const lines = text.replace(/\r\n/gu, '\n').split('\n');
  const start = lines.findIndex((line) => /^jobs:\s*$/u.test(line));
  if (start === -1) return [];
  const jobs = [];
  let current = null;
  for (const line of lines.slice(start + 1)) {
    if (/^\S/u.test(line)) break;
    const header = /^ {2}([A-Za-z0-9_-]+):\s*$/u.exec(line);
    if (header) {
      current = { id: header[1], lines: [] };
      jobs.push(current);
    } else if (current) {
      current.lines.push(line);
    }
  }
  return jobs;
}

const stripComment = (value) => value.replace(/\s+#.*$/u, '').trim().replace(/^["']|["']$/gu, '');

export function analyzeJob(job) {
  const body = job.lines.join('\n');
  const runsOnLine = job.lines.find((line) => /^ {4}runs-on:/u.test(line));
  const runsOn = runsOnLine ? stripComment(runsOnLine.replace(/^ {4}runs-on:/u, '')) : null;
  const usesBrowserSetup = /uses:\s*\.\/\.github\/actions\/setup\s*\n\s+with:\s*\n(?:\s+[A-Za-z-]+:.*\n)*?\s+browsers:\s*["']?true["']?\s*(?:\n|$)/u.test(`${body}\n`);
  // Only `run:` content counts for direct installs; comments and names are ignored.
  const installsDirectly = job.lines.some((line) => !/^\s*#/u.test(line) && SYSTEM_INSTALL.test(line));
  return { id: job.id, runsOn, needsPin: usesBrowserSetup || installsDirectly, usesBrowserSetup, installsDirectly };
}

export function findViolations(text, file = 'workflow') {
  return splitJobs(text)
    .map(analyzeJob)
    .filter((job) => job.needsPin && !(job.runsOn && PINNED.test(job.runsOn)))
    .map((job) => `${file}: job "${job.id}" installs browsers/system packages but runs-on is ${job.runsOn ?? 'missing'} (pin an exact ubuntu-NN.NN image)`);
}

const workflowFiles = readdirSync(workflowDir).filter((file) => /\.ya?ml$/u.test(file));
const read = (file) => readFileSync(path.join(workflowDir, file), 'utf8');

test('the scan sees the real workflows and finds the browser jobs (a green run is not an empty scan)', () => {
  assert.ok(workflowFiles.includes('ci.yml'));
  const jobs = splitJobs(read('ci.yml')).map(analyzeJob);
  const browserJobs = jobs.filter((job) => job.needsPin).map((job) => job.id).sort();
  assert.deepEqual(browserJobs, ['e2e', 'playbook-verify', 'static-checks', 'visual-evidence']);
});

test('every job that installs Playwright browsers or apt packages is pinned to an exact ubuntu image', () => {
  const violations = workflowFiles.flatMap((file) => findViolations(read(file), file));
  assert.deepEqual(violations, []);
});

test('the composite setup action is the only place that installs Playwright system packages', () => {
  const action = readFileSync(path.join(root, '.github', 'actions', 'setup', 'action.yml'), 'utf8');
  assert.match(action, /playwright install --with-deps chromium webkit/u);
  assert.match(action, /playwright install-deps chromium webkit/u);
  // Browser builds are per distro release; a cache saved on one image must not be restored on another
  // (webkit from ubuntu-26.04 cannot load libicudata.so.78 on ubuntu-24.04).
  const cacheKey = /key:\s*(playwright-[^\n]+)/u.exec(action)?.[1] ?? '';
  assert.match(cacheKey, /steps\.pw\.outputs\.os/u, 'the Playwright cache key must include the runner OS release');
  assert.match(action, /os-release/u);
  for (const file of workflowFiles) {
    const direct = splitJobs(read(file)).map(analyzeJob).filter((job) => job.installsDirectly);
    assert.deepEqual(direct.map((job) => job.id), [], `${file} installs system packages outside the setup action; pin and cover it here`);
  }
});

test('fixture: ubuntu-latest with the browsers setup action is flagged', () => {
  const bad = `name: X
jobs:
  e2e:
    name: E2E
    runs-on: ubuntu-latest
    steps:
      - name: Setup
        uses: ./.github/actions/setup
        with:
          browsers: "true"
`;
  assert.equal(findViolations(bad, 'bad.yml').length, 1);
});

test('fixture: direct playwright install / apt-get on an unpinned or missing runner is flagged', () => {
  const direct = `jobs:
  a:
    runs-on: ubuntu-22.04-latest
    steps:
      - run: npx playwright install --with-deps chromium
  b:
    runs-on: \${{ matrix.os }}
    steps:
      - run: sudo apt-get install -y fonts-unifont
  c:
    steps:
      - run: npx playwright install-deps
`;
  assert.equal(findViolations(direct, 'direct.yml').length, 3);
});

test('fixture: pinned browser jobs and unpinned non-browser jobs pass', () => {
  const ok = `jobs:
  e2e:
    # Pinned: reason
    runs-on: ubuntu-24.04
    steps:
      - uses: ./.github/actions/setup
        with:
          browsers: "true"
  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: ./.github/actions/setup
        with:
          browsers: "false"
      - run: npm run lint
`;
  assert.deepEqual(findViolations(ok, 'ok.yml'), []);
});
