import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import sharp from "sharp";
import {
  OUTPUTS,
  PINS_PATH,
  SOURCE_PATH,
  SOURCE_SHA256,
  SOURCE_SIZE,
  buildMaster,
  renderOutputs,
  sha256,
} from "../scripts/render-finance-icon.mjs";
import { authThemeBase, authThemes } from "../supabase/functions/_shared/auth-theme.mjs";

// Fawxzzy Finance icon v2 pipeline (2026-12-30). One pinned source, deterministic outputs, a committed hash table.
// Classes this guards (each one bit the first Finance logo, see docs/playbook-notes/2026-12-30-finance-icon-v2.md):
//   render script with no pinned source/output hashes; "transparent outside" claimed but not true of the file;
//   black halo from an opaque backdrop; silent upscaling; mint left behind after a recolour.

const read = (path) => readFile(new URL(`../${path}`, import.meta.url));
const pins = JSON.parse(await read(PINS_PATH));

async function rgbaOf(bytes) {
  const { data, info } = await sharp(bytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}
const alphaAt = (img, x, y) => img.data[(y * img.width + x) * 4 + 3];

test("source: the committed PNG is exactly the file Zac sent (sha256, size) and its alpha claim is false", async () => {
  const bytes = await read(SOURCE_PATH);
  assert.equal(sha256(bytes), SOURCE_SHA256);
  assert.equal(SOURCE_SHA256, "f8f48ea691e5c62d0da6b1d4e05d1931de6b8421ba7b757fc185330753ec8d92");
  assert.equal(pins.source.sha256, SOURCE_SHA256);
  assert.equal(pins.source.path, SOURCE_PATH);
  const img = await rgbaOf(bytes);
  assert.deepEqual([img.width, img.height], [SOURCE_SIZE, SOURCE_SIZE]);
  // The delivered file says RGBA but is fully opaque, with opaque black outside the tile. That is why the pipeline
  // derives the tile alpha. If a future source really has alpha, this test must be revisited with the script.
  let transparent = 0;
  for (let i = 3; i < img.data.length; i += 4) if (img.data[i] !== 255) transparent += 1;
  assert.equal(transparent, 0, "source alpha is 255 everywhere");
  assert.deepEqual([...img.data.subarray(0, 4)], [0, 0, 0, 255], "corner is opaque pure black");
});

test("source: a different file is refused (fail closed)", async () => {
  const bytes = Buffer.from(await read(SOURCE_PATH));
  bytes[bytes.length - 20] ^= 0xff;
  await assert.rejects(() => buildMaster(bytes), /pinned sha256/);
  await assert.rejects(() => renderOutputs(bytes), /pinned sha256/);
});

test("outputs: every committed file is byte-equal to the hash table (nobody hand-edits an output)", async () => {
  assert.deepEqual(Object.keys(pins.outputs).sort(), Object.keys(OUTPUTS).sort());
  for (const [path, pin] of Object.entries(pins.outputs)) {
    assert.match(pin.sha256, /^[0-9a-f]{64}$/, path);
    assert.equal(sha256(await read(path)), pin.sha256, `${path} differs from ${PINS_PATH}`);
  }
});

test("outputs: the hash table matches the pins the app and the email test carry (one source of truth)", async () => {
  const apps = await readFile(new URL("../src/data/apps.ts", import.meta.url), "utf8");
  const finance = apps.slice(apps.indexOf('slug: "finance"'));
  const icon = finance.match(/icon: \{\s*src: "([^"]+)",\s*sha256: "([0-9A-F]{64})"/);
  const display = finance.match(/display: \{\s*icon: \{\s*src: "([^"]+)",\s*sha256: "([0-9A-F]{64})"/);
  assert.ok(icon && display, "finance entry carries icon and display.icon pins");
  assert.equal(icon[1], "/apps/finance/icon.png");
  assert.equal(icon[2].toLowerCase(), pins.outputs["public/apps/finance/icon.png"].sha256);
  assert.equal(display[1], authThemes.finance.iconPath);
  assert.equal(display[2].toLowerCase(), pins.outputs["public/apps/finance/storefront-icon.webp"].sha256);
  assert.equal(`public${authThemes.finance.iconPath}`, "public/apps/finance/storefront-icon.webp");
  assert.equal(`public${authThemes.finance.emailIconPath}`, "public/email/icons/finance-192.png");
});

test("outputs: real rounded-tile alpha (corners 0, centre and tile body 255, a thin soft edge) at the pinned sizes", async () => {
  for (const [path, spec] of Object.entries(OUTPUTS)) {
    const img = await rgbaOf(await read(path));
    const n = spec.size;
    assert.deepEqual([img.width, img.height], [n, n], path);
    for (const [x, y] of [[0, 0], [n - 1, 0], [0, n - 1], [n - 1, n - 1]]) assert.equal(alphaAt(img, x, y), 0, `${path} corner ${x},${y}`);
    assert.equal(alphaAt(img, n >> 1, n >> 1), 255, `${path} centre`);
    assert.equal(alphaAt(img, n >> 1, Math.round(n * 0.04)), 255, `${path} tile body near the top edge`);
    let clear = 0;
    let soft = 0;
    for (let i = 3; i < img.data.length; i += 4) {
      if (img.data[i] === 0) clear += 1;
      else if (img.data[i] < 255) soft += 1;
    }
    const total = n * n;
    // Four rounded corners of radius ~22.4% remove about 4 * r^2 * (1 - pi/4) = 4.3% of the square.
    assert.ok(clear / total > 0.02 && clear / total < 0.07, `${path}: ${((clear / total) * 100).toFixed(1)}% fully transparent`);
    assert.ok(soft / total < 0.05, `${path}: the anti-aliased edge stays thin (${((soft / total) * 100).toFixed(2)}%)`);
  }
});

test("outputs: no black halo (partially transparent edge pixels keep the tile colour, not the old black backdrop)", async () => {
  for (const [path, spec] of Object.entries(OUTPUTS)) {
    const img = await rgbaOf(await read(path));
    let count = 0;
    let darkest = 255;
    let sum = 0;
    for (let i = 0; i < img.data.length; i += 4) {
      const a = img.data[i + 3];
      if (a < 32 || a === 255) continue; // below 32/255 the premultiplied rounding of a resample can read 0 and is invisible
      const lum = Math.max(img.data[i], img.data[i + 1], img.data[i + 2]);
      count += 1;
      sum += lum;
      if (lum < darkest) darkest = lum;
    }
    assert.ok(count > spec.size * 3, `${path} has an edge`);
    // The tile fill is ~13 and the rim ~25-45. A black fringe from the backdrop would read 0-5.
    assert.ok(sum / count >= 14, `${path}: mean edge brightness ${(sum / count).toFixed(1)}`);
    assert.ok(darkest >= 6, `${path}: darkest edge pixel ${darkest}`);
  }
});

test("outputs: never upscaled (largest output is below the pinned source and the tile master)", async () => {
  const master = await buildMaster(await read(SOURCE_PATH));
  assert.equal(master.size, pins.masterSize);
  assert.ok(master.size <= SOURCE_SIZE, "master is the cropped tile, not an enlargement");
  assert.ok(master.bbox.w >= 590 && master.bbox.h >= 590, "tile bbox found (597 x 600 in the source)");
  for (const [path, spec] of Object.entries(OUTPUTS)) assert.ok(spec.size <= master.size, `${path} ${spec.size}px vs master ${master.size}px`);
  const biggest = Math.max(...Object.values(OUTPUTS).map((o) => o.size));
  assert.ok(biggest < SOURCE_SIZE);
  assert.equal(master.rgba.length, master.size * master.size * 4);
});

test("outputs: a fresh render matches the committed files (tolerant to encoder/SIMD noise, not to hand edits)", async () => {
  const { rendered } = await renderOutputs(await read(SOURCE_PATH));
  for (const [path, bytes] of Object.entries(rendered)) {
    const fresh = await rgbaOf(bytes);
    const committed = await rgbaOf(await read(path));
    assert.deepEqual([fresh.width, fresh.height], [committed.width, committed.height], path);
    let worst = 0;
    for (let i = 0; i < fresh.data.length; i += 1) worst = Math.max(worst, Math.abs(fresh.data[i] - committed.data[i]));
    assert.ok(worst <= 4, `${path}: committed pixels differ from a fresh render by up to ${worst}`);
  }
});

// ------------------------------------------------------------------- colour

function parseTriplet(triplet) {
  return triplet.trim().split(/\s+/).map(Number);
}
function channel(value) {
  const s = value / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}
function luminance([r, g, b]) {
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}
function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
const hexRgb = (hex) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));

