import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Owner decision 2026-12-16: the public site names no move-target city and says nothing about moving.
// Owner pick 2026-12-29: no personal location line at all (the bio home and the About hero show none;
// About keeps each role's own work location). Patterns are assembled from parts so this file does not
// contain the banned words itself and is scanned like every other tracked text file. Regex parts are
// String.raw: in a plain string '\s' loses its backslash and '\b' becomes a backspace character, which
// left five of the seven patterns missing the forms they name until 2026-12-29.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const j = (...p) => p.join('');
const r = String.raw;
const BANNED = new RegExp(
  [j('san', r`[\s_-]*`, 'diego'), j('ocean', 'side'), j('carls', 'bad'), j('lake', r`[\s_-]*`, 'elsin', 'ore'),
    j(r`north[\s_-]*`, 'county'), j(r`\b`, 'S', 'D', r`\b`), j('reloc', r`at(?:e|es|ed|ing|ion)\b`)].join('|'),
  'iu',
);
// A course-provider credential name, not a location; Zac reviews these hits separately.
const CREDENTIAL = /UC San Diego on Coursera/giu;
const BINARY = /\.(png|jpe?g|gif|webp|ico|woff2?|pdf|zip|mp4|webm)$/iu;

// A NUL byte marks a binary file whatever its extension (the app trailers were read as text before).
const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  .split('\0').filter((f) => f && !BINARY.test(f))
  .map((file) => ({ file, bytes: readFileSync(path.join(root, file)) }))
  .filter(({ bytes }) => !bytes.includes(0));

test('the scan sees the repo (a green run is not an empty scan)', () => {
  assert.ok(tracked.some(({ file }) => file === 'src/data/portfolio.ts'));
  assert.ok(tracked.length > 200, `only ${tracked.length} files scanned`);
});

test('the banned patterns catch every form they name (a guard that cannot fire proves nothing)', () => {
  for (const probe of [j('San', ' ', 'Diego'), j('san', '-', 'diego'), j('Ocean', 'side'), j('Carls', 'bad'),
    j('Lake', ' ', 'Elsin', 'ore'), j('North', ' ', 'County'), j('moving to ', 'S', 'D'), j('Reloc', 'ating'),
    j('open to reloc', 'ation'), j('reloc', 'ated')]) {
    assert.match(probe, BANNED, `the scan catches ${JSON.stringify(probe)}`);
  }
  for (const safe of ['SDKs and APIs', 'Vicksburg, Mississippi campus', 'located in the footer', 'allocation']) {
    assert.doesNotMatch(safe, BANNED, `the scan leaves ${JSON.stringify(safe)} alone`);
  }
  assert.doesNotMatch(j('UC ', 'San', ' Diego on Coursera').replace(CREDENTIAL, ''), BANNED);
});

test('no tracked text file names a move-target city or talks about moving', () => {
  const hits = [];
  for (const { file, bytes } of tracked) {
    const lines = bytes.toString('utf8').replace(CREDENTIAL, '').split(/\r?\n/u);
    lines.forEach((line, i) => { if (BANNED.test(line)) hits.push(`${file}:${i + 1}: ${line.slice(0, 120)}`); });
  }
  assert.deepEqual(hits, []);
});

test('no personal location line is published (owner pick 2026-12-29)', () => {
  const portfolio = readFileSync(path.join(root, 'src', 'data', 'portfolio.ts'), 'utf8');
  const person = portfolio.match(/export const portfolioPerson = \{([^}]*)\}/su);
  assert.ok(person, 'portfolioPerson is declared in src/data/portfolio.ts');
  assert.doesNotMatch(person[1], /\blocation\s*:/u, 'portfolioPerson has no location field');
  for (const file of ['src/data/portfolio.ts', 'src/app/page.tsx', 'src/app/about/page.tsx',
    'src/components/carbon/home.tsx', 'src/components/carbon/about.tsx', 'src/components/carbon/chrome.tsx']) {
    const source = readFileSync(path.join(root, ...file.split('/')), 'utf8');
    assert.doesNotMatch(source, /open to remote/iu, `${file} carries no "Open to remote" line`);
    assert.doesNotMatch(source, /portfolioPerson\.location/u, `${file} renders no personal location`);
  }
});
