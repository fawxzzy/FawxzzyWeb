#!/usr/bin/env node
// Renders every Fawxzzy Finance icon this site ships from ONE pinned source, deterministically.
//
//   Source (pinned): brand/source/fawxzzy-finance-icon-v2.png, 627x627 RGBA, sha256 f8f48ea6...8d92
//   (Zac's "Fawxzzy Finance icon v2" email, 2026-12-30). The file claims RGBA but alpha is 255 EVERYWHERE:
//   the area outside the rounded tile is opaque pure #000000, so the real tile shape is derived here, not read.
//
//   Pipeline (no step ever scales UP; the largest output is 512 px from a 600 px master):
//   1. verify the source sha256 (fail closed);
//   2. outside = flood fill from the border over near-black pixels (max channel <= 6), so black INSIDE the art
//      (coin outline, fox) is never mistaken for background;
//   3. crop to the tile bbox and pad to a square (transparent) so nothing is trimmed off the rim;
//   4. soft alpha = the binary tile mask blurred (sigma 0.8): a 1 px anti-aliased rounded edge;
//   5. defringe: every pixel that is not solid tile (depth 0 of the rim and everything outside) takes the colour of
//      the nearest solid tile pixels (normalized convolution), so no black from the old backdrop survives on the
//      edge and the icon sits cleanly on white, grey or dark surfaces;
//   6. lanczos3 downscale only, to the sizes in OUTPUTS.
//
// Usage: node scripts/render-finance-icon.mjs            write outputs + scripts/finance-icon-v2.pins.json
//        node scripts/render-finance-icon.mjs --check    regenerate in memory, fail if any committed file differs
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

export const SOURCE_PATH = "brand/source/fawxzzy-finance-icon-v2.png";
export const SOURCE_SHA256 = "f8f48ea691e5c62d0da6b1d4e05d1931de6b8421ba7b757fc185330753ec8d92";
export const SOURCE_SIZE = 627;
export const PINS_PATH = "scripts/finance-icon-v2.pins.json";
/** Outputs: path -> { size, format }. Every size is <= the 600 px square master (never upscaled). */
export const OUTPUTS = Object.freeze({
  "public/apps/finance/icon.png": { size: 512, format: "png" },
  "public/apps/finance/storefront-icon.webp": { size: 384, format: "webp" },
  "public/email/icons/finance-192.png": { size: 192, format: "png" },
});
const OUTSIDE_MAX_CHANNEL = 6;
const EDGE_BLUR_SIGMA = 0.8;
const FILL_RADIUS = 9;

const root = fileURLToPath(new URL("..", import.meta.url));
export const sha256 = (buffer) => createHash("sha256").update(buffer).digest("hex");

/** Tile mask: 1 = tile, 0 = the opaque black backdrop connected to the image border. */
export function deriveTileMask(rgba, width, height) {
  const outside = new Uint8Array(width * height);
  const stack = [];
  const dark = (i) => Math.max(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]) <= OUTSIDE_MAX_CHANNEL;
  const push = (x, y) => {
    const i = y * width + x;
    if (!outside[i] && dark(i)) {
      outside[i] = 1;
      stack.push(i);
    }
  };
  for (let x = 0; x < width; x += 1) {
    push(x, 0);
    push(x, height - 1);
  }
  for (let y = 0; y < height; y += 1) {
    push(0, y);
    push(width - 1, y);
  }
  while (stack.length) {
    const i = stack.pop();
    const x = i % width;
    const y = (i - x) / width;
    if (x > 0) push(x - 1, y);
    if (x < width - 1) push(x + 1, y);
    if (y > 0) push(x, y - 1);
    if (y < height - 1) push(x, y + 1);
  }
  const mask = new Uint8Array(width * height);
  for (let i = 0; i < mask.length; i += 1) mask[i] = outside[i] ? 0 : 1;
  return mask;
}

