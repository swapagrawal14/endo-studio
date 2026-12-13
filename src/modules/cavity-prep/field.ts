/**
 * Per-case fields sampled once over the region of interest of the voxel grid: the ideal
 * preparation, the caries, depth into dentin, and the tooth as it was before the bur touched it
 * (with a Class IV fracture already removed). Metrics compare the live grid against these.
 */
import type { V3 } from '../../core/types';
import type { ToothModel } from '../../anatomy/toothModel';
import type { VoxelGrid } from '../../anatomy/voxel';
import type { CavityCase } from '../../data/cavityCases';
import type { Material } from '../../data/cavityPrep';
import { buildIdeal, cariesSdf, type IdealPrep } from './geometry';

export interface PrepField {
  caseId: string;
  material: Material;
  grid: VoxelGrid;
  model: ToothModel;
  ideal: IdealPrep;
  i0: number; i1: number; j0: number; j1: number; k0: number; k1: number;
  /** ROI dimensions */
  ni: number; nj: number; nk: number;
  /** ROI index -> grid index */
  gidx: Int32Array;
  idealSdf: Float32Array;
  caries: Float32Array;
  /** mm into dentin (+) or still in enamel / outside (-), from the uncut surface */
  dent: Float32Array;
  /** grid.solid at the start of the preparation */
  base: Float32Array;
  /** whole-grid copy of the starting solid (for sampling) */
  baseGrid: Float32Array;
  /** remaining dentin thickness left by the ideal preparation itself (deep caries leaves less) */
  idealRdt: number;
}

const sdBox = (p: V3, min: V3, max: V3) => Math.max(min[0] - p[0], p[0] - max[0], min[1] - p[1], p[1] - max[1], min[2] - p[2], p[2] - max[2]);

/**
 * Reset the grid to the uncut tooth, apply the case's pre-existing loss (Class IV), and sample
 * the fields. Call once when a case + material is chosen.
 */
export function preparePrepField(grid: VoxelGrid, model: ToothModel, c: CavityCase, material: Material): PrepField {
  grid.reset();
  const ideal = buildIdeal(model, c, material);
  const loss = ideal.lesion.loss;
  const h = grid.h;
  if (loss) {
    for (let k = 1; k < grid.nz - 1; k++) for (let j = 1; j < grid.ny - 1; j++) for (let i = 1; i < grid.nx - 1; i++) {
      const d = sdBox(grid.pos(i, j, k), loss.min, loss.max);
      if (d < h) {
        const q = grid.idx(i, j, k);
        grid.solid[q] = Math.max(grid.solid[q], -d);
      }
    }
    grid.version++;
  }
  const toI = (x: number, a: 0 | 1 | 2) => Math.round((x - grid.origin[a]) / h);
  const lim = (v: number, n: number) => Math.max(1, Math.min(n - 2, v));
  const i0 = lim(toI(ideal.roiMin[0], 0), grid.nx), i1 = lim(toI(ideal.roiMax[0], 0), grid.nx);
  const j0 = lim(toI(ideal.roiMin[1], 1), grid.ny), j1 = lim(toI(ideal.roiMax[1], 1), grid.ny);
  const k0 = lim(toI(ideal.roiMin[2], 2), grid.nz), k1 = lim(toI(ideal.roiMax[2], 2), grid.nz);
  const ni = i1 - i0 + 1, nj = j1 - j0 + 1, nk = k1 - k0 + 1;
  const N = ni * nj * nk;
  const gidx = new Int32Array(N), idealSdf = new Float32Array(N), caries = new Float32Array(N), dent = new Float32Array(N), base = new Float32Array(N);
  let r = 0;
  for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++, r++) {
    const q = grid.idx(i, j, k);
    const p = grid.pos(i, j, k);
    gidx[r] = q;
    base[r] = grid.solid[q];
    if (grid.solid[q] < 0.6) {
      idealSdf[r] = ideal.sdf(p);
      caries[r] = cariesSdf(ideal.lesion, p);
    } else {
      idealSdf[r] = 9;
      caries[r] = 9;
    }
    dent[r] = -grid.outer0[q] - (p[2] > 0 ? model.enamelThickness(p[2]) : 0);
  }
  const f: PrepField = { caseId: c.id, material, grid, model, ideal, i0, i1, j0, j1, k0, k1, ni, nj, nk, gidx, idealSdf, caries, dent, base, baseGrid: grid.solid.slice(), idealRdt: 9 };
  // measure the ideal's own remaining dentin, then put the tooth back
  const saved = grid.solid.slice();
  carveIdeal(f);
  f.idealRdt = rdtOf(f).rdt;
  grid.solid.set(saved);
  grid.version++;
  return f;
}

/** carve the ideal preparation straight into the grid (the "Show me" demonstration), bevel included where indicated */
export function carveIdeal(f: PrepField, bevel = false): void {
  const g = f.grid;
  const br = bevel ? f.ideal.bevel?.range : null;
  const bw = br ? (br[0] + br[1]) / 2 : 0;
  for (let r = 0; r < f.gidx.length; r++) {
    const s = f.idealSdf[r];
    const q = f.gidx[r];
    if (s < g.h) g.solid[q] = Math.max(g.solid[q], -s);
    if (br && s > -0.2 && s < bw && f.dent[r] < 0 && f.base[r] < 0) {
      // bevel: a ramp from the full enamel thickness at the outline to the surface at the bevel width
      const depth = -g.outer0[q];
      const et = depth - f.dent[r];
      const allowed = et * (1 - Math.max(0, s) / bw);
      g.solid[q] = Math.max(g.solid[q], allowed - depth);
    }
  }
  g.version++;
}

/**
 * Remaining dentin thickness over the pulp: the smallest pulp distance at the cavity boundary
 * (removed voxels touching standing tooth). Exposure when the cavity opens into the pulp space.
 */
export function rdtOf(f: PrepField): { rdt: number; exposure: boolean } {
  const g = f.grid, solid = g.solid, h = g.h;
  const nb = [1, -1, g.nx, -g.nx, g.nx * g.ny, -g.nx * g.ny];
  let rdt = Infinity;
  for (let r = 0; r < f.gidx.length; r++) {
    if (f.base[r] >= 0) continue;
    const q = f.gidx[r];
    const cur = solid[q];
    if (cur < 0) continue;
    for (const o of nb) {
      const qn = q + o;
      if (g.pulp0[qn] < 0 && g.solid0[qn] >= 0) return { rdt: 0, exposure: true };
      if (solid[qn] < 0) { rdt = Math.min(rdt, g.pulp0[q] - Math.min(cur, h)); break; }
    }
  }
  return { rdt: isFinite(rdt) ? Math.max(0, Math.round(rdt * 100) / 100) : 9, exposure: false };
}
