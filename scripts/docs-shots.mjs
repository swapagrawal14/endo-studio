// Desktop documentation screenshots (1440x900) into docs/screens.
// Needs the production preview running: npx vite preview --host 127.0.0.1 --port 4317
// usage: node scripts/docs-shots.mjs [group ...]   groups: home rct cavity pulp   (default: all)
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const OUT = 'docs/screens';
const BASE = `http://127.0.0.1:${process.env.PORT ?? '4317'}/`;
const LITE = process.env.LITE === '1';
const groups = process.argv.slice(2).length ? process.argv.slice(2) : ['home', 'rct', 'cavity', 'pulp'];
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function fresh() {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.log('pageerror:', e.message.slice(0, 200)));
  page.on('console', (m) => { if (m.type() === 'error') console.log('console:', m.text().slice(0, 200)); });
  await page.goto(BASE);
  await page.waitForFunction(() => !!window.__endo);
  await wait(1500);
  return page;
}
const S = (page, js, arg) => page.evaluate(js, arg);
const shot = async (page, name, settle = 2500) => { await wait(settle); await page.screenshot({ path: `${OUT}/${name}.png`, timeout: 100000 }); console.log('shot', name); };
async function start(page, id, fdi) {
  await S(page, ([id, fdi, lite]) => { const s = window.__endo.store.getState(); s.setView({ lite }); s.startModule(id); if (fdi) s.setTooth(fdi); }, [id, fdi ?? 0, LITE]);
  await wait(1500);
  return S(page, () => [...document.querySelectorAll('.rail-step')].map((b) => b.dataset.step));
}
async function play(page, i, id) {
  await S(page, (i) => window.__endo.store.getState().goto(i), i);
  await wait(500);
  await S(page, (id) => window.__endo.demo(id), id);
  for (let k = 0; k < 60; k++) { if (await S(page, (id) => !!window.__endo.store.getState().results[id], id)) break; await wait(250); }
}
// back from the result card to the step's working panel, keeping the work done
async function review(page) {
  const b = page.getByRole('button', { name: /Review step/ });
  if (await b.count()) await b.first().click();
}

if (groups.includes('home')) {
  const page = await fresh();
  await shot(page, 'home', 3000);
  await page.evaluate(() => document.querySelector('.modules')?.scrollIntoView({ block: 'start' }));
  await shot(page, 'home-modules', 1500);
  await page.close();
}

if (groups.includes('rct')) {
  const page = await fresh();
  const ids = await start(page, 'rct', 36);
  for (let i = 0; i < ids.length; i++) {
    await play(page, i, ids[i]);
    await review(page);
    await shot(page, `rct-${String(i + 1).padStart(2, '0')}`);
  }
  // the final post-operative IOPA sits at the bottom of the step 10 panel
  await S(page, () => { const f = [...document.querySelectorAll('figure.xray')].pop(); f?.scrollIntoView({ block: 'center' }); });
  await shot(page, 'rct-final-film', 3000);
  await S(page, () => window.__endo.store.getState().setScreen('report'));
  await shot(page, 'rct-report', 3000);
  await page.close();
}

// final film only: play the RCT in lite mode (fast), then switch to the full render for the shot
if (groups.includes('final')) {
  const page = await fresh();
  await S(page, () => window.__endo.store.getState().setView({ lite: true }));
  const ids = await S(page, () => { const s = window.__endo.store.getState(); s.startModule('rct'); s.setTooth(36); return null; }).then(() => wait(1500)).then(() => S(page, () => [...document.querySelectorAll('.rail-step')].map((b) => b.dataset.step)));
  for (let i = 0; i < ids.length; i++) await play(page, i, ids[i]);
  await review(page);
  await S(page, () => window.__endo.store.getState().setView({ lite: false }));
  await S(page, () => { const f = [...document.querySelectorAll('figure.xray')].pop(); f?.scrollIntoView({ block: 'center' }); });
  await shot(page, 'rct-final-film', 4000);
  await page.close();
}

if (groups.includes('cavity')) {
  const page = await fresh();
  const ids = await start(page, 'cavity-prep');
  await shot(page, 'cavity-design');
  await play(page, 0, ids[0]);
  // the textbook preparation cut by "Show me", back on the working panel with the bur tray
  await play(page, 1, ids[1]); await review(page);
  await shot(page, 'cavity-drill');
  await S(page, () => window.__endo.store.getState().setScreen('report'));
  await shot(page, 'cavity-report', 3000);
  await page.close();
}

if (groups.includes('pulp')) {
  const page = await fresh();
  const ids = await start(page, 'pulp-therapy');
  for (let i = 0; i < 3; i++) await play(page, i, ids[i]);
  await play(page, 3, ids[3]); await review(page);
  await shot(page, 'pulp-haemostasis');
  await play(page, 4, ids[4]); await review(page);
  await shot(page, 'pulp-material');
  await play(page, 5, ids[5]);
  await S(page, () => window.__endo.store.getState().setScreen('report'));
  await shot(page, 'pulp-radiograph', 3000);
  await page.close();
}
await browser.close();
