// quick dev screenshot helper: node scripts/shot.mjs <out.png> <w> <h> [jsSteps]
import { chromium } from '@playwright/test';
const [, , out, w = '1440', h = '900', steps = ''] = process.argv;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
page.on('console', (m) => { if (m.type() === 'error') console.log('console:', m.text().slice(0, 300)); });
page.on('pageerror', (e) => console.log('pageerror:', e.message.slice(0, 300)));
await page.goto('http://localhost:' + (process.env.PORT ?? '4173') + '/');
await page.waitForTimeout(800);
if (steps) await page.evaluate(steps);
await page.waitForTimeout(+(process.env.WAIT ?? 4000));
await page.screenshot({ path: out, timeout: 100000 });
await browser.close();
