#!/usr/bin/env node
// Renders every fox icon this site ships from ONE master file (the Fawxzzy fox, 2026-12-30).
// Source of truth: public/brand/fawxzzy-fox.png, 1254x1254 RGBA, transparent background, sha256 pinned below.
// This script never redraws the fox: it verifies the master hash, crops a square around the fox's own pixels
// and places it on an opaque white tile (the master is black and grey with a lime outline, so a transparent
// favicon would vanish on a dark browser tab). Usage: node scripts/render-fox-assets.mjs [--check]
//   --check   re-render in memory and exit 1 if any shipped file differs in decoded pixels (CI-safe, writes nothing)
// Individual app icons (Mazer, Fitness, Finance) are NOT touched: they come from their own repos.
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

export const SOURCE_SHA256 = "2bb1954c6e59509e6ed44b309f29460ad0aee7acbd88e3eac255cbdca7f71f7b";
const root = fileURLToPath(new URL("..", import.meta.url));
const TILE = { r: 255, g: 255, b: 255, alpha: 1 };
const sha = (buffer) => createHash("sha256").update(buffer).digest("hex");

export async function loadMaster(base = root) {
  const bytes = await readFile(join(base, "public/brand/fawxzzy-fox.png"));
  if (sha(bytes) !== SOURCE_SHA256) throw new Error("public/brand/fawxzzy-fox.png does not match the pinned sha256");
  return bytes;
}

// Square crop centred on the fox's own pixels (alpha > 24) with 10% breathing room.
async function foxSquare(master) {
  const { data, info } = await sharp(master).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let x0 = info.width, y0 = info.height, x1 = 0, y1 = 0;
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      if (data[(y * info.width + x) * 4 + 3] > 24) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  const side = Math.round(Math.max(x1 - x0 + 1, y1 - y0 + 1) * 1.1);
  const left = Math.max(0, Math.min(info.width - side, Math.round((x0 + x1) / 2) - Math.round(side / 2)));
  const top = Math.max(0, Math.min(info.height - side, Math.round((y0 + y1) / 2) - Math.round(side / 2)));
  return sharp(master).extract({ left, top, width: side, height: side }).png().toBuffer();
}

async function tile(square, size, fill) {
  const inner = Math.round(size * fill);
  const fox = await sharp(square).resize(inner, inner, { kernel: "lanczos3" }).png().toBuffer();
  return sharp({ create: { width: size, height: size, channels: 4, background: TILE } })
    .composite([{ input: fox, gravity: "center" }])
    .png({ compressionLevel: 9 })
    .toBuffer();
}

// 1200x630 social card: the fox centred on white, nothing else (no invented copy).
async function ogCard(square) {
  const h = Math.round(630 * 0.92);
  const fox = await sharp(square).resize(h, h, { kernel: "lanczos3" }).png().toBuffer();
  return sharp({ create: { width: 1200, height: 630, channels: 4, background: TILE } })
    .composite([{ input: fox, gravity: "center" }])
    .flatten({ background: TILE })
    .png({ compressionLevel: 9 })
    .toBuffer();
}

// PNG-in-ICO (supported by every current browser).
function ico(entries) {
  const header = Buffer.alloc(6 + 16 * entries.length);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(entries.length, 4);
  let offset = header.length;
  entries.forEach(({ size, png }, index) => {
    const at = 6 + 16 * index;
    header.writeUInt8(size, at);
    header.writeUInt8(size, at + 1);
    header.writeUInt16LE(1, at + 4);
    header.writeUInt16LE(32, at + 6);
    header.writeUInt32LE(png.length, at + 8);
    header.writeUInt32LE(offset, at + 12);
    offset += png.length;
  });
  return Buffer.concat([header, ...entries.map((entry) => entry.png)]);
}

export async function renderAll(master) {
  const square = await foxSquare(master);
  const app = (size) => tile(square, size, 0.9);
  const fav = (size) => tile(square, size, 0.98);
  const icon192 = await app(192);
  return {
    "public/favicon-16x16.png": await fav(16),
    "public/favicon-32x32.png": await fav(32),
    "public/favicon.ico": ico([
      { size: 16, png: await fav(16) },
      { size: 32, png: await fav(32) },
      { size: 48, png: await fav(48) },
    ]),
    "public/icons/apple-touch-icon.png": await app(180),
    "public/app/icon-192.png": icon192,
    "public/app/icon-512.png": await app(512),
    // The email icon is a byte-identical copy of the portal icon (tests/auth-email-contract.test.mjs pins both).
    "public/email/icons/website-192.png": icon192,
    "public/brand/fawxzzy-fox-og.png": await ogCard(square),
  };
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const outputs = await renderAll(await loadMaster());
  if (process.argv.includes("--check")) {
    let bad = 0;
    for (const [path, bytes] of Object.entries(outputs)) {
      const shipped = await readFile(join(root, path)).catch(() => null);
      const same = shipped && (path.endsWith(".ico") ? shipped.equals(bytes) : await samePixels(shipped, bytes));
      console.log(`${same ? "ok  " : "DIFF"} ${path}`);
      if (!same) bad++;
    }
    process.exit(bad ? 1 : 0);
  }
  for (const [path, bytes] of Object.entries(outputs)) {
    await writeFile(join(root, path), bytes);
    console.log(`${sha(bytes)}  ${path}`);
  }
}

async function samePixels(a, b) {
  const [x, y] = await Promise.all([a, b].map((bytes) => sharp(bytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true })));
  if (x.info.width !== y.info.width || x.info.height !== y.info.height) return false;
  let total = 0;
  for (let i = 0; i < x.data.length; i++) total += Math.abs(x.data[i] - y.data[i]);
  return total / x.data.length < 0.5;
}
