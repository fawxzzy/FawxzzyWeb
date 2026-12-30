#!/usr/bin/env node
// Refreshes the Finance mark shipped by this site from the Finance repo's own outputs.
// Source of truth: fawxzzy-finance brand/source/fawxzzy-finance-logo-1254.png (sha256 c9b6d39a...8219);
// that repo renders public/icon-192.png and public/icon-512.png from it deterministically (scripts/render-icons.mjs).
// This script never redraws the logo: it verifies the source hash, byte-copies the two Finance icons and derives the
// 256 px storefront WebP from the 512 px icon. Usage: node scripts/render-finance-assets.mjs <fawxzzy-finance repo path>
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const SOURCE_SHA256 = "c9b6d39a0b500f38883a839e40b300056b8be88e3ed209e51f8d7502e1c48219";
const root = fileURLToPath(new URL("..", import.meta.url));
const financeRepo = process.argv[2];
if (!financeRepo) throw new Error("usage: node scripts/render-finance-assets.mjs <fawxzzy-finance repo path>");
const sha = (buffer) => createHash("sha256").update(buffer).digest("hex");

const source = await readFile(join(financeRepo, "brand/source/fawxzzy-finance-logo-1254.png"));
if (sha(source) !== SOURCE_SHA256) throw new Error("Finance logo source does not match the pinned sha256");
const icon512 = await readFile(join(financeRepo, "public/icon-512.png"));
const icon192 = await readFile(join(financeRepo, "public/icon-192.png"));
const webp = await sharp(icon512).resize(256, 256, { kernel: "lanczos3" }).webp({ quality: 90 }).toBuffer();

const outputs = {
  "public/apps/finance/icon.png": icon512,
  "public/apps/finance/storefront-icon.webp": webp,
  "public/email/icons/finance-192.png": icon192,
};
for (const [path, bytes] of Object.entries(outputs)) {
  await writeFile(join(root, path), bytes);
  console.log(`${sha(bytes)}  ${path}`);
}
