// Smoke test: load Cosmogram, screenshot each scale, assert the canvas isn't blank.
import { chromium } from 'playwright';
import { mkdirSync, statSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const URL = process.env.URL || 'http://localhost:5174/';
const OUT = resolve('./screenshots');
mkdirSync(OUT, { recursive: true });

const SCALES = ['galaxy', 'solar', 'earth', 'cell', 'dna'];

const browser = await chromium.launch({ args: ['--use-gl=swiftshader'] });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const page = await context.newPage();

page.on('pageerror', (err) => {
  console.error('PAGE ERROR:', err.message);
});
page.on('console', (msg) => {
  if (msg.type() === 'error') console.error('CONSOLE ERROR:', msg.text());
});

console.log('navigating →', URL);
await page.goto(URL, { waitUntil: 'networkidle' });

// Wait a beat for WebGL to initialize and the canvas to render.
await page.waitForSelector('canvas', { timeout: 8000 });
await page.waitForTimeout(1500);

const results = [];
for (let i = 0; i < SCALES.length; i++) {
  const target = (i + 0.5) / SCALES.length;
  await page.evaluate((p) => {
    // Use the keyboard shortcut to jump precisely.
  }, target);
  await page.keyboard.press(String(i + 1));
  await page.waitForTimeout(900);
  const file = resolve(OUT, `${i}-${SCALES[i]}.png`);
  const buf = await page.screenshot({ path: file, fullPage: false });
  const size = statSync(file).size;
  results.push({ scale: SCALES[i], size, ok: size > 30_000 });
  console.log(`  ${i + 1}/${SCALES.length} ${SCALES[i]}: ${size.toLocaleString()} bytes${size > 30_000 ? '' : '  ⚠ small'}`);
}

await browser.close();

const allOk = results.every((r) => r.ok);
console.log(allOk ? '\n✓ all scenes rendered something' : '\n✗ at least one scene was blank');
process.exit(allOk ? 0 : 1);
