/**
 * Screenshot check for the built site (web/dist).
 * Needs Playwright: `npm i -D playwright && npx playwright install chromium` (not installed by default).
 * Usage: node scripts/screenshots.mjs [outDir]
 * Serves web/dist on a local port, opens it at 1440px (desktop) and 390px (mobile),
 * skips the preloader (?nopreload), waits for the hero intro, then saves full-page and hero shots.
 */
import http from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const dist = join(root, 'web', 'dist');
const outDir = resolve(process.argv[2] ?? join(root, 'screenshots'));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://x');
  let p = join(dist, decodeURIComponent(url.pathname));
  if (p.endsWith('/')) p = join(p, 'index.html');
  try {
    const body = await readFile(p);
    res.writeHead(200, { 'content-type': types[extname(p)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404).end('not found');
  }
});
await new Promise((r) => server.listen(4399, r));

const { chromium } = await import('playwright');
await mkdir(outDir, { recursive: true });
const browser = await chromium.launch();
const errors = [];
for (const [name, viewport, isMobile] of [['desktop-1440', { width: 1440, height: 900 }, false], ['mobile-390', { width: 390, height: 844 }, true]]) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: isMobile ? 2 : 1, isMobile, hasTouch: isMobile });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`${name} console: ${m.text()}`));
  await page.goto('http://localhost:4399/?nopreload', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2600); // hero intro
  if (!isMobile) await page.mouse.move(1000, 420); // let the canvas react to a cursor
  await page.waitForTimeout(600);
  await page.screenshot({ path: join(outDir, `${name}-hero.png`) });
  // Scroll through so every reveal fires, then capture the full page.
  const h = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < h; y += 500) {
    await page.evaluate((yy) => window.scrollTo(0, yy), y);
    await page.waitForTimeout(120);
  }
  await page.waitForTimeout(1200);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(800);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (overflow > 0) errors.push(`${name}: horizontal overflow of ${overflow}px`);
  await page.screenshot({ path: join(outDir, `${name}-full.png`), fullPage: true });
  if (isMobile) {
    await page.click('button[aria-controls="mobile-menu"]');
    await page.waitForTimeout(700);
    await page.screenshot({ path: join(outDir, `${name}-menu.png`) });
  }
  await ctx.close();
}
// Preloader frame (mid-animation)
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto('http://localhost:4399/', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1100);
  await page.screenshot({ path: join(outDir, 'preloader-1440.png') });
  await ctx.close();
}
await browser.close();
server.close();
console.log(errors.length ? `Issues:\n${errors.join('\n')}` : 'No page errors, no horizontal overflow.');
console.log(`Saved to ${outDir}`);
