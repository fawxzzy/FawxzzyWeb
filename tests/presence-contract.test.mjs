import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import test from 'node:test';
import {
  PRESENCE_CHANNEL, countPresence, formatOnline, isPresenceOrigin, realtimeUrl,
} from '../src/lib/presence/presence-contract.mjs';

const require = createRequire(import.meta.url);

test('only the two production site origins run presence', () => {
  assert.equal(isPresenceOrigin('https://fawxzzy.com'), true);
  assert.equal(isPresenceOrigin('https://account.fawxzzy.com'), true);
  for (const origin of ['https://www.fawxzzy.com', 'http://fawxzzy.com', 'https://fawxzzy.com/', 'http://127.0.0.1:3210',
    'http://localhost:3000', 'https://fawxzzyweb-gm1apxx80-fawxzzy.vercel.app', 'https://fawxzzy.com.evil.example',
    'https://evilfawxzzy.com', '', undefined, null]) {
    assert.equal(isPresenceOrigin(origin), false, String(origin));
  }
});

test('the count is the number of distinct presence keys in the current snapshot', () => {
  assert.equal(countPresence({}), 0);
  assert.equal(countPresence({ a: [{ v: 1 }], b: [{ v: 1 }], c: [{ v: 1 }] }), 3);
  assert.equal(countPresence({ a: [{ v: 1 }, { v: 1 }] }), 1, 'one key with several metas is one tab');
  assert.equal(countPresence({ a: [], b: [{ v: 1 }] }), 1, 'a key with no metas does not count');
  for (const bad of [undefined, null, 'x', 5, [], [{ v: 1 }]]) assert.equal(countPresence(bad), 0, String(bad));
  assert.equal(countPresence({ a: 'not-an-array', b: { v: 1 } }), 0);
});

test('the header text is a number only for a real positive count', () => {
  assert.equal(formatOnline(1), '1');
  assert.equal(formatOnline(12), '12');
  assert.equal(formatOnline(999), '999');
  assert.equal(formatOnline(1000), '1k');
  assert.equal(formatOnline(1234), '1.2k');
  assert.equal(formatOnline(9999), '9.9k');
  assert.equal(formatOnline(12345), '12k');
  for (const bad of [0, -1, 1.5, Number.NaN, Infinity, null, undefined, '12', Number.MAX_SAFE_INTEGER + 2]) {
    assert.equal(formatOnline(bad), null, String(bad));
  }
});

test('the realtime url is derived only from an https supabase project origin', () => {
  assert.equal(realtimeUrl('https://bxtcuhkotumitoqtrcej.supabase.co'), 'wss://bxtcuhkotumitoqtrcej.supabase.co/realtime/v1');
  assert.equal(realtimeUrl('https://bxtcuhkotumitoqtrcej.supabase.co/'), 'wss://bxtcuhkotumitoqtrcej.supabase.co/realtime/v1');
  for (const bad of [undefined, '', 'not a url', 'http://bxtcuhkotumitoqtrcej.supabase.co', 'https://evil.example',
    'https://bxtcuhkotumitoqtrcej.supabase.co.evil.example', 'https://bxtcuhkotumitoqtrcej.supabase.co/rest/v1',
    'https://user:pw@bxtcuhkotumitoqtrcej.supabase.co', 'https://bxtcuhkotumitoqtrcej.supabase.co?x=1']) {
    assert.equal(realtimeUrl(bad), null, String(bad));
  }
  assert.equal(PRESENCE_CHANNEL, 'web-presence-v1');
});

// The header view, compiled from the real component source (same harness style as the board tests).
async function renderView(count) {
  const typescript = require('typescript');
  const React = require('react');
  const { renderToStaticMarkup } = require('react-dom/server');
  const source = await readFile('src/components/site/presence-counter.tsx', 'utf8');
  const compiled = typescript.transpileModule(source, { compilerOptions: {
    esModuleInterop: true, jsx: typescript.JsxEmit.ReactJSX, module: typescript.ModuleKind.CommonJS, target: typescript.ScriptTarget.ES2020,
  } }).outputText;
  const component = { exports: {} };
  const componentRequire = (specifier) => {
    if (specifier === 'react') return React;
    if (specifier === 'react/jsx-runtime') return require('react/jsx-runtime');
    if (specifier === '@/lib/presence/presence-contract.mjs') return { formatOnline, isPresenceOrigin };
    throw new Error(`Unexpected import: ${specifier}`);
  };
  new Function('require', 'module', 'exports', compiled)(componentRequire, component, component.exports);
  return renderToStaticMarkup(React.createElement(component.exports.PresenceView, { count }));
}

