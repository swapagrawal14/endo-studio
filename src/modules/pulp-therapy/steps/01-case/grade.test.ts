import { describe, expect, it } from 'vitest';
import { getPulpCase } from '../../../../data/pulpCases';
import { gradeCase } from './grade';

describe('pulp therapy case step', () => {
  it('full marks for the AAPD answer', () => {
    const c = getPulpCase('pp-85');
    expect(gradeCase(c, { procChoice: 'pulpotomyPrimary', dxChoice: 'reversible', viewedXray: true }).score).toBe(100);
  });
  it('partial credit for a defensible alternative, none for a contraindicated one', () => {
    const c = getPulpCase('pp-85');
    const alt = gradeCase(c, { procChoice: 'pulpectomyPrimary', dxChoice: 'reversible', viewedXray: true }).score;
    const wrong = gradeCase(c, { procChoice: 'dpc', dxChoice: 'reversible', viewedXray: true }).score;
    expect(alt).toBeGreaterThan(wrong);
    expect(alt).toBeLessThan(100);
  });
  it('pulpotomy on a tooth with a sinus tract scores low', () => {
    const c = getPulpCase('pe-84');
    expect(gradeCase(c, { procChoice: 'pulpotomyPrimary', dxChoice: 'reversible', viewedXray: true }).score).toBeLessThan(30);
  });
});
