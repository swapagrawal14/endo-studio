import { describe, expect, it } from 'vitest';
import { getToothModel } from '../anatomy/toothModel';
import { PRIMARY_FDI, SUCCESSORS, IMMATURE_KEY, isPrimary } from './pulpTeeth';
import { getTooth } from './teeth';
import { PULP_CASES } from './pulpCases';

describe('primary and immature teeth', () => {
  it('registers every primary molar with a successor bud clear of the tooth', () => {
    for (const f of PRIMARY_FDI) {
      const t = getTooth(f);
      expect(t.primary).toBeDefined();
      expect(isPrimary(f)).toBe(true);
      const m = getToothModel(f);
      const b = SUCCESSORS[f];
      expect(b).toBeDefined();
      // the bud centre sits between/below the roots, outside the tooth
      expect(m.outer(b.center[0], b.center[1], b.center[2])).toBeGreaterThan(0);
    }
  });
  it('immature teeth keep the real FDI number and have a wide apex', () => {
    for (const [fdi, key] of Object.entries(IMMATURE_KEY)) {
      const t = getTooth(key);
      expect(t.fdi).toBe(Number(fdi));
      const c = t.variants[0].canals[0];
      expect(c.rApex).toBeGreaterThanOrEqual(0.5);
      expect(t.rootLength.v).toBeLessThan(getTooth(Number(fdi)).rootLength.v);
    }
  });
  it('every case points at a registered tooth', () => {
    for (const c of PULP_CASES) expect(() => getTooth(c.tooth)).not.toThrow();
  });
});
