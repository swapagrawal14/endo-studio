// dev helper: node scripts/walk.mjs <out.png> <w> <h> <fdi> <upToStepIndex> [drill]
import { chromium } from '@playwright/test';
const [, , out, w = '1440', h = '900', fdi = '36', upTo = '2', extra = ''] = process.argv;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.log('pageerror:', e.message.slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error' || m.text().startsWith('[dbg]')) console.log('console:', m.text().slice(0, 300)); });
await page.goto('http://localhost:' + (process.env.PORT ?? '4173') + '/');
await page.evaluate(([f, lite]) => { const s = window.__endo.store.getState(); s.setView({ lite: lite === '1' }); s.startModule('rct'); s.setTooth(+f); }, [fdi, process.env.LITE ?? '1']);
await page.waitForTimeout(1500);
const ids = await page.evaluate(() => [...document.querySelectorAll('.rail-step')].map((b) => b.dataset.step));
for (let i = 0; i < +upTo; i++) {
  await page.evaluate((i) => window.__endo.store.getState().goto(i), i);
  await page.waitForTimeout(500);
  await page.evaluate((id) => window.__endo.demo(id), ids[i]);
  await page.waitForTimeout(700);
}
await page.evaluate((i) => window.__endo.store.getState().goto(i), +upTo);
await page.waitForTimeout(1500);
if (extra === 'drill') {
  const box = await page.locator('canvas').boundingBox();
  const cx = box.x + box.width * 0.42, cy = box.y + box.height * 0.5;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  for (let k = 0; k < 40; k++) { await page.mouse.move(cx + Math.sin(k / 4) * 18, cy + Math.cos(k / 4) * 12); await page.waitForTimeout(60); }
  await page.mouse.up();
  await page.waitForTimeout(800);
}
if (process.env.JS) await page.evaluate(process.env.JS);
await page.waitForTimeout(+(process.env.WAIT ?? 2500));
await page.screenshot({ path: out, timeout: 100000 });
console.log('state', await page.evaluate(() => JSON.stringify(window.__endo.store.getState().proc.access.metrics ?? {})));
await browser.close();
