import { describe, expect, it } from 'vitest';
import type { V3 } from '../../../../core/types';
import { getToothModel } from '../../../../anatomy/toothModel';
import { VoxelGrid } from '../../../../anatomy/voxel';
import { CAVITY_CASES, getCavityCase } from '../../../../data/cavityCases';
import { CAVITY, type Material } from '../../../../data/cavityPrep';
import { carveIdeal, preparePrepField, type PrepField } from '../../field';
import { computeCavityMetrics } from '../../metrics';
import { prepContext } from '../../context';
import { burCapsules, getBur, type BurId } from '../../burs';
import { grooveY } from '../../geometry';
import { gradePrep } from './grade';

const grids = new Map<number, VoxelGrid>();
function field(id: string, mat: Material): PrepField {
  const c = getCavityCase(id);
  const m = getToothModel(c.fdi);
  let g = grids.get(c.fdi);
  if (!g) { g = new VoxelGrid(m); grids.set(c.fdi, g); }
  return preparePrepField(g, m, c, mat);
}
const grade = (f: PrepField, burs: BurId[] = ['b245'], nb = 0) => {
  const m = computeCavityMetrics(f);
  return { m, r: gradePrep(m, prepContext(f, getCavityCase(f.caseId), burs, nb)) };
};
function stroke(f: PrepField, id: BurId, tip: V3, d: V3 = [0, 0, -1]) {
  for (const c of burCapsules(getBur(id), tip, d)) f.grid.carveCapsule(c.a, c.b, c.r);
}

