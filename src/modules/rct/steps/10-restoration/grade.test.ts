import { describe, expect, it } from 'vitest';
import { barrierScore, barrierThickness, coverageScore, gpScore, gradeRestoration, sealScore, type RestorationInput } from './grade';

const molar: RestorationInput = {
  isAnterior: false, sealer: 'epoxy', obturated: true, gpCutMm: 1.5, orificeZ: [0.5, 0.4, 0.6], chamberCleaned: true,
  barrier: 'gic', core: 'composite', coverage: 'crown', xrayTaken: true,
};
const incisor: RestorationInput = { ...molar, isAnterior: true, orificeZ: [0.8], coverage: 'none' };

describe('coronal seal and restoration grading', () => {
  it('full marks for the textbook molar: GP 1.5 mm below the orifices, 2.5 mm GIC barrier, composite core, crown planned', () => {
    expect(barrierThickness(1.5)).toBe(2.5);
    expect(gradeRestoration(molar).score).toBe(100);
  });
  it('an onlay is as good as a crown on a molar; no cuspal coverage is an error', () => {
    expect(gradeRestoration({ ...molar, coverage: 'onlay' }).score).toBe(100);
    const r = gradeRestoration({ ...molar, coverage: 'none' });
    expect(r.feedback.some((f) => f.level === 'error' && /cuspal coverage/.test(f.text))).toBe(true);
    expect(r.score).toBe(82);
  });
  it('an unneeded post is flagged', () => {
    expect(coverageScore({ ...molar, coverage: 'postCoreCrown' })).toBe(0.6);
    expect(gradeRestoration({ ...molar, coverage: 'postCoreCrown' }).feedback.some((f) => /post/.test(f.text) && f.level === 'warn')).toBe(true);
  });
  it('anterior: composite only is ideal, a crown is not routine, GP above the CEJ discolours', () => {
    expect(gradeRestoration(incisor).score).toBe(100);
    expect(coverageScore({ ...incisor, coverage: 'crown' })).toBe(0.7);
    expect(gpScore({ ...incisor, gpCutMm: 0 })).toBe(0.5);
    expect(gradeRestoration({ ...incisor, gpCutMm: 0 }).feedback.some((f) => /CEJ/.test(f.text))).toBe(true);
    expect(sealScore({ ...incisor, core: 'amalgamCore' })).toBe(0.3);
  });
  it('GP left in the chamber and no barrier score low', () => {
    const r = gradeRestoration({ ...molar, gpCutMm: undefined, barrier: 'none' });
    expect(r.score).toBe(60);
    expect(r.feedback[0].level).toBe('error');
  });
  it('GP at the orifice is accepted but leaves only a thin barrier', () => {
    expect(gpScore({ ...molar, gpCutMm: 0 })).toBe(1);
    expect(barrierScore({ ...molar, gpCutMm: 0 })).toBeCloseTo(1 / 3, 5);
    expect(gpScore({ ...molar, gpCutMm: 4.5 })).toBe(0);
  });
  it('temporary only: graded lower, and thinner than 3.5 mm is an error', () => {
    expect(sealScore({ ...molar, core: 'temporaryOnly', temporaryMm: 4 })).toBeCloseTo(0.6, 5);
    const thin = gradeRestoration({ ...molar, core: 'temporaryOnly', temporaryMm: 2 });
    expect(thin.feedback.some((f) => f.level === 'error' && /3.5 mm/.test(f.text))).toBe(true);
  });
  it('ZOE sealer left under a bonded core is an error', () => {
    const r = gradeRestoration({ ...molar, sealer: 'zoe', chamberCleaned: false });
    expect(r.feedback.some((f) => f.level === 'error' && /eugenol/.test(f.text))).toBe(true);
    expect(sealScore({ ...molar, sealer: 'zoe', chamberCleaned: false })).toBe(0.5);
  });
  it('no final film costs its marks', () => {
    expect(gradeRestoration({ ...molar, xrayTaken: false }).score).toBe(90);
  });
});