// The Finance app's own measurement (fawxzzy-finance scripts/brand.mjs, BRAND.lime / limeBright): per-channel median
// of the saturated (s > 0.5, v > 0.5) source pixels with hue 70-89 degrees; limeBright = the same pixels with v > 0.9.
// Web and the app must show the SAME lime, so the method is shared and the tolerance is a few levels, not a ballpark
// (a 40-level tolerance once let a predecessor's typed #c2f059 pass against a measured #b3ed37).
async function measuredLime() {
  const img = await rgbaOf(await read(SOURCE_PATH));
  const all = [[], [], []];
  const bright = [[], [], []];
  for (let i = 0; i < img.data.length; i += 4) {
    const rgb = [img.data[i], img.data[i + 1], img.data[i + 2]];
    const max = Math.max(...rgb);
    const delta = max - Math.min(...rgb);
    if (!delta || max !== rgb[1]) continue;
    const hue = 60 * ((rgb[2] - rgb[0]) / delta + 2);
    const [s, v] = [delta / max, max / 255];
    if (s <= 0.5 || v <= 0.5 || hue < 70 || hue >= 90) continue;
    rgb.forEach((c, j) => all[j].push(c));
    if (v > 0.9) rgb.forEach((c, j) => bright[j].push(c));
  }
  const median = (values) => values.sort((a, b) => a - b)[values.length >> 1];
  return { count: all[0].length, lime: all.map(median), limeBright: bright.map(median) };
}
const levelsApart = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));

