// The fox icon family is generated from one pinned master (scripts/render-fox-assets.mjs). A generated asset ships with a
// test that re-renders it and compares decoded pixels, so a hand-edited or stale binary fails here.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";
import sharp from "sharp";
import { SOURCE_SHA256, loadMaster, renderAll } from "../scripts/render-fox-assets.mjs";

const root = new URL("..", import.meta.url);
const read = (path) => readFile(new URL(path, root));
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");

test("fox master matches the pinned sha256", async () => {
  assert.equal(sha(await read("public/brand/fawxzzy-fox.png")), SOURCE_SHA256);
  const meta = await sharp(await read("public/brand/fawxzzy-fox.png")).metadata();
  assert.deepEqual([meta.width, meta.height, meta.hasAlpha], [1254, 1254, true]);
});

test("every shipped fox icon equals a fresh render of the master (decoded pixels)", async () => {
  const outputs = await renderAll(await loadMaster());
  for (const [path, fresh] of Object.entries(outputs)) {
    const shipped = await read(path);
    if (path.endsWith(".ico")) {
      assert.ok(shipped.equals(fresh), `${path} differs from a fresh render`);
      continue;
    }
    const [a, b] = await Promise.all([shipped, fresh].map((bytes) => sharp(bytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true })));
    assert.deepEqual([a.info.width, a.info.height], [b.info.width, b.info.height], `${path} size`);
    let total = 0;
    for (let i = 0; i < a.data.length; i++) total += Math.abs(a.data[i] - b.data[i]);
    assert.ok(total / a.data.length < 0.5, `${path} differs from a fresh render`);
  }
});

test("icon sizes and opacity: opaque tiles at the sizes browsers and manifests ask for", async () => {
  const want = {
    "public/favicon-16x16.png": [16, 16],
    "public/favicon-32x32.png": [32, 32],
    "public/icons/apple-touch-icon.png": [180, 180],
    "public/app/icon-192.png": [192, 192],
    "public/app/icon-512.png": [512, 512],
    "public/email/icons/website-192.png": [192, 192],
    "public/brand/fawxzzy-fox-og.png": [1200, 630],
  };
  for (const [path, [width, height]] of Object.entries(want)) {
    const image = sharp(await read(path));
    const meta = await image.metadata();
    assert.deepEqual([meta.width, meta.height], [width, height], `${path} size`);
    const stats = await image.stats();
    if (meta.hasAlpha) assert.equal(stats.channels[3].min, 255, `${path} must be opaque so it reads on dark tabs`);
  }
});

test("email and portal icons are byte-identical copies of the 192 app icon", async () => {
  assert.ok((await read("public/email/icons/website-192.png")).equals(await read("public/app/icon-192.png")));
});

test("favicon.ico holds 16, 32 and 48 px PNG frames", async () => {
  const ico = await read("public/favicon.ico");
  assert.equal(ico.readUInt16LE(2), 1, "icon type");
  const count = ico.readUInt16LE(4);
  assert.equal(count, 3);
  const sizes = [];
  for (let i = 0; i < count; i++) {
    const at = 6 + 16 * i;
    const len = ico.readUInt32LE(at + 8);
    const off = ico.readUInt32LE(at + 12);
    const meta = await sharp(ico.subarray(off, off + len)).metadata();
    sizes.push(meta.width);
    assert.equal(meta.width, meta.height);
  }
  assert.deepEqual(sizes, [16, 32, 48]);
});
