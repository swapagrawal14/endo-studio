// dev helper: render IOPA for a tooth/scenario: node scripts/xray.mjs out.png fdi scenario [files]
import { chromium } from '@playwright/test';
const [, , out, fdi = '36', scen = 'sip', files = ''] = process.argv;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('pageerror', (e) => console.log('pageerror:', e.message.slice(0, 300)));
await page.goto('http://localhost:4173/');
await page.evaluate(([f, sc]) => { const s = window.__endo.store.getState(); s.setView({ lite: true }); s.startModule('rct'); s.setTooth(+f); s.patch('case', { scenarioId: sc }); }, [fdi, scen]);
await page.waitForTimeout(1200);
await page.click('[data-testid=view-iopa]');
await page.waitForTimeout(2500);
const url = await page.evaluate(() => document.querySelector('.xray canvas').toDataURL('image/png'));
(await import('fs')).writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
await browser.close();
