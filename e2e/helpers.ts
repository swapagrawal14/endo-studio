import { expect, type Page } from '@playwright/test';

/** Collects page errors and console errors so a test can assert there were none. */
export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`);
  });
  return errors;
}

/** Opens the app, starts a module on a tooth (lite view keeps SwiftShader fast). */
export async function startModule(page: Page, moduleId: string, fdi?: number) {
  await page.goto('/');
  await page.waitForFunction(() => !!(window as any).__endo);
  await page.evaluate(([id, f]) => {
    const s = (window as any).__endo.store.getState();
    s.setView({ lite: true });
    s.startModule(id);
    if (f) s.setTooth(f);
  }, [moduleId, fdi ?? 0] as const);
  await expect(page.locator('.rail-step').first()).toBeVisible();
  await page.waitForTimeout(800);
}

export async function stepIds(page: Page): Promise<string[]> {
  return page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.rail-step')].map((b) => b.dataset.step!));
}

/** Goes to step i, runs its "Show me" demo and waits for the step result card. */
export async function playStep(page: Page, i: number, id: string) {
  await page.evaluate((i) => (window as any).__endo.store.getState().goto(i), i);
  await page.waitForTimeout(400);
  await page.evaluate((id) => (window as any).__endo.demo(id), id);
  await expect.poll(() => page.evaluate((id) => (window as any).__endo.store.getState().results[id]?.score ?? null, id), { message: `step ${id} scored` }).not.toBeNull();
}

/** Opens the report card and checks every step has a score. */
export async function openReport(page: Page, ids: string[]) {
  await page.evaluate(() => (window as any).__endo.store.getState().setScreen('report'));
  await expect.poll(() => page.evaluate(() => (window as any).__endo.store.getState().screen)).toBe('report');
  const results = await page.evaluate(() => (window as any).__endo.store.getState().results);
  for (const id of ids) expect(results[id], `result for ${id}`).toBeTruthy();
  return results as Record<string, { score: number; demonstrated?: boolean }>;
}
