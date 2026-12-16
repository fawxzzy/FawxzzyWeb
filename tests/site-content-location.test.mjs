import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Owner decision 2026-12-16: the public site names no move-target city. Where a location is shown it is
// exactly "Michigan · Open to remote (US)". Patterns are assembled from parts so this file does not
// contain the banned words itself and is scanned like every other tracked text file.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const j = (...p) => p.join('');
const BANNED = new RegExp(
  [j('san', '[\s_-]*', 'diego'), j('ocean', 'side'), j('carls', 'bad'), j('lake', '[\s_-]*', 'elsin', 'ore'),
    j('north[\s_-]*', 'county'), j('\b', 'S', 'D', '\b'), j('reloc', 'at(?:e|es|ed|ing|ion)\b')].join('|'),
  'iu',
);
// A course-provider credential name, not a location; Zac reviews these hits separately.
const CREDENTIAL = /UC San Diego on Coursera/giu;
const BINARY = /\.(png|jpe?g|gif|webp|ico|woff2?|pdf|zip)$/iu;

const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  .split('\0').filter((f) => f && !BINARY.test(f));

test('the scan sees the repo (a green run is not an empty scan)', () => {
  assert.ok(tracked.includes('src/data/portfolio.ts'));
  assert.ok(tracked.length > 200, `only ${tracked.length} files scanned`);
});

test('no tracked text file names a move-target city or relocation wording', () => {
  const hits = [];
  for (const file of tracked) {
    const lines = readFileSync(path.join(root, file), 'utf8').replace(CREDENTIAL, '').split(/\r?\n/u);
    lines.forEach((line, i) => { if (BANNED.test(line)) hits.push(`${file}:${i + 1}: ${line.slice(0, 120)}`); });
  }
  assert.deepEqual(hits, []);
});

test('the portfolio location is exactly "Michigan · Open to remote (US)"', () => {
  const source = readFileSync(path.join(root, 'src', 'data', 'portfolio.ts'), 'utf8');
  assert.match(source, /portfolioPerson = \{[^}]*location: "Michigan \u00b7 Open to remote \(US\)"/su);
});