describe('cavity preparation grading', () => {
  it('an untouched tooth scores 0 and measures nothing', () => {
    const f = field('c1-36-occ', 'amalgam');
    const { m, r } = grade(f);
    expect(m.removedMm3).toBe(0);
    expect(r.score).toBe(0);
  });

  for (const c of CAVITY_CASES) for (const mat of ['amalgam', 'composite'] as const) {
    if (!c.materials[mat].allowed) continue;
    it(`the ideal ${mat} preparation for ${c.id} scores at least 90`, () => {
      const f = field(c.id, mat);
      carveIdeal(f, true);
      const { m, r } = grade(f, mat === 'amalgam' ? ['b245'] : ['round']);
      expect(m.exposure).toBe(false);
      expect(m.cariesLeftMm3).toBeLessThanOrEqual(CAVITY.cariesLeftToleranceMm3.v);
      expect(m.outlineCoverage).toBeGreaterThan(0.95);
      expect(r.score).toBeGreaterThanOrEqual(90);
    });
  }

  it('Class I amalgam: the ideal floor sits 0.05-0.6 mm into dentin and the isthmus is about a quarter of the ICD', () => {
    const f = field('c1-36-occ', 'amalgam');
    carveIdeal(f);
    const { m } = grade(f);
    const pulpal = m.floors.find((x) => x.id === 'pulpal')!;
    expect(pulpal.depth).toBeGreaterThanOrEqual(CAVITY.amalgamDepthAcceptMm.v[0]);
    expect(pulpal.depth).toBeLessThanOrEqual(CAVITY.amalgamDepthAcceptMm.v[1]);
    expect(m.isthmus!.mean / m.isthmus!.icd).toBeLessThan(CAVITY.isthmusLimitFractionICD.v);
    for (const r of m.ridges) expect(r.mm).toBeGreaterThanOrEqual(CAVITY.marginalRidgeMolarMm.v);
  });

  it('a No. 245 bur run along the fissures leaves facial and lingual walls that converge occlusally', () => {
    const f = field('c1-36-occ', 'amalgam');
    const m = f.model, zF = f.ideal.occlusal!.zFloor, x0 = f.ideal.occlusal!.x0, x1 = f.ideal.occlusal!.x1;
    for (let x = x0; x <= x1; x += 0.1) for (const dy of [-0.2, 0, 0.2]) stroke(f, 'b245', [x, grooveY(m, x) + dy, zF]);
    const { m: met } = grade(f);
    expect(met.walls.length).toBe(2);
    for (const w of met.walls) {
      expect(w.deg).toBeGreaterThan(CAVITY.amalgamWallConvergenceDeg.v[0]);
      expect(w.deg).toBeLessThan(CAVITY.amalgamWallConvergenceDeg.v[1]);
    }
  });

  it('a floor left in enamel is flagged and costs marks', () => {
    const f = field('c1-36-occ', 'amalgam');
    carveIdeal(f);
    // fill the floor back up by 0.8 mm (restore the starting solid there)
    const g = f.grid, zF = f.ideal.occlusal!.zFloor;
    for (let r = 0; r < f.gidx.length; r++) {
      const q = f.gidx[r];
      const z = g.origin[2] + Math.floor(q / (g.nx * g.ny)) * g.h;
      if (z < zF + 0.8 && f.caries[r] > 0.3) g.solid[q] = f.base[r];
    }
    const { m, r } = grade(f);
    expect(m.floors[0].depth).toBeLessThan(CAVITY.amalgamDepthAcceptMm.v[0]);
    expect(r.feedback.some((x) => x.text.includes('Pulpal floor') && x.level !== 'good')).toBe(true);
    expect(r.score).toBeLessThan(90);
  });

  it('drilling into the pulp is an exposure, capped at 40', () => {
    const f = field('c1-36-occ', 'amalgam');
    carveIdeal(f);
    stroke(f, 'b245', [0, 0, 1.5]);
    const { m, r } = grade(f);
    expect(m.exposure).toBe(true);
    expect(r.score).toBeLessThanOrEqual(40);
  });

  it('soft caries left behind is flagged', () => {
    const f = field('c1-36-occ', 'amalgam');
    carveIdeal(f);
    for (let r = 0; r < f.gidx.length; r++) if (f.caries[r] < -0.1) f.grid.solid[f.gidx[r]] = f.base[r];
    const { m, r } = grade(f);
    expect(m.cariesLeftMm3).toBeGreaterThan(CAVITY.cariesLeftToleranceMm3.v);
    expect(r.feedback.some((x) => /[Cc]aries/.test(x.text) && x.level !== 'good')).toBe(true);
  });

  it('an over-wide isthmus (beyond one-third of the ICD) is an error', () => {
    const f = field('c1-36-occ', 'amalgam');
    carveIdeal(f);
    const m = f.model, zF = f.ideal.occlusal!.zFloor, I = f.ideal.isthmus!;
    for (let x = I.span[0]; x <= I.span[1]; x += 0.2) for (const dy of [-1.2, 1.2]) stroke(f, 'b245', [x, grooveY(m, x) + dy, zF + 0.1]);
    const { m: met, r } = grade(f);
    expect(met.isthmus!.max).toBeGreaterThan(I.limit);
    expect(r.feedback.some((x) => x.text.startsWith('Isthmus') && x.level === 'error')).toBe(true);
  });

  it('Class II: a box that stays inside the contact is graded as not clearing it', () => {
    const f = field('c2-36-mo', 'amalgam');
    // carve only the occlusal part of the ideal (stop short of the mesial surface)
    const B = f.ideal.box!;
    const g = f.grid;
    for (let r = 0; r < f.gidx.length; r++) {
      const q = f.gidx[r];
      const x = g.origin[0] + (q % g.nx) * g.h;
      if (f.idealSdf[r] < g.h && B.dir * (x - B.xAxial) < -0.2) g.solid[q] = Math.max(g.solid[q], -f.idealSdf[r]);
    }
    const { r } = grade(f);
    expect(r.feedback.some((x) => x.level === 'error' && /box|contact/.test(x.text))).toBe(true);
    expect(r.score).toBeLessThan(85);
  });

  it('Class II: nicking the adjacent tooth costs 15 marks', () => {
    const f = field('c2-36-mo', 'amalgam');
    carveIdeal(f);
    const a = grade(f).r.score, b = grade(f, ['b245'], 0.2).r.score;
    expect(a - b).toBe(15);
  });

  it('Class III composite without a bevel is reminded to bevel; a bevel on amalgam is an error', () => {
    const f = field('c3-11-m', 'composite');
    carveIdeal(f, false);
    const { r } = grade(f, ['round']);
    expect(r.feedback.some((x) => x.text.startsWith('No enamel bevel'))).toBe(true);
    const fa = field('c5-36-b', 'amalgam');
    carveIdeal(fa);
    // bevel the margin with an enamel-only cut 0.4-1 mm outside the outline
    for (let r2 = 0; r2 < fa.gidx.length; r2++) {
      const s = fa.idealSdf[r2];
      if (s > 0.4 && s < 1 && fa.dent[r2] < -0.25 && fa.base[r2] < 0 && -fa.grid.outer0[fa.gidx[r2]] < 0.4) fa.grid.solid[fa.gidx[r2]] = 0.1;
    }
    const ga = grade(fa);
    expect(ga.r.feedback.some((x) => x.text.startsWith('Bevelled amalgam margin'))).toBe(true);
  });
});
