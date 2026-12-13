import { describe, expect, it } from 'vitest';
import { getToothModel } from '../../../../anatomy/toothModel';
import { gradeWL, idealWL, locatorReading, shortOfApex } from './grade';

describe('working length', () => {
  const m = getToothModel(36);
  const mk = (wl: (c: any) => number, extra = {}) => {
    const canals: any = {};
    for (const c of m.canals) canals[c.spec.id] = { found: true, negotiated: true, wl: wl(c) };
    return { canals, extirpated: true, explorerTaps: 3, missedTaps: 0, wlExposures: 1, locatorUsed: true, ...extra };
  };
  it('the ideal WL is 0.5-1 mm short of the radiographic apex', () => {
    for (const c of m.canals) {
      const d = shortOfApex(c, idealWL(c));
      expect(d).toBeGreaterThanOrEqual(0.5);
      expect(d).toBeLessThanOrEqual(1.0);
    }
  });
  it('apex locator reads 0 at the foramen, which sits ~0.5 mm short of the apex', () => {
    const c = m.canals[0];
    expect(locatorReading(c, c.canalLen)).toBe(0);
    expect(c.apexLen - c.canalLen).toBeCloseTo(0.5, 1);
  });
  it('full marks at the ideal WL with locator and radiograph', () => {
    expect(gradeWL(mk(idealWL), m.canals).score).toBe(100);
  });
  it('zero for the canal part when beyond the apex', () => {
    expect(gradeWL(mk((c) => c.apexLen + 1), m.canals).score).toBe(30);
  });
  it('partial credit 1.5 mm short', () => {
    const s = gradeWL(mk((c) => c.apexLen - 1.5), m.canals).score;
    expect(s).toBeGreaterThan(30);
    expect(s).toBeLessThan(100);
  });
});
