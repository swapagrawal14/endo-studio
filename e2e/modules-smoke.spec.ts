import { expect, test } from '@playwright/test';
import { openReport, playStep, startModule, stepIds, watchErrors } from './helpers';

// Lighter smoke runs for the other two playable modules.
for (const [moduleId, expected] of [
  ['cavity-prep', ['cavity-case', 'cavity-prep']],
  ['pulp-therapy', ['pt-case', 'pt-iso', 'pt-prep', 'pt-hemo', 'pt-material', 'pt-restore']],
] as const) {
  test(`${moduleId}: every step via Show me, report card, no console errors`, async ({ page }) => {
    const errors = watchErrors(page);
    await startModule(page, moduleId);
    const ids = await stepIds(page);
    expect(ids).toEqual([...expected]);
    for (let i = 0; i < ids.length; i++) await playStep(page, i, ids[i]);
    await openReport(page, ids);
    expect(errors, errors.join('\n')).toEqual([]);
  });
}
