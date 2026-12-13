import { describe, expect, it } from 'vitest';
import { getToothModel } from '../../../../anatomy/toothModel';
import { gradeCanals, negotiationOk } from './grade';

describe('canal location grading', () => {
  const m = getToothModel(16, '4C');
  it('rewards finding all four canals incl. MB2 and scouting properly', () => {
    const canals: any = {};
    for (const c of m.canals) canals[c.spec.id] = { found: true, negotiated: true, negotiation: { size: 10, motion: 'watchWinding', precurved: true, forced: false } };
    expect(gradeCanals({ canals, extirpated: true, explorerTaps: 4, missedTaps: 0 }, m.canals).score).toBe(100);
  });
  it('missing MB2 costs more than missing a regular canal', () => {
    const base = (miss: string) => {
      const canals: any = {};
      for (const c of m.canals) canals[c.spec.id] = { found: c.spec.id !== miss, negotiated: false };
      return gradeCanals({ canals, extirpated: true, explorerTaps: 4, missedTaps: 0 }, m.canals).score;
    };
    expect(base('MB2')).toBeLessThan(base('P'));
  });
  it('flags a #25 forced file', () => {
    const o = negotiationOk(m.canals[0], { size: 25, motion: 'filing', precurved: false, forced: true });
    expect(o.sizeOk || o.motionOk || o.forcedOk).toBe(false);
  });
  it('MB canal of 16 is curved enough to need precurving', () => {
    expect(m.canals.find((c) => c.spec.id === 'MB1')!.spec.curvatureDeg).toBeGreaterThanOrEqual(10);
  });
});
