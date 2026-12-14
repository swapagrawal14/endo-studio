import { expect, test } from '@playwright/test';
import { openReport, playStep, startModule, stepIds, watchErrors } from './helpers';

// Full root canal treatment on the mandibular left first molar (36), every step
// played with its textbook "Show me" demonstration, ending on the report card.
test('RCT on 36: steps 01-10 via Show me, no console errors, report card', async ({ page }) => {
  const errors = watchErrors(page);
  await startModule(page, 'rct', 36);
  const ids = await stepIds(page);
  expect(ids).toEqual(['case', 'isolation', 'access', 'canals', 'wl', 'shaping', 'irrigation', 'conefit', 'obturation', 'restoration']);

  for (let i = 0; i < ids.length; i++) await playStep(page, i, ids[i]);

  const results = await openReport(page, ids);
  for (const id of ids) {
    expect(results[id].score, `${id} score`).toBeGreaterThan(0);
    expect(results[id].score, `${id} demo cap`).toBeLessThanOrEqual(60);
  }
  await expect(page.locator('.report, [data-testid="report"]').first()).toBeVisible();
  expect(errors, errors.join('\n')).toEqual([]);
});
