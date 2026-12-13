import { describe, expect, it } from 'vitest';
import { getToothModel } from '../../../../anatomy/toothModel';
import { VoxelGrid } from '../../../../anatomy/voxel';
import { computeAccessMetrics, idealAccessStrokes, idealOutline } from './metrics';
import { gradeAccess } from './grade';

function carve(g: VoxelGrid, s: { a: any; b: any; r: number }[]) { for (const k of s) g.carveCapsule(k.a, k.b, k.r); }

describe('access cavity carving and grading', () => {
  it('uncut tooth has no unroofing', () => {
    const m = getToothModel(36);
    const g = new VoxelGrid(m);
    const r = computeAccessMetrics(g, m);
    expect(r.unroofed).toBe(0);
    expect(r.removedMm3).toBe(0);
  });
  for (const fdi of [36, 16, 46, 14, 11, 41, 33]) {
    it(`textbook access on ${fdi} scores well`, () => {
      const m = getToothModel(fdi);
      const g = new VoxelGrid(m);
      carve(g, idealAccessStrokes(g, m));
      const r = computeAccessMetrics(g, m);
      expect(r.perforation).toBe(false);
      expect(r.unroofed).toBeGreaterThan(0.85);
      expect(r.straightLine).toBe(1);
      expect(r.gouge).toBeLessThanOrEqual(0.5);
      expect(gradeAccess(r, 'x').score).toBeGreaterThan(80);
    });
  }
  it('drilling through the furcation of 36 is a perforation', () => {
    const m = getToothModel(36);
    const g = new VoxelGrid(m);
    g.carveCapsule([0, 0, 9], [0, 0, -6], 0.6);
    const r = computeAccessMetrics(g, m);
    expect(r.perforation).toBe(true);
    expect(r.perforationSite).toBe('furcation');
    expect(gradeAccess(r, 'x').score).toBeLessThanOrEqual(35);
  });
  it('maxillary molar outline is a triangle/rhomboid, mandibular a trapezoid-like hull', () => {
    expect(idealOutline(getToothModel(16, '3C')).length).toBeGreaterThan(3);
    expect(idealOutline(getToothModel(46)).length).toBeGreaterThan(3);
  });
});
