// Smoke test: tour the hub + every world + every Cosmogram scale, screenshot each.
import { chromium } from 'playwright';
import { mkdirSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const URL = process.env.URL || 'http://localhost:5174/';
const OUT = resolve('./screenshots');
mkdirSync(OUT, { recursive: true });

const WORLDS = [
  { id: 'cosmogram', key: '1' },
  { id: 'jungle', key: '2' },
  { id: 'ocean', key: '3' },
  { id: 'blackhole', key: '4' },
  { id: 'tornado', key: '5' },
];
const COSMOGRAM_SCALES = ['galaxy', 'solar', 'earth', 'cell', 'dna'];

const browser = await chromium.launch({ args: ['--use-gl=swiftshader'] });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const page = await context.newPage();

page.on('pageerror', (err) => console.error('PAGE ERROR:', err.message));
page.on('console', (msg) => {
  if (msg.type() === 'error') console.error('CONSOLE ERROR:', msg.text());
});

console.log('navigating →', URL);
await page.goto(URL, { waitUntil: 'networkidle' });

// Hub
await page.waitForTimeout(900);
const hubFile = resolve(OUT, 'hub.png');
await page.screenshot({ path: hubFile });
console.log(`  hub: ${statSync(hubFile).size.toLocaleString()} bytes`);

const results = [];

for (const world of WORLDS) {
  // Enter the world
  await page.keyboard.press(world.key);
  await page.waitForSelector('canvas', { timeout: 6000 });
  await page.waitForTimeout(1600);

  if (world.id === 'cosmogram') {
    for (let i = 0; i < COSMOGRAM_SCALES.length; i++) {
      await page.keyboard.press(String(i + 1));
      await page.waitForTimeout(900);
      const file = resolve(OUT, `cosmogram-${i}-${COSMOGRAM_SCALES[i]}.png`);
      await page.screenshot({ path: file });
      const size = statSync(file).size;
      results.push({ where: `cosmogram/${COSMOGRAM_SCALES[i]}`, size, ok: size > 30_000 });
      console.log(`  cosmogram/${COSMOGRAM_SCALES[i]}: ${size.toLocaleString()} bytes`);
    }
  } else {
    const file = resolve(OUT, `${world.id}.png`);
    await page.screenshot({ path: file });
    const size = statSync(file).size;
    results.push({ where: world.id, size, ok: size > 30_000 });
    console.log(`  ${world.id}: ${size.toLocaleString()} bytes`);

    // Also test inspect open — click roughly the canvas center
    const box = await page.locator('canvas').boundingBox();
    if (box) {
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await page.waitForTimeout(500);
      const inspectFile = resolve(OUT, `${world.id}-inspect.png`);
      await page.screenshot({ path: inspectFile });
      const isize = statSync(inspectFile).size;
      console.log(`  ${world.id}-inspect: ${isize.toLocaleString()} bytes`);
      // Close inspect
      await page.keyboard.press('Escape');
      await page.waitForTimeout(300);
    }
  }

  // Back to hub for next iteration
  await page.keyboard.press('Escape');
  await page.waitForTimeout(700);
}

await browser.close();

const allOk = results.every((r) => r.ok);
console.log(allOk ? '\n✓ everything rendered' : '\n✗ at least one shot was blank');
process.exit(allOk ? 0 : 1);
