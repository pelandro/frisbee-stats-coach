// Genera le icone PNG dall'SVG (disco dell'app su verde #0c7a55). Uso: node tools/build-icons.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'app/icons');
const JOBS = [
  ['apple-touch-icon.png', 'icon.svg', 180],     // iOS: quadrata e opaca, gli angoli li arrotonda il sistema
  ['icon-192.png', 'icon.svg', 192],
  ['icon-512.png', 'icon.svg', 512],
  ['icon-maskable-512.png', 'icon-maskable.svg', 512],   // Android: soggetto dentro la "zona sicura" (80%)
  ['favicon-32.png', 'icon.svg', 32]
];
const browser = await chromium.launch();
for (const [out, src, size] of JOBS) {
  const svg = fs.readFileSync(path.join(DIR, src), 'utf8');
  const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
  await page.setContent(`<!doctype html><body style="margin:0;background:#0c7a55"><img src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}" width="${size}" height="${size}" style="display:block">`);
  await page.waitForFunction(() => document.images[0].complete);
  fs.writeFileSync(path.join(DIR, out), await page.screenshot({ type: 'png' }));
  await page.close();
  console.log(`✓ ${out} (${size}×${size})`);
}
await browser.close();
