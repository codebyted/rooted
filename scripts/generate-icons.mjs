#!/usr/bin/env node
// Renders the app icons used by the web app manifest, iOS home screen, push
// notifications and the Android app (android/) from the same artwork as
// app/icon.svg. Re-run after changing it:
//   node scripts/generate-icons.mjs
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

const FOREST = "#344C3D";
const LEAF = "#E7ECE3";

// The sprout glyph on a 64×64 grid, without its background.
const glyph = (leaf, stem) =>
  `<path d="M32 14c-7 6-10 12-10 18a10 10 0 0 0 20 0c0-6-3-12-10-18Z" fill="${leaf}"/>` +
  `<path d="M32 28v22M32 42l-7 6M32 42l7 6M32 36l-5-4" stroke="${stem}" stroke-width="2.6" stroke-linecap="round" fill="none"/>`;

const svg = {
  // Rounded tile, as in app/icon.svg.
  any: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="${FOREST}"/>${glyph(LEAF, FOREST)}</svg>`,
  // Full-bleed square; the leaf (centred, 1.2×) stays well inside the 80 % safe zone.
  maskable: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="${FOREST}"/><g transform="translate(32 32) scale(1.2) translate(-32 -28)">${glyph(LEAF, FOREST)}</g></svg>`,
  // iOS applies its own rounded mask, so the tile is square.
  apple: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="${FOREST}"/><g transform="translate(32 32) scale(1.3) translate(-32 -28)">${glyph(LEAF, FOREST)}</g></svg>`,
  // Android status-bar badge: white silhouette on transparent; only alpha is used.
  badge: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${glyph("#FFFFFF", "transparent")}</svg>`,
  // Android adaptive icon layers on a 108 dp canvas; the glyph stays inside the 66 dp safe zone.
  adaptiveForeground: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108"><g transform="translate(54 54) scale(1.25) translate(-32 -32)">${glyph(LEAF, FOREST)}</g></svg>`,
  adaptiveMonochrome: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108"><g transform="translate(54 54) scale(1.25) translate(-32 -32)">${glyph("#FFFFFF", "transparent")}</g></svg>`,
};

const RES = "android/app/src/main/res";
const densities = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
const android = Object.entries(densities).flatMap(([d, k]) => [
  [`${RES}/mipmap-${d}/ic_launcher.png`, svg.any, 48 * k],
  [`${RES}/mipmap-${d}/ic_launcher_foreground.png`, svg.adaptiveForeground, 108 * k],
  [`${RES}/mipmap-${d}/ic_launcher_monochrome.png`, svg.adaptiveMonochrome, 108 * k],
  [`${RES}/drawable-${d}/ic_notification_icon.png`, svg.badge, 24 * k],
]);

const outputs = [
  ["public/icons/icon-192.png", svg.any, 192],
  ["public/icons/icon-512.png", svg.any, 512],
  ["public/icons/icon-maskable-512.png", svg.maskable, 512],
  ["public/icons/badge-96.png", svg.badge, 96],
  ["app/apple-icon.png", svg.apple, 180],
  // Shown by the Android app while the first page loads (128 dp).
  [`${RES}/drawable-xxxhdpi/splash.png`, svg.any, 512],
  ...android,
];

const dirs = new Set(outputs.map(([file]) => file.slice(0, file.lastIndexOf("/"))));
for (const dir of dirs) await mkdir(dir, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage();
for (const [file, markup, size] of outputs) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<html><body style="margin:0;background:transparent">${markup.replace("<svg ", `<svg width="${size}" height="${size}" `)}</body></html>`,
  );
  const png = await page.locator("svg").screenshot({ omitBackground: true });
  await writeFile(file, png);
  console.log(`wrote ${file} (${size}×${size})`);
}
await browser.close();