function bboxOf(mask, width, height) {
  let x0 = width;
  let y0 = height;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!mask[y * width + x]) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  return { x0, y0, x1, y1, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/** The square RGBA master (non-premultiplied) with rounded-tile alpha and a defringed edge. */
export async function buildMaster(sourceBytes) {
  if (sha256(sourceBytes) !== SOURCE_SHA256) throw new Error(`Finance icon source does not match the pinned sha256 ${SOURCE_SHA256}`);
  const { data, info } = await sharp(sourceBytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  if (info.width !== SOURCE_SIZE || info.height !== SOURCE_SIZE) throw new Error(`unexpected source size ${info.width}x${info.height}`);
  const mask = deriveTileMask(data, info.width, info.height);
  const box = bboxOf(mask, info.width, info.height);
  const side = Math.max(box.w, box.h);
  const padX = Math.floor((side - box.w) / 2);
  const padY = Math.floor((side - box.h) / 2);

  // Crop + square pad (mask and colour together).
  const rgb = new Uint8Array(side * side * 3);
  const tile = new Uint8Array(side * side);
  for (let y = 0; y < box.h; y += 1) {
    for (let x = 0; x < box.w; x += 1) {
      const src = (box.y0 + y) * info.width + box.x0 + x;
      const dst = (padY + y) * side + padX + x;
      tile[dst] = mask[src];
      rgb[dst * 3] = data[src * 4];
      rgb[dst * 3 + 1] = data[src * 4 + 1];
      rgb[dst * 3 + 2] = data[src * 4 + 2];
    }
  }

  // Soft alpha: the binary tile blurred into a 1 px anti-aliased edge.
  const binary = Buffer.alloc(side * side);
  for (let i = 0; i < binary.length; i += 1) binary[i] = tile[i] ? 255 : 0;
  const blurred = await sharp(binary, { raw: { width: side, height: side, channels: 1 } }).blur(EDGE_BLUR_SIGMA).toColourspace("b-w").raw().toBuffer({ resolveWithObject: true });
  if (blurred.info.channels !== 1) throw new Error(`alpha blur returned ${blurred.info.channels} channels`);
  const alpha = blurred.data;

  // Solid = tile pixels whose 4 neighbours are all tile (depth >= 1). Everything else is re-coloured from solid.
  const solid = new Uint8Array(side * side);
  for (let y = 1; y < side - 1; y += 1) {
    for (let x = 1; x < side - 1; x += 1) {
      const i = y * side + x;
      if (tile[i] && tile[i - 1] && tile[i + 1] && tile[i - side] && tile[i + side]) solid[i] = 1;
    }
  }
  const out = Buffer.alloc(side * side * 4);
  for (let y = 0; y < side; y += 1) {
    for (let x = 0; x < side; x += 1) {
      const i = y * side + x;
      let r;
      let g;
      let b;
      if (solid[i]) {
        r = rgb[i * 3];
        g = rgb[i * 3 + 1];
        b = rgb[i * 3 + 2];
      } else {
        let sr = 0;
        let sg = 0;
        let sb = 0;
        let sw = 0;
        for (let dy = -FILL_RADIUS; dy <= FILL_RADIUS; dy += 1) {
          const yy = y + dy;
          if (yy < 0 || yy >= side) continue;
          for (let dx = -FILL_RADIUS; dx <= FILL_RADIUS; dx += 1) {
            const xx = x + dx;
            if (xx < 0 || xx >= side) continue;
            const j = yy * side + xx;
            if (!solid[j]) continue;
            const w = 1 / (1 + dx * dx + dy * dy);
            sr += rgb[j * 3] * w;
            sg += rgb[j * 3 + 1] * w;
            sb += rgb[j * 3 + 2] * w;
            sw += w;
          }
        }
        if (sw > 0) {
          r = Math.round(sr / sw);
          g = Math.round(sg / sw);
          b = Math.round(sb / sw);
        } else {
          r = 0;
          g = 0;
          b = 0;
        }
      }
      out[i * 4] = r;
      out[i * 4 + 1] = g;
      out[i * 4 + 2] = b;
      out[i * 4 + 3] = alpha[i];
    }
  }
  return { rgba: out, size: side, bbox: box };
}

export async function renderOutputs(sourceBytes) {
  const master = await buildMaster(sourceBytes);
  const rendered = {};
  for (const [path, spec] of Object.entries(OUTPUTS)) {
    if (spec.size > master.size) throw new Error(`${path}: ${spec.size}px would upscale the ${master.size}px master`);
    const base = sharp(master.rgba, { raw: { width: master.size, height: master.size, channels: 4 } }).resize(spec.size, spec.size, { fit: "fill", kernel: "lanczos3" });
    rendered[path] =
      spec.format === "webp"
        ? await base.webp({ quality: 92, alphaQuality: 100, effort: 6, smartSubsample: false }).toBuffer()
        : await base.png({ compressionLevel: 9, adaptiveFiltering: false, palette: false }).toBuffer();
  }
  return { master, rendered };
}

export async function readPinnedSource() {
  return readFile(join(root, SOURCE_PATH));
}

async function main() {
  const check = process.argv.includes("--check");
  const { master, rendered } = await renderOutputs(await readPinnedSource());
  const pins = { source: { path: SOURCE_PATH, sha256: SOURCE_SHA256 }, masterSize: master.size, outputs: {} };
  let drift = 0;
  for (const [path, bytes] of Object.entries(rendered)) {
    pins.outputs[path] = { size: OUTPUTS[path].size, sha256: sha256(bytes) };
    if (check) {
      const committed = await readFile(join(root, path)).catch(() => null);
      const same = committed && sha256(committed) === sha256(bytes);
      if (!same) drift += 1;
      console.log(`${same ? "same " : "DRIFT"} ${sha256(bytes)}  ${path}`);
    } else {
      await mkdir(dirname(join(root, path)), { recursive: true });
      await writeFile(join(root, path), bytes);
      console.log(`${sha256(bytes)}  ${path}`);
    }
  }
  if (!check) await writeFile(join(root, PINS_PATH), `${JSON.stringify(pins, null, 2)}\n`);
  if (drift) {
    console.error(`${drift} output(s) differ from a fresh render`);
    process.exitCode = 1;
  }
}

if (process.argv[1]?.endsWith("render-finance-icon.mjs")) await main();
