import { describe, expect, it } from 'vitest';
import { CAVITY_CASES, getCavityCase } from '../../../../data/cavityCases';
import { gradeDesign, materialForPrep } from './grade';

describe('cavity design (class + material)', () => {
  it('every case has an indicated material and a class I-V', () => {
    expect(CAVITY_CASES).toHaveLength(10);
    for (const c of CAVITY_CASES) {
      expect([1, 2, 3, 4, 5]).toContain(c.cls);
      expect(c.materials.amalgam.ok || c.materials.composite.ok).toBe(true);
    }
    for (const k of [1, 2, 3, 4, 5]) expect(CAVITY_CASES.some((c) => c.cls === k)).toBe(true);
  });
  it('right class and indicated material scores 100', () => {
    for (const c of CAVITY_CASES) {
      const mat = c.materials.composite.ok ? 'composite' : 'amalgam';
      expect(gradeDesign(c, c.cls, mat).score).toBe(100);
    }
  });
  it('wrong class loses the class marks; amalgam on a Class IV is not indicated', () => {
    const c4 = getCavityCase('c4-11-mi');
    expect(gradeDesign(c4, 3, 'composite').score).toBe(45);
    const r = gradeDesign(c4, 4, 'amalgam');
    expect(r.score).toBe(55);
    expect(r.feedback.some((f) => f.level === 'error' && f.text.includes('not indicated'))).toBe(true);
    expect(materialForPrep(c4, 'amalgam')).toBe('composite');
  });
  it('amalgam on the distal of a canine is accepted as an option', () => {
    const c = getCavityCase('c3-13-d');
    expect(gradeDesign(c, 3, 'amalgam').score).toBe(100);
    expect(materialForPrep(c, 'amalgam')).toBe('amalgam');
  });
});
