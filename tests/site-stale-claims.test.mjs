import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { authThemes } from '../supabase/functions/_shared/auth-theme.mjs';
import { planMessages } from '../supabase/functions/auth-send-email/plan.mjs';

// Owner polish pass 2026-12-31: the public pages, their metadata and the auth emails must not
// carry stale product claims. Three apps are live (Fawxzzy Fitness, Mazer, Fawxzzy Finance), the
// Fitness app is named "Fawxzzy Fitness", About has no Michigan line and the Home hero has no
// serial-number decoration. Patterns are assembled from parts so this file is not its own hit.
// Rendered checks live in tests/e2e/portfolio.spec.ts (Home, About, meta description).
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => readFileSync(path.join(root, ...file.split('/')), 'utf8');
const j = (...p) => p.join('');

export const STALE = [
  [new RegExp(j('bills app ', 'on the way'), 'iu'), 'Finance is live, not on the way'],
  [new RegExp(j(String.raw`\b(four|4)\s+(personal\s+)?`, '(products|apps)'), 'iu'), 'three apps, not four'],
  [new RegExp(j('Lans', 'ing'), 'u'), 'no Michigan work-location line'],
  [new RegExp(j('Mich', 'igan'), 'iu'), 'no Michigan line'],
  [new RegExp(j('FX-', 'CB'), 'u'), 'Home serial decoration removed'],
  [new RegExp(j('SN ', '0421'), 'u'), 'Home serial decoration removed'],
];

// The files that make up the Home, About and Apps pages and their metadata.
const PUBLIC_SOURCES = [
  'src/data/portfolio.ts', 'src/data/apps.ts', 'src/app/page.tsx', 'src/app/about/page.tsx',
  'src/app/apps/page.tsx', 'src/app/layout.tsx', 'src/components/carbon/home.tsx',
  'src/components/carbon/about.tsx', 'src/components/carbon/apps.tsx', 'src/components/carbon/chrome.tsx',
];

test('the stale-claim patterns fire on every form they name (a guard that cannot fire proves nothing)', () => {
  const probes = [j('a bills app ', 'on the way'), j('runs four personal ', 'products'), j('4 ', 'apps'),
    j('Lans', 'ing, Mich', 'igan | Hybrid'), j('FX-', 'CB / 01'), j('SN ', '0421-F')];
  for (const probe of probes) assert.ok(STALE.some(([re]) => re.test(probe)), `caught: ${probe}`);
  for (const safe of ['three personal apps', 'a bills app', 'four policies', 'Fawxzzy Fitness']) {
    assert.ok(!STALE.some(([re]) => re.test(safe)), `left alone: ${safe}`);
  }
});

test('Home, About, Apps sources and their metadata carry no stale product claim', () => {
  const hits = [];
  for (const file of PUBLIC_SOURCES) {
    read(file).split(/\r?\n/u).forEach((line, i) => {
      for (const [re, why] of STALE) if (re.test(line)) hits.push(`${file}:${i + 1} (${why}): ${line.trim().slice(0, 100)}`);
    });
  }
  assert.deepEqual(hits, []);
});

test('the app catalog names the Fitness app Fawxzzy Fitness in its visible text and alt text', () => {
  const bare = read('src/data/apps.ts').split(/\r?\n/u)
    .filter((line) => /^\s*(alt|summary|description|title):|opens /u.test(line)
      && /(?<!Fawxzzy )\bFitness\b/u.test(line.replace(/Health & Fitness/u, '')));
  assert.deepEqual(bare, []);
});

test('the Home hero renders no serial decoration (owner 2026-12-31)', () => {
  assert.doesNotMatch(read('src/components/carbon/home.tsx'), /cb-hero__serial/u);
  assert.doesNotMatch(read('src/components/carbon/carbon.css'), /cb-hero__serial/u);
});

test('every auth email for every app names Fawxzzy Fitness, never a bare "Fitness", and no stale claim', () => {
  let checked = 0;
  const types = ['signup', 'recovery', 'magiclink', 'invite', 'email_change', 'reauthentication', 'password_changed_notification'];
  for (const app of Object.keys(authThemes)) {
    const redirect = `https://account.fawxzzy.com/auth/confirm?app=${app}`;
    for (const type of types) {
      const payload = {
        user: { id: '00000000-0000-4000-8000-000000000000', email: 'p@example.test', new_email: 'n@example.test' },
        email_data: { token: '123456', token_hash: 'h', token_new: '654321', token_hash_new: 'hn', redirect_to: redirect,
          email_action_type: type, site_url: 'https://account.fawxzzy.com' },
      };
      let messages;
      try { messages = planMessages(payload, { supabaseUrl: 'https://dummyref.supabase.co' }); } catch { continue; }
      for (const message of messages) {
        checked += 1;
        const visible = [message.subject, message.text, message.html.replace(/<[^>]+>/g, ' ')].join('\n');
        assert.doesNotMatch(visible, /(?<!Fawxzzy )\bFitness\b/u, `${app}/${type}: bare "Fitness"`);
        assert.doesNotMatch(visible, /(?<!FAWXZZY )\bFITNESS\b/u, `${app}/${type}: bare "FITNESS"`);
        for (const [re, why] of STALE) assert.doesNotMatch(visible, re, `${app}/${type}: ${why}`);
        if (app === 'fitness') assert.match(message.subject, /Fawxzzy Fitness/u, `${app}/${type} subject`);
      }
    }
  }
  assert.ok(checked >= 20, `only ${checked} emails rendered`);
});

// 2027-01-01: the footer said "(c) 2026" after the year turned, and About said "six-month" for a program
// that ran nine months. Every footer renders the year through CopyrightYear (computed in the browser, so no
// build can freeze it); the test reads the current year, never a literal one.
test('footers use CopyrightYear, no hard-coded copyright year, and the Black Belt program is nine months', () => {
  const footers = ['src/components/site/site-footer.tsx', 'src/components/carbon/chrome.tsx',
    'src/components/legal/legal-document.tsx', 'src/components/account/account-page-shell.tsx'];
  for (const file of footers) {
    const src = read(file);
    assert.ok(src.includes('<CopyrightYear />'), `${file} renders the year through CopyrightYear`);
    assert.ok(!/(&copy;|\u00a9)\s*\d{4}/u.test(src), `${file} has no hard-coded copyright year`);
  }
  const year = read('src/components/site/copyright-year.tsx');
  assert.match(year, /new Date\(\)\.getFullYear\(\)/u);
  assert.match(year, /useSyncExternalStore/u);
  const portfolio = read('src/data/portfolio.ts');
  assert.ok(portfolio.includes('nine-month program'), 'About says nine-month');
  assert.ok(!/six[- ]month/iu.test(portfolio), 'no six-month claim');
  assert.ok(portfolio.includes('Apr 2024-Jan 2025'), 'dates unchanged');
});

test('no auth email template carries a copyright year', () => {
  for (const file of ['supabase/functions/auth-send-email/plan.mjs', 'supabase/functions/_shared/auth-theme.mjs']) {
    assert.ok(!/(&copy;|\u00a9|copyright)/iu.test(read(file)), `${file} has no copyright line`);
  }
});