test('the header view is a dim dot until a real count exists, and never shows zero or an unknown number', async () => {
  for (const count of [null, undefined, 0, -3, 2.5, Number.NaN]) {
    const html = await renderView(count);
    assert.match(html, /data-state="idle"/u, String(count));
    assert.doesNotMatch(html, /\d/u, `no digits for ${String(count)}`);
    assert.doesNotMatch(html, /online/u, `no label for ${String(count)}`);
  }
  const live = await renderView(12);
  assert.match(live, /data-state="live"/u);
  assert.match(live, />12</u);
  assert.match(live, /site-nav__presence-word"> online</u);
  assert.match(await renderView(1234), />1\.2k</u);
});

test('the header view is decorative-dot plus text only: no link, no live region, nothing focusable', async () => {
  for (const count of [null, 7]) {
    const html = await renderView(count);
    assert.doesNotMatch(html, /<a[\s>]|role=|aria-live|tabindex|<button/u);
    assert.match(html, /aria-hidden="true" class="site-nav__presence-dot"/u);
  }
});

// The published privacy text must state the live online count accurately for both products that run it.
async function loadLegalCenter() {
  const typescript = require('typescript');
  const source = await readFile('src/config/legal.ts', 'utf8');
  const compiled = typescript.transpileModule(source, { compilerOptions: {
    module: typescript.ModuleKind.CommonJS, target: typescript.ScriptTarget.ES2020,
  } }).outputText;
  const moduleShim = { exports: {} };
  new Function('module', 'exports', compiled)(moduleShim, moduleShim.exports);
  return moduleShim.exports.legalCenter;
}

test('the privacy policies describe the website and Mazer live online counts, and the Mazer text matches the code', async () => {
  const { documents } = await loadLegalCenter();
  for (const key of ['platformPrivacy', 'mazerPrivacy']) {
    const paragraphs = documents[key].sections.flatMap((section) => section.paragraphs);
    const matches = paragraphs.filter((paragraph) => paragraph.startsWith('While Mazer is open and visible'));
    assert.equal(matches.length, 1, `${key} states the Mazer live count exactly once`);
    const text = matches[0];
    for (const claim of ['you are signed in', 'anonymous live connection', 'random identifier', 'only in memory', 'only the total number is shown',
      'No name, account identifier, or cookie is sent', 'nothing is stored', 'hidden or closed or you sign out']) {
      assert.ok(text.includes(claim), `${key}: ${claim}`);
    }
  }
  const platform = documents.platformPrivacy.sections.flatMap((section) => section.paragraphs);
  assert.equal(platform.filter((paragraph) => paragraph.startsWith('While the Fawxzzy website is open and visible')).length, 1);
  // The platform privacy policy changed on 2026-12-07 (Help email delivery) and the Mazer one again on 2026-12-08 (the Help form
  // has no email box; replies go to the account email) and on 2026-12-18, updated 2026-12-25 (children, leaderboard names, self-service deletion); the terms keep 2026-11-28.
  for (const [key, date] of [['platformPrivacy', '2026-12-07'], ['mazerPrivacy', '2026-12-25']]) {
    assert.equal(documents[key].version, date);
    assert.equal(documents[key].lastUpdated.dateTime, date);
  }
});

// Every policy names the operator and the one decided contact address (Zac 2026-11-28); no invented entity.
test('all four policies name the individual operator and the support email, and the Mazer privacy text covers Help messages', async () => {
  const { documents } = await loadLegalCenter();
  for (const key of ['platformPrivacy', 'platformTerms', 'mazerPrivacy', 'mazerTerms']) {
    const doc = documents[key];
    const expected = key === 'mazerPrivacy' ? '2026-12-25' : key.endsWith('Privacy') ? '2026-12-07' : '2026-11-28';
    assert.equal(doc.version, expected, key);
    assert.equal(doc.lastUpdated.dateTime, expected, key);
    const section = doc.sections.filter((entry) => entry.heading === 'Operator and contact');
    assert.equal(section.length, 1, key + ' has one operator section');
    const text = section[0].paragraphs.join(' ');
    assert.ok(text.includes('Zachariah John Harold Redfield, an individual'), key);
    assert.ok(text.includes('fawxzzy@gmail.com'), key);
    const all = doc.sections.flatMap((entry) => entry.paragraphs).join(' ');
    assert.doesNotMatch(all, /\b(Inc|LLC|Ltd|Studios|Corporation)\b/u, key + ' claims no entity');
    assert.doesNotMatch(all, /current contact path/u, key + ' has no stale contact placeholder');
  }
  const help = documents.mazerPrivacy.sections.find((entry) => entry.heading === 'Help messages');
  assert.ok(help, 'Mazer privacy has a Help messages section');
  const helpText = help.paragraphs.join(' ');
  for (const claim of ['the email address of your account', 'your message', 'so we can reply', 'your account identifier']) {
    assert.ok(helpText.includes(claim), claim);
  }
  // The Help form has no email box any more (2026-12-08): the policy must not describe a typed address.
  assert.doesNotMatch(helpText, /email address you type|you can be signed in or not|the email address above/u, 'help text describes no typed email');
  // Help email delivery (mazer-help-notify): the stored fields, the support inbox and both providers are disclosed.
  for (const claim of ['the category you pick', 'device type', 'installed app or in a browser tab', 'screen size', 'reference code',
    'normally also sent by email to the Fawxzzy support inbox (fawxzzy@gmail.com)', 'Resend', 'Google (Gmail)', 'reply address is set to your account email address when it is a usable address',
    'It does not store your IP address, user agent, or a device identifier']) {
    assert.ok(helpText.includes(claim), 'help: ' + claim);
  }
  for (const key of ['platformPrivacy', 'mazerPrivacy']) {
    const all = documents[key].sections.flatMap((entry) => entry.paragraphs).join(' ');
    assert.ok(all.includes('Resend') && all.includes('Google (Gmail)'), key + ' names the email providers');
  }
});

// 2026-12-18 (Zac): the Mazer privacy policy states a minimum age, that leaderboard names are public, and how to delete the account.
test('the Mazer privacy policy has children, public leaderboard and account deletion text, with no invented claims', async () => {
  const { documents } = await loadLegalCenter();
  const doc = documents.mazerPrivacy;
  const section = (heading) => doc.sections.filter((entry) => entry.heading === heading);
  assert.equal(section('Children').length, 1);
  const children = section('Children')[0].paragraphs.join(' ');
  for (const claim of ['not directed to children under 13', 'at least 13 years old', 'do not knowingly collect personal information from children under 13', 'we will delete the account']) {
    assert.ok(children.includes(claim), 'children: ' + claim);
  }
  assert.equal(section('Leaderboard and your name').length, 1);
  const board = section('Leaderboard and your name')[0].paragraphs.join(' ');
  for (const claim of ['The leaderboard is public', 'other players can see the names', 'does not show your email address or account identifier']) {
    assert.ok(board.includes(claim), 'leaderboard: ' + claim);
  }
  const choices = section('Current commercial status and choices')[0].paragraphs.join(' ');
  for (const claim of ['Delete account', 'It removes your profile, username and sign-in, your Mazer progress and high scores, and your Fitness workouts, routines and history, and your name leaves the leaderboard', 'Discord feedback and moderation records stay, with no link to you', 'cannot be undone', 'Sign-in logs and backups may keep some data for a while']) {
    assert.ok(choices.includes(claim), 'deletion: ' + claim);
  }
  // Never claim a deletion path the account page does not have, or an age other than the decided 13.
  assert.doesNotMatch(doc.sections.flatMap((entry) => entry.paragraphs).join(' '), /\b(under 16|under 18|16 years|COPPA|GDPR)\b/u);
});
