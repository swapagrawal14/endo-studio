import { describe, expect, it } from 'vitest';
import { gradeCase } from './grade';

describe('case grading', () => {
  it('full marks for the right diagnosis with the IOPA read', () => {
    const r = gradeCase({ fdi: 36, variantId: '3C', scenarioId: 'sip', pulpChoice: 'symptomaticIrreversiblePulpitis', apicalChoice: 'normalApical', viewedIopa: true });
    expect(r.score).toBe(100);
  });
  it('penalises a wrong apical call', () => {
    const r = gradeCase({ fdi: 36, variantId: '3C', scenarioId: 'aap', pulpChoice: 'pulpNecrosis', apicalChoice: 'normalApical', viewedIopa: true });
    expect(r.score).toBe(65);
  });
});
