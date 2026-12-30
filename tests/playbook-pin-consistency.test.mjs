import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// The Playbook release pin must agree everywhere it is written:
//   scripts/playbook-runtime.mjs        DEFAULT_PLAYBOOK_VERSION, DEFAULT_OFFICIAL_FALLBACK_SPEC (derived from the version),
//                                       DEFAULT_OFFICIAL_FALLBACK_SHA256
//   tests/playbook-runtime.test.mjs     the assert.equal lines that restate the same three values (repin.cjs "runtime-test")
//   .github/workflows/*.yml             must run the pin through the runtime script; Web carries NO workflow env pin today
//                                       (repin-targets.json), but if one is added it is compared too, and a workflow that
//                                       overrides the pin with a different spec/sha/version fails here.
// A pin changed in only one place makes local verify and CI validate different Playbook builds (weekly digest, 2026-12-29).
// This test holds no pin literal, so a re-pin (repin.cjs edits the runtime script and the runtime test) never edits it.
// PLAYBOOK_PIN_ROOT points it at another checkout so a mutation proof can run on a scratch copy.

// COPIERS: change only these constants.
const RUNTIME_SCRIPT = ['scripts', 'playbook-runtime.mjs'];
const RUNTIME_TEST = ['tests', 'playbook-runtime.test.mjs'];
const WORKFLOW_DIR = ['.github', 'workflows'];

const root = process.env.PLAYBOOK_PIN_ROOT ?? path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const runtimeName = RUNTIME_SCRIPT.join('/');
const runtime = await import(pathToFileURL(path.resolve(root, ...RUNTIME_SCRIPT)).href);
const { DEFAULT_PLAYBOOK_VERSION: version, DEFAULT_OFFICIAL_FALLBACK_SPEC: spec, DEFAULT_OFFICIAL_FALLBACK_SHA256: sha } = runtime;

const read = (...parts) => readFileSync(path.resolve(root, ...parts), 'utf8');
const lineOf = (text, index) => text.slice(0, index).split('\n').length;

test('the runtime script itself is well formed', () => {
  assert.match(version, /^\d+\.\d+\.\d+$/, `${runtimeName} DEFAULT_PLAYBOOK_VERSION = ${version}`);
  assert.match(sha, /^[0-9a-f]{64}$/, `${runtimeName} DEFAULT_OFFICIAL_FALLBACK_SHA256 = ${sha}`);
  assert.equal(
    spec,
    `https://github.com/fawxzzy/playbook/releases/download/v${version}/playbook-cli-${version}.tgz`,
    `${runtimeName} URL ${spec} does not follow version ${version}`
  );
});

// Version, URL and sha256 restated in the runtime test (assert.equal(NAME, 'literal') lines).
const testText = read(...RUNTIME_TEST);
const testName = RUNTIME_TEST.join('/');
const restated = (constName) => {
  const match = new RegExp(`assert\\.equal\\(\\s*${constName}\\s*,\\s*'([^']*)'`, 'u').exec(testText);
  return match ? { value: match[1], line: lineOf(testText, match.index) } : null;
};

for (const [label, constName, expected] of [
  ['version', 'DEFAULT_PLAYBOOK_VERSION', version],
  ['URL', 'DEFAULT_OFFICIAL_FALLBACK_SPEC', spec],
  ['sha256', 'DEFAULT_OFFICIAL_FALLBACK_SHA256', sha]
]) {
  test(`${testName} restates the same ${label} as ${runtimeName}`, () => {
    const pin = restated(constName);
    assert.ok(pin, `${testName} has no assert.equal(${constName}, '...') line, so the ${label} pin is unchecked there`);
    assert.equal(pin.value, expected, `${testName}:${pin.line} ${constName} = ${pin.value} but ${runtimeName} says ${expected}`);
  });
}

// Workflows: must acquire/run the pin through the runtime script, and any env pin must equal the runtime script's.
const workflowDir = path.resolve(root, ...WORKFLOW_DIR);
const workflows = readdirSync(workflowDir)
  .filter((file) => /\.ya?ml$/u.test(file))
  .sort()
  .map((file) => ({ file: `${WORKFLOW_DIR.join('/')}/${file}`, text: readFileSync(path.resolve(workflowDir, file), 'utf8') }));

const envPins = (name) =>
  workflows.flatMap(({ file, text }) =>
    [...text.matchAll(new RegExp(`^[ \\t]+${name}:[ \\t]*(\\S+)[ \\t]*$`, 'gmu'))].map((m) => ({
      where: `${file}:${lineOf(text, m.index)}`,
      value: m[1].replace(/^['"]|['"]$/gu, '')
    }))
  );

test('a CI workflow runs the pin through the runtime script (no vacuous pass)', () => {
  const users = workflows.filter(({ text }) => text.includes('playbook-runtime.mjs') || /npm run playbook:(install|verify)/u.test(text));
  assert.ok(users.length > 0, `no workflow in ${WORKFLOW_DIR.join('/')} runs ${runtimeName}; version ${version} would be unchecked in CI`);
  const pkg = JSON.parse(read('package.json'));
  for (const script of ['playbook:install', 'playbook:verify']) {
    assert.ok(String(pkg.scripts?.[script] ?? '').includes(runtimeName), `package.json script ${script} does not call ${runtimeName}`);
  }
});

test('any workflow env pin for the fallback URL equals the runtime script URL', () => {
  for (const pin of envPins('PLAYBOOK_OFFICIAL_FALLBACK_SPEC')) {
    assert.equal(pin.value, spec, `${pin.where} PLAYBOOK_OFFICIAL_FALLBACK_SPEC = ${pin.value} but ${runtimeName} gives ${spec}`);
  }
});

test('any workflow env pin for the sha256 equals the runtime script sha256', () => {
  for (const pin of envPins('PLAYBOOK_OFFICIAL_FALLBACK_SHA256')) {
    assert.equal(pin.value, sha, `${pin.where} PLAYBOOK_OFFICIAL_FALLBACK_SHA256 = ${pin.value} but ${runtimeName} says ${sha}`);
  }
});

test('any workflow package-spec override carries the runtime script version', () => {
  for (const pin of envPins('PLAYBOOK_PACKAGE_SPEC')) {
    assert.ok(pin.value.endsWith(`@${version}`), `${pin.where} PLAYBOOK_PACKAGE_SPEC = ${pin.value} but ${runtimeName} DEFAULT_PLAYBOOK_VERSION = ${version}`);
  }
});
