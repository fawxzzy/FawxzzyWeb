// Regression for the leftover-sage pattern (2026-12-31): the site moved to the Carbon system (lime accent
// --cb-lime #c8f818 on neutral Carbon ink), but the old sage palette survived as the site-wide --accent /
// --glow / --earth tokens, hard-coded glows, themeColor/manifest colours, the ambient background default
// palette and the saved release pages. This test fails if any of those sage values comes back.
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => readFileSync(path.join(repoRoot, file), "utf8");

// Space or comma separated RGB triplets of the retired sage palette.
const sageTriplets = [
  [174, 203, 169], // old --accent / --glow
  [129, 161, 125], // old --accent-strong
  [24, 29, 25], // old --earth
  [51, 62, 53], // old --earth-soft
  [106, 152, 120], // old utility.css account glow
  [127, 151, 124], // old legal-page glow (= #7f977c)
  [147, 184, 148], // old portal sign-in default accent
  [7, 12, 10], // old green-cast catalog panel
];
// The same colours as hex (minified CSS writes them this way), plus the green-cast inks and ambient palette.
const sageHex = [
  "#aecba9", "#81a17d", "#181d19", "#333e35", "#6a9878", "#7f977c", "#93b894",
  "#070c0a", "#07100d", "#070b09", "#080e0a", "#8ab888", "#b8d6b5", "#689166", "#d5e3d3",
  "#4f6253", "#dce3dc", "#202a24", "#0b110e", "#304036",
];
const tripletPattern = new RegExp(
  sageTriplets.map((rgb) => String.raw`(?<![\d.])${rgb.join(String.raw`\s*[ ,]\s*`)}(?![\d.])`).join("|"),
);
const hexPattern = new RegExp(String.raw`(${sageHex.map((hex) => hex.slice(1)).join("|")})(?![0-9a-f])`, "i");

// Strip comments so dated history notes ("was sage 147 184 148") may stay.
const stripComments = (text) => text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'\\])\/\/.*$/gm, "$1");

function walk(dir, extensions, out = []) {
  for (const name of readdirSync(path.join(repoRoot, dir))) {
    const rel = path.join(dir, name);
    if (statSync(path.join(repoRoot, rel)).isDirectory()) walk(rel, extensions, out);
    else if (extensions.some((ext) => name.endsWith(ext))) out.push(rel);
  }
  return out;
}

export function findSage(text) {
  const hits = [];
  const triplet = text.match(tripletPattern);
  if (triplet) hits.push(triplet[0]);
  const hex = text.match(new RegExp(String.raw`#${hexPattern.source}`, "i"));
  if (hex) hits.push(hex[0]);
  return hits;
}

test("the detector catches each retired sage value in both notations", () => {
  for (const rgb of sageTriplets) {
    assert.ok(findSage(`--x: ${rgb.join(" ")};`).length, `${rgb} (space)`);
    assert.ok(findSage(`rgba(${rgb.join(", ")}, 0.2)`).length, `${rgb} (comma)`);
  }
  for (const hex of sageHex) assert.ok(findSage(`color:${hex.toUpperCase()}`).length, hex);
  for (const clean of ["--accent: 200 248 24;", "#0b0c0d", "rgb(17 12 10)", "#7f977c0", "1.7 12 10"]) {
    assert.deepEqual(findSage(clean), [], clean);
  }
});

test("no sage value is left in source, scripts, email functions or the saved release pages", () => {
  const files = [
    ...walk("src", [".css", ".ts", ".tsx", ".mjs", ".js"]),
    ...walk("scripts", [".mjs", ".js"]),
    ...walk(path.join("supabase", "functions"), [".mjs", ".ts"]),
    ...walk(path.join("tests", "fixtures", "release-html"), [".html"]),
  ];
  assert.ok(files.length > 100, "the walk found the source tree");
  const offenders = files
    .map((file) => [file, findSage(file.endsWith(".html") ? read(file) : stripComments(read(file)))])
    .filter(([, hits]) => hits.length)
    .map(([file, hits]) => `${file}: ${hits.join(", ")}`);
  assert.deepEqual(offenders, [], "retired sage colours are back");
});

test("site tokens, browser chrome and manifest use the Carbon values", () => {
  const carbon = read("src/components/carbon/carbon.css");
  const lime = carbon.match(/--cb-lime:\s*#([0-9a-fA-F]{6});/)[1];
  const limeTriplet = [0, 2, 4].map((i) => parseInt(lime.slice(i, i + 2), 16)).join(" ");
  const tokens = read("src/styles/foundations/tokens-and-reset.css");
  const token = (name) => tokens.match(new RegExp(String.raw`--${name}:\s*([\d ]+);`))[1];
  assert.equal(token("accent"), limeTriplet, "--accent is Carbon lime");
  assert.equal(token("glow"), limeTriplet, "--glow is Carbon lime");
  for (const name of ["earth", "earth-soft"]) {
    const [r, g, b] = token(name).split(" ").map(Number);
    assert.ok(Math.max(r, g, b) - Math.min(r, g, b) <= 6, `--${name} is neutral ink, no green cast`);
  }
  const viewportColor = read("src/components/carbon/viewport.ts").match(/themeColor: "(#[0-9A-Fa-f]{6})"/)[1].toLowerCase();
  assert.equal(read("src/app/layout.tsx").match(/themeColor: "(#[0-9A-Fa-f]{6})"/)[1].toLowerCase(), viewportColor);
  const manifest = read("src/app/manifest.ts");
  assert.equal(manifest.match(/theme_color: "(#[0-9a-f]{6})"/i)[1].toLowerCase(), viewportColor);
  assert.equal(manifest.match(/background_color: "(#[0-9a-f]{6})"/i)[1].toLowerCase(), viewportColor);
});

test("dark labels on the accent fills keep 4.5:1 contrast", () => {
  const tokens = read("src/styles/foundations/tokens-and-reset.css");
  const rgb = (name) => tokens.match(new RegExp(String.raw`--${name}:\s*([\d ]+);`))[1].split(" ").map(Number);
  const luminance = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
  const lin = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const contrast = (a, b) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  // .catalog-button--primary: canvas-coloured label on an accent -> accent-strong gradient.
  for (const fill of ["accent", "accent-strong"]) {
    assert.ok(contrast(rgb("canvas"), rgb(fill)) >= 4.5, `label on --${fill}`);
  }
  // Accent text and links on the canvas.
  assert.ok(contrast(rgb("accent"), rgb("canvas")) >= 4.5, "accent text on canvas");
});

test("the visual-system doc no longer describes the sage palette", () => {
  const doc = read("docs/visual-system.md");
  assert.doesNotMatch(doc, /sage accent|black-green/i);
});
