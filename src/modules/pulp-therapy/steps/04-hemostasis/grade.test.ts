import { describe, expect, it } from 'vitest';
import { getPulpCase } from '../../../../data/pulpCases';
import { idealHemo } from '../../ideal';
import { gradeHemostasis } from './grade';

describe('haemostasis', () => {
  it('proceeds once bleeding stops (DPC)', () => {
    const c = getPulpCase('dpc-46');
    expect(gradeHemostasis('dpc', c, idealHemo('dpc', c)).score).toBe(100);
  });
  it('placing material on a bleeding pulp fails the decision', () => {
    const c = getPulpCase('dpc-46');
    expect(gradeHemostasis('dpc', c, { minutes: 1, paperPoints: 0, dressingWeeks: 0, agent: 'naoclPellet', decision: 'proceed' }).score).toBeLessThanOrEqual(40);
  });
  it('uncontrolled bleeding in a primary pulpotomy must be escalated after the limit', () => {
    const c = getPulpCase('pp-74-bleed');
    const ideal = idealHemo('pulpotomyPrimary', c);
    expect(ideal.decision).toBe('escalate');
    expect(gradeHemostasis('pulpotomyPrimary', c, ideal).score).toBe(100);
    expect(gradeHemostasis('pulpotomyPrimary', c, { ...ideal, decision: 'proceed' }).score).toBeLessThanOrEqual(40);
    expect(gradeHemostasis('pulpotomyPrimary', c, { ...ideal, minutes: 1 }).score).toBeLessThan(100);
  });
  it('escalating a controllable bleed is over-treatment', () => {
    const c = getPulpCase('pp-85');
    expect(gradeHemostasis('pulpotomyPrimary', c, { ...idealHemo('pulpotomyPrimary', c), decision: 'escalate' }).score).toBeLessThan(60);
  });
  it('ferric sulfate is fine in a primary pulpotomy but not in a permanent tooth', () => {
    const p = getPulpCase('pp-85'), q = getPulpCase('cvek-11');
    expect(gradeHemostasis('pulpotomyPrimary', p, { ...idealHemo('pulpotomyPrimary', p), agent: 'ferricSulfate' }).score).toBe(100);
    expect(gradeHemostasis('pulpotomyCvek', q, { ...idealHemo('pulpotomyCvek', q), agent: 'ferricSulfate' }).score).toBeLessThan(90);
  });
  it('apexification needs dry canals and a 1-2 week Ca(OH)2 dressing', () => {
    const c = getPulpCase('apex-11');
    expect(gradeHemostasis('apexification', c, idealHemo('apexification', c)).score).toBe(100);
    expect(gradeHemostasis('apexification', c, { ...idealHemo('apexification', c), dressing: 'none' }).score).toBe(50);
  });
});
