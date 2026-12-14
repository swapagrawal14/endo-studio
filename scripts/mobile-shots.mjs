// Mobile check: node scripts/mobile-shots.mjs <outDir> [w] [h] [filter]
import { chromium } from '@playwright/test';
const [, , out = 'shots', w = '412', h = '915', filter = ''] = process.argv;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1, hasTouch: +w < 900, isMobile: +w < 900 });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('pageerror:', e.message.slice(0, 300)));
await page.goto('http://localhost:' + (process.env.PORT ?? '4173') + '/');
await page.waitForTimeout(1000);
const wait = +(process.env.WAIT ?? 2500);
async function check(name) {
  const r = await page.evaluate(() => {
    const vw = window.innerWidth;
    const over = [];
    for (const el of document.querySelectorAll('body *')) {
      const b = el.getBoundingClientRect();
      if (b.width === 0 || b.height === 0) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none') continue;
      if (b.right > vw + 1 || b.left < -1) {
        // ignore elements inside a horizontally scrolling container
        let p = el.parentElement, clipped = false;
        while (p) { const ps = getComputedStyle(p); if (/(auto|scroll|hidden)/.test(ps.overflowX) && p.getBoundingClientRect().right <= vw + 1) { clipped = true; break; } p = p.parentElement; }
        if (!clipped) over.push((el.className && typeof el.className === 'string' ? el.className : el.tagName).slice(0, 40) + ` [${Math.round(b.left)},${Math.round(b.right)}]`);
      }
    }
    const small = [];
    for (const el of document.querySelectorAll('.panel *, .topbar *, .home *')) {
      if (!el.childNodes.length || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      const fs = parseFloat(getComputedStyle(el).fontSize);
      const b = el.getBoundingClientRect();
      if (fs < 11 && b.width > 0) small.push(`${(el.className || el.tagName).toString().slice(0, 25)}:${fs}`);
    }
    const de = document.scrollingElement;
    const tb = document.querySelector('.topbar')?.getBoundingClientRect();
    const panel = document.querySelector('.panel')?.getBoundingClientRect();
    return { hscroll: de.scrollWidth > vw, over: over.slice(0, 8), small: [...new Set(small)].slice(0, 8), panelTop: panel ? Math.round(panel.top) : null, tbBottom: tb ? Math.round(tb.bottom) : null };
  });
  await page.screenshot({ path: `${out}/${name}.png`, timeout: 120000 });
  console.log(name, JSON.stringify(r));
}
const store = (js) => page.evaluate(js);
const jobs = [];
jobs.push(['home', async () => {}]);
const mods = { rct: 10, 'cavity-prep': 2, 'pulp-therapy': 6 };
for (const [m, n] of Object.entries(mods)) for (let i = 0; i < n; i++) jobs.push([`${m}-${String(i + 1).padStart(2, '0')}`, async () => {
  await store(`(() => { const s = window.__endo.store.getState(); if (s.moduleId !== '${m}' || s.screen !== 'procedure') s.startModule('${m}'); window.__endo.store.getState().goto(${i}); })()`);
}]);
for (const [name, fn] of jobs) {
  if (filter && !new RegExp(filter).test(name)) continue;
  if (name === 'home') { await page.waitForTimeout(500); await check(name); continue; }
  await fn();
  await page.waitForTimeout(wait);
  await check(name);
}
await browser.close();
