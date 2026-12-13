import { describe, expect, it } from 'vitest';
import { FDI_ALL, TEETH, getVariant } from './teeth';
import { CLINICAL } from './clinical';
import { SOURCES } from './citations';

describe('anatomy data', () => {
  it('covers all 32 permanent teeth with unique FDI and Universal numbers', () => {
    expect(FDI_ALL.length).toBe(32);
    expect(new Set(FDI_ALL.map((f) => TEETH[f].universal)).size).toBe(32);
    expect(TEETH[18].universal).toBe(1);
    expect(TEETH[38].universal).toBe(17);
    expect(TEETH[48].universal).toBe(32);
  });
  it('root counts match the textbook per class', () => {
    expect(TEETH[16].roots.length).toBe(3);
    expect(TEETH[26].roots.length).toBe(3);
    expect(TEETH[36].roots.length).toBe(2);
    expect(TEETH[14].roots.length).toBe(2);
    for (const f of [11, 12, 13, 15, 31, 32, 33, 34, 35]) expect(TEETH[f].roots.length).toBe(1);
  });
  it('has the canal variants the course teaches', () => {
    expect(getVariant(16, '4C').canals.map((c) => c.id)).toEqual(['MB1', 'MB2', 'DB', 'P']);
    expect(getVariant(36).canals.map((c) => c.id)).toEqual(['MB', 'ML', 'D']);
    expect(getVariant(36, '4C-MM').canals.map((c) => c.id)).toContain('MM');
    expect(getVariant(36, '4C-DL').canals.map((c) => c.id)).toContain('DL');
    expect(getVariant(31, 'I').canals.length).toBe(1);
    expect(getVariant(31, 'II').canals.length).toBe(2);
    expect(getVariant(14).canals.length).toBe(2);
  });
  it('mesial canals of lower molars and MB of upper molars are the curved ones', () => {
    const mb = getVariant(16, '4C').canals.find((c) => c.id === 'MB1')!;
    const p = getVariant(16, '4C').canals.find((c) => c.id === 'P')!;
    const m36 = getVariant(36).canals.find((c) => c.id === 'MB')!;
    const d36 = getVariant(36).canals.find((c) => c.id === 'D')!;
    expect(mb.curvatureDeg).toBeGreaterThanOrEqual(18);
    expect(m36.curvatureDeg).toBeGreaterThanOrEqual(18);
    expect(p.curvatureDeg).toBeLessThan(mb.curvatureDeg);
    expect(d36.curvatureDeg).toBeLessThan(m36.curvatureDeg);
  });
  it('average length = crown + root (Wheeler) for every tooth, and is plausible', () => {
    for (const f of FDI_ALL) {
      const t = TEETH[f];
      expect(t.avgLength.v).toBeCloseTo(t.crown.v.length + t.rootLength.v, 5);
      expect(t.avgLength.v).toBeGreaterThan(17);
      expect(t.avgLength.v).toBeLessThan(28.5);
    }
  });
  it('left and right antimeres share anatomy', () => {
    expect(TEETH[16].crown.v).toEqual(TEETH[26].crown.v);
    expect(TEETH[36].crown.v).toEqual(TEETH[46].crown.v);
  });
  it('every clinical constant cites a known source', () => {
    for (const [k, v] of Object.entries(CLINICAL)) {
      expect((v as any).src, k).toBeDefined();
      expect(SOURCES[(v as any).src as keyof typeof SOURCES], k).toBeDefined();
    }
  });
  it('working length target is 0.5-1 mm short of the radiographic apex', () => {
    expect(CLINICAL.wlShortOfRadiographicApex.v).toEqual([0.5, 1.0]);
  });
});
