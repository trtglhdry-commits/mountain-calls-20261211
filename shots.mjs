// Screenshot driver for When the Mountain Calls: serves game/ on
// localhost:8080, opens each scene from shots.json, waits for the game's
// own __shotReady flag, and writes a real render to screenshots/.
// Run: node serve.ts --port 8080 (in the background) && node shots.mjs
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';

const CHROME = '/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const shots = JSON.parse(readFileSync('./shots.json', 'utf8'));

const browser = await chromium.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
const errors = [];
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
page.on('pageerror', (err) => errors.push(String(err)));
for (const shot of shots) {
  await page.goto(`http://localhost:8080/${shot.query}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__shotReady === true, { timeout: 30000 });
  await page.screenshot({ path: `./screenshots/${shot.name}`, type: 'jpeg', quality: 82 });
  console.log(`shot ${shot.name} done`);
}
console.log(errors.length === 0 ? 'NO CONSOLE ERRORS' : `ERRORS:\n${errors.join('\n')}`);
await browser.close();
if (errors.length > 0) process.exit(1);