test("colour: Finance accent is the icon's lime ring, measured from the pinned source the same way the Finance app does", async () => {
  assert.equal(authThemes.finance.accentRgb, "179 237 55");
  const { count, lime, limeBright } = await measuredLime();
  assert.ok(count > 5000, `found the lime pixels (${count})`);
  assert.deepEqual(lime, [179, 237, 55], "Finance app BRAND.lime #b3ed37");
  assert.deepEqual(limeBright, [189, 248, 60], "Finance app BRAND.limeBright #bdf83c");
  const accent = parseTriplet(authThemes.finance.accentRgb);
  assert.ok(levelsApart(accent, lime) <= 3, `accent ${accent} vs measured lime ${lime}`);
  const apps = await readFile(new URL("../src/data/apps.ts", import.meta.url), "utf8");
  const finance = apps.slice(apps.indexOf('slug: "finance"'));
  assert.match(finance, /from: "#B3ED37"/i, "/apps card accent.from is the measured lime");
  assert.match(finance, /glow: "rgba\(179, 237, 55, 0\.2\)"/, "/apps card glow is the measured lime");
  assert.match(finance, /to: "#BDF83C"/i, "/apps card accent.to is the measured bright core");
  for (const file of ["src/styles/page-families/auth-surface.css", "src/styles/page-families/account-forms.css"]) {
    const css = await readFile(new URL(`../${file}`, import.meta.url), "utf8");
    assert.match(css, /179 237 55/, `${file} uses the measured lime`);
  }
});

test("colour: no mint is left on any Finance surface (regression for the recolour)", async () => {
  const files = [
    "src/data/apps.ts",
    "src/styles/page-families/auth-surface.css",
    "src/styles/page-families/account-forms.css",
    "supabase/functions/_shared/auth-theme.mjs",
    "src/config/account.ts",
  ];
  for (const file of files) {
    const text = await readFile(new URL(`../${file}`, import.meta.url), "utf8");
    assert.doesNotMatch(text, /52[ ,]+211[ ,]+153|#34d399|#7be8c4|#0f1115/i, `${file} still carries the old Finance mint or base`);
    // The unmeasured lime a predecessor typed (#c2f059 and its #d9fd7f tint): not the icon's lime, never again.
    assert.doesNotMatch(text, /194[ ,]+240[ ,]+89|#c2f059|#d9fd7f/i, `${file} still carries the unmeasured lime`);
  }
});

test("colour: Finance lime reads as text >= 4.5:1 and as UI >= 3:1 on every Finance surface; no light surface uses it", async () => {
  const accent = parseTriplet(authThemes.finance.accentRgb);
  const surfaces = {
    "email canvas": hexRgb(authThemeBase.canvasHex),
    "portal base (icon tile fill)": hexRgb("#0d0f0d"),
    "portal page behind the surface": hexRgb("#0d0f0d"),
    "/apps card panel (92% over the page)": [12, 15, 9],
  };
  for (const [name, surface] of Object.entries(surfaces)) {
    const ratio = contrast(accent, surface);
    assert.ok(ratio >= 4.5, `${name}: lime text contrast ${ratio.toFixed(2)}`);
    assert.ok(ratio >= 3, `${name}: lime UI contrast ${ratio.toFixed(2)}`);
  }
  // Button: near-black label on the lime fill (portal #04100a, email canvas colour).
  assert.ok(contrast(hexRgb("#04100a"), accent) >= 4.5, "portal primary button label on lime");
  assert.ok(contrast(hexRgb(authThemeBase.canvasHex), accent) >= 4.5, "email button label on lime");
  // Raw lime on white fails as text (about 1.5:1), so it must never sit on a light surface. The portal is dark only.
  assert.ok(contrast(accent, [255, 255, 255]) < 3, "lime is a FILL on light surfaces, never text");
  const css = await readFile(new URL("../src/styles/page-families/auth-surface.css", import.meta.url), "utf8");
  assert.doesNotMatch(css, /prefers-color-scheme:\s*light/, "a light scheme would need a deeper lime ink for text");
});

test("same class: the three other app email/portal icons are not touched by this pipeline", () => {
  for (const id of ["website", "fitness", "mazer"]) assert.notEqual(authThemes[id].accentRgb, authThemes.finance.accentRgb, id);
  assert.equal(authThemes.fitness.accentRgb, "160 223 56");
  assert.equal(authThemes.mazer.accentRgb, "53 238 224");
  assert.equal(authThemes.website.accentRgb, "200 248 24", "default is Carbon lime since 2026-12-31");
});
