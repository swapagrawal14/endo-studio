/**
 * Live measurements of the preparation on the carved voxel grid, against the ideal for the case.
 * Pure: takes the grid + the per-case field, returns plain numbers for the meters and the grader.
 */
import type { V3 } from '../../core/types';
import { CAVITY } from '../../data/cavityPrep';
import { axisOf, columnSurface, grooveY, intercuspal } from './geometry';
import { rdtOf, type PrepField } from './field';

export interface FloorMetric {
  id: 'pulpal' | 'axial';
  label: string;
  /** median depth into dentin over the cut part of the floor, mm (negative = still in enamel) */
  depth: number;
  min: number;
  max: number;
  /** fraction of the ideal floor area that has been cut to at least the DEJ - 0.1 mm */
  coverage: number;
  target: [number, number];
  ideal: number;
}

export interface WallMetric {
  name: string;
  /** + converges toward the surface (retentive), - diverges */
  deg: number;
}

export interface CavityMetrics {
  removedMm3: number;
  /** ideal outline at the surface that has been opened, 0..1 */
  outlineCoverage: number;
  /** furthest cut beyond the ideal outline at the surface, mm (0 = within tolerance) */
  overExtMm: number;
  /** removed volume outside the ideal (beyond tolerance, bevel excluded), 0..1 */
  overVolFrac: number;
  floors: FloorMetric[];
  /** deepest point of the cut into dentin, mm */
  deepestIntoDentin: number;
  /** remaining dentin thickness over the pulp, mm (0 when exposed) */
  rdtMm: number;
  exposure: boolean;
  isthmus: null | { mean: number; max: number; icd: number; frac: number };
  walls: WallMetric[];
  ridges: { side: 1 | -1; mm: number }[];
  box: null | { facial: number; lingual: number; gingival: number };
  cariesLeftMm3: number;
  cariesTotalMm3: number;
  cariesAtDEJLeftMm3: number;
  unsupportedMm2: number;
  bevel: null | { widthMm: number; coverage: number };
  /** bevelled (enamel-only) margin cut where no bevel is indicated, mm² */
  unwantedBevelMm2: number;
}

const median = (a: number[]) => {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const r2 = (x: number) => Math.round(x * 100) / 100;

/** march from `a` along unit `d` up to `len`, return the distance where `f` first goes negative (sub-voxel), or -1 */
function firstNeg(f: (p: V3) => number, a: V3, d: V3, len: number, step: number): number {
  let prev = f(a);
  if (prev < 0) return 0;
  for (let t = step; t <= len; t += step) {
    const p: V3 = [a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t];
    const v = f(p);
    if (v < 0) {
      let lo = t - step, hi = t;
      for (let i = 0; i < 10; i++) {
        const m = (lo + hi) / 2;
        if (f([a[0] + d[0] * m, a[1] + d[1] * m, a[2] + d[2] * m]) < 0) hi = m; else lo = m;
      }
      return (lo + hi) / 2;
    }
    prev = v;
  }
  void prev;
  return -1;
}

export function computeCavityMetrics(f: PrepField): CavityMetrics {
  const g = f.grid, m = f.model, ideal = f.ideal;
  const h = g.h, h3 = h * h * h, h2 = h * h;
  const sx = 1, sy = g.nx, sz = g.nx * g.ny;
  const tol = CAVITY.outlineToleranceMm.v;
  const bevelRange = ideal.bevel?.range ?? null;
  const solid = g.solid;
  const now = (p: V3) => g.sample(solid, p[0], p[1], p[2]);
  const was = (p: V3) => g.sample(f.baseGrid, p[0], p[1], p[2]);

  let removed = 0, removedOut = 0;
  let idealSurf = 0, idealSurfCut = 0, overExt = 0;
  let deepest = -9;
  let cariesTot = 0, cariesLeft = 0, cariesDEJ = 0;
  let unsupported = 0;
  let bevelN = 0, ringN = 0, ringCut = 0, unwantedBevel = 0;
  const bevelD: number[] = [];
  const A = ideal.burDir;
  const ax = axisOf(A);
  // one voxel deeper along the bur direction
  const below = (ax.k === 0 ? sx : ax.k === 1 ? sy : sz) * ax.s;

  let r = 0;
  for (let k = f.k0; k <= f.k1; k++) for (let j = f.j0; j <= f.j1; j++) for (let i = f.i0; i <= f.i1; i++, r++) {
    const b0 = f.base[r];
    if (b0 >= 0) continue; // was not tooth
    const q = f.gidx[r];
    const cur = solid[q];
    const isd = f.idealSdf[r];
    const dent = f.dent[r];
    const surf = -g.outer0[q] < 0.45;
    const enamel = dent < 0 && g.pos(i, j, k)[2] > 0;
    if (f.caries[r] < 0) {
      cariesTot++;
      if (cur < 0) { cariesLeft++; if (Math.abs(dent) < 0.4) cariesDEJ++; }
    }
    if (surf && isd < 0) { idealSurf++; if (cur >= 0) idealSurfCut++; }
    if (surf && enamel && bevelRange && isd > 0.1 && isd <= 0.5) { ringN++; if (cur >= 0) ringCut++; }
    if (cur < 0) {
      // still standing: undermined enamel = enamel whose dentin underneath (along the bur) is gone
      if (enamel && f.dent[r] > -0.6) {
        const qb = q + below;
        if (qb >= 0 && qb < solid.length && solid[qb] >= 0 && f.base[r] < 0) {
          const pb = g.pos(i + (ax.k === 0 ? ax.s : 0), j + (ax.k === 1 ? ax.s : 0), k + (ax.k === 2 ? ax.s : 0));
          if (was(pb) < 0 && -g.sample(g.outer0, pb[0], pb[1], pb[2]) - m.enamelThickness(Math.max(0.01, pb[2])) > 0) unsupported++;
        }
      }
      continue;
    }
    // removed voxel
    removed++;
    if (dent > deepest) deepest = dent;
    const bevelVox = surf && enamel && isd > tol;
    if (bevelVox && bevelRange && isd <= bevelRange[1] + 0.6) { bevelN++; bevelD.push(isd); }
    else if (isd > tol) {
      removedOut++;
      if (surf) overExt = Math.max(overExt, isd);
    }
    if (bevelVox && !bevelRange && isd > tol && isd < 1.2 && dent < -0.2) unwantedBevel++;
  }
  const { rdt, exposure } = rdtOf(f);

  /* ---------------- floors: depth along the bur axis, column by column ---------------- */
  const floors: FloorMetric[] = [];
  for (const fc of floorColumns(f)) {
    const fl = fc.def;
    const d = fl.axis;
    const depths: number[] = [];
    let reached = 0;
    for (const col of fc.cols) {
      const tF = firstNeg(now, col.start, d, col.tS + 8, h / 2);
      if (tF < 0 || tF - col.tS < 0.2) continue; // not cut here
      const F: V3 = [col.start[0] + d[0] * tF, col.start[1] + d[1] * tF, col.start[2] + d[2] * tF];
      if (fl.id === 'axial' && !fl.core(F)) continue;
      // depth along the bur below the uncut surface, minus the enamel met on the way down
      const dd = fl.measure === 'normal'
        ? -g.sample(g.outer0, F[0], F[1], F[2]) - (F[2] > 0 ? m.enamelThickness(F[2]) : 0)
        : tF - col.tS - columnSurface(m, d).enamel(F);
      depths.push(dd);
      if (dd > -0.1) reached++;
    }
    floors.push({
      id: fl.id, label: fl.label, target: fl.target, ideal: fl.ideal,
      depth: r2(median(depths)), min: r2(depths.length ? Math.min(...depths) : 0), max: r2(depths.length ? Math.max(...depths) : 0),
      coverage: fc.cols.length ? r2(reached / fc.cols.length) : 0,
    });
  }

  /* ---------------- isthmus and walls of an occlusal outline ---------------- */
  let isthmus: CavityMetrics['isthmus'] = null;
  const walls: WallMetric[] = [];
  if (ideal.isthmus && ideal.occlusal) {
    const { zMeasure, icd } = ideal.isthmus;
    const zF = ideal.occlusal.zFloor;
    const widths: number[] = [];
    const bw: number[] = [], lw: number[] = [];
    const xs = isthmusSamples(f);
    for (const x of xs) {
      const yc = grooveY(m, x);
      if (now([x, yc, zMeasure]) < 0) continue; // not opened here
      const yb = firstNeg(now, [x, yc, zMeasure], [0, 1, 0], 6, h / 2);
      const yl = firstNeg(now, [x, yc, zMeasure], [0, -1, 0], 6, h / 2);
      if (yb < 0 || yl < 0) continue;
      widths.push(yb + yl);
      // walls: compare the wall position just above the floor and 1.0-1.2 mm higher
      const zA = zF + 0.3;
      const zB = Math.min(zA + 1.2, m.occlusalHeight(x, yc + yb) - 0.35, m.occlusalHeight(x, yc - yl) - 0.35);
      if (zB - zA < 0.5 || now([x, yc, zA]) < 0 || now([x, yc, zB]) < 0) continue;
      const bA = firstNeg(now, [x, yc, zA], [0, 1, 0], 6, h / 4), bB = firstNeg(now, [x, yc, zB], [0, 1, 0], 6, h / 4);
      const lA = firstNeg(now, [x, yc, zA], [0, -1, 0], 6, h / 4), lB = firstNeg(now, [x, yc, zB], [0, -1, 0], 6, h / 4);
      if (bA > 0 && bB > 0) bw.push((Math.atan2(bA - bB, zB - zA) * 180) / Math.PI);
      if (lA > 0 && lB > 0) lw.push((Math.atan2(lA - lB, zB - zA) * 180) / Math.PI);
    }
    if (widths.length) {
      const mean = widths.reduce((s, w) => s + w, 0) / widths.length;
      const max = Math.max(...widths);
      isthmus = { mean: r2(mean), max: r2(max), icd: r2(icd), frac: r2(icd ? max / icd : 0) };
    }
    if (bw.length) walls.push({ name: m.spec.arch === 'maxillary' && m.spec.isAnterior ? 'Labial wall' : 'Facial wall', deg: Math.round(median(bw) * 10) / 10 });
    if (lw.length) walls.push({ name: m.spec.arch === 'maxillary' ? 'Palatal wall' : 'Lingual wall', deg: Math.round(median(lw) * 10) / 10 });
  } else {
    // generic opening (pit, cervical, anterior proximal, composite occlusal): each wall's position
    // across the opening, read at two depths below the local uncut surface (along the bur column)
    const P = ideal.lesion.P;
    const d = A;
    const col = columnSurface(m, d);
    const others = ([0, 1, 2] as const).filter((x) => x !== ax.k);
    const out: V3 = [P[0] - d[0] * 3, P[1] - d[1] * 3, P[2] - d[2] * 3];
    const tS = firstNeg(was, out, d, 8, h / 2);
    const tF = firstNeg(now, out, d, 8, h / 2);
    const floorDepth = tF - tS;
    if (tS >= 0 && floorDepth > 0.9) {
      const d1 = 0.25, d2 = Math.max(0.65, floorDepth * 0.6);
      const at = (e: V3, rr: number, dep: number): V3 => {
        const q: V3 = [P[0] + e[0] * rr, P[1] + e[1] * rr, P[2] + e[2] * rr];
        const cur = col.depth(q);
        if (Number.isNaN(cur)) return q;
        const shift = dep - cur;
        return [q[0] + d[0] * shift, q[1] + d[1] * shift, q[2] + d[2] * shift];
      };
      const wallAt = (e: V3, dep: number) => {
        for (let rr = 0; rr <= 5; rr += h / 4) if (now(at(e, rr, dep)) < 0) {
          let lo = rr - h / 4, hi = rr;
          for (let i = 0; i < 8; i++) { const mid = (lo + hi) / 2; if (now(at(e, mid, dep)) < 0) hi = mid; else lo = mid; }
          return (lo + hi) / 2;
        }
        return -1;
      };
      const names: Record<string, string> = { '0+': 'Mesial wall', '0-': 'Distal wall', '1+': 'Facial wall', '1-': 'Lingual wall', '2+': 'Occlusal / incisal wall', '2-': 'Gingival wall' };
      for (const k of others) for (const sgn of [1, -1] as const) {
        const e: V3 = [0, 0, 0]; e[k] = sgn;
        if (now(at(e, 0, d2)) < 0 || now(at(e, 0, d1)) < 0) continue;
        const r1 = wallAt(e, d1), r2w = wallAt(e, d2);
        if (r1 <= 0 || r2w <= 0) continue;
        // both crossings must be on a wall (normal across the bur), not on a floor that rises toward the margin
        const lateral = (p: V3) => { const gr = g.gradient(p[0], p[1], p[2]); return Math.abs(gr[0] * d[0] + gr[1] * d[1] + gr[2] * d[2]) < 0.6; };
        if (!lateral(at(e, r1, d1)) || !lateral(at(e, r2w, d2))) continue;
        walls.push({ name: names[`${k}${sgn > 0 ? '+' : '-'}`], deg: Math.round(((Math.atan2(r2w - r1, d2 - d1) * 180) / Math.PI) * 10) / 10 });
      }
    }
  }

  /* ---------------- marginal ridges ---------------- */
  const ridges: CavityMetrics['ridges'] = [];
  for (const rd of ideal.ridges) {
    // furthest cut toward this ridge, in the occlusal third, near the groove
    let best = -Infinity, bp: V3 | null = null;
    const L = m.spec.crown.v.length;
    r = 0;
    for (let k = f.k0; k <= f.k1; k++) for (let j = f.j0; j <= f.j1; j++) for (let i = f.i0; i <= f.i1; i++, r++) {
      if (f.base[r] >= 0 || solid[f.gidx[r]] < 0) continue;
      const p = g.pos(i, j, k);
      if (p[2] < L * 0.55) continue;
      const v = rd.side * p[0];
      if (v > best) { best = v; bp = p; }
    }
    if (bp) {
      const t = firstNeg((p) => -was(p), bp, [rd.side, 0, 0], 8, h / 4);
      if (t >= 0) ridges.push({ side: rd.side, mm: r2(t) });
    }
  }

  /* ---------------- proximal box against the contact ---------------- */
  let box: CavityMetrics['box'] = null;
  if (ideal.box && ideal.contact) {
    const B = ideal.box, C = ideal.contact;
    let yMin = Infinity, yMax = -Infinity, zMin = Infinity;
    r = 0;
    for (let k = f.k0; k <= f.k1; k++) for (let j = f.j0; j <= f.j1; j++) for (let i = f.i0; i <= f.i1; i++, r++) {
      if (f.base[r] >= 0 || solid[f.gidx[r]] < 0) continue;
      const p = g.pos(i, j, k);
      // box region: proximal of the axial wall position, below the pulpal floor, at the surface
      if (B.dir * (p[0] - B.xAxial) < -0.3 || p[2] > B.zFloor) continue;
      if (-g.outer0[f.gidx[r]] > 0.6) continue;
      yMin = Math.min(yMin, p[1]); yMax = Math.max(yMax, p[1]); zMin = Math.min(zMin, p[2]);
    }
    if (isFinite(yMin)) box = { facial: r2(yMax + h / 2 - C.yMax), lingual: r2(C.yMin - (yMin - h / 2)), gingival: r2(C.zMin - (zMin - h / 2)) };
  }

  /* ---------------- bevel ---------------- */
  let bevel: CavityMetrics['bevel'] = null;
  if (bevelRange) {
    bevelD.sort((a, b) => a - b);
    const w = bevelD.length ? bevelD[Math.floor(bevelD.length * 0.9)] : 0;
    bevel = { widthMm: r2(bevelN * h2 > 0.2 ? w : 0), coverage: ringN ? r2(ringCut / ringN) : 0 };
  }

  return {
    removedMm3: r2(removed * h3),
    outlineCoverage: idealSurf ? r2(idealSurfCut / idealSurf) : 0,
    overExtMm: r2(Math.max(0, overExt - tol)),
    overVolFrac: removed ? r2(removedOut / removed) : 0,
    floors,
    deepestIntoDentin: r2(deepest === -9 ? 0 : deepest),
    rdtMm: r2(Math.max(0, rdt)),
    exposure,
    isthmus,
    walls,
    ridges,
    box,
    cariesLeftMm3: r2(cariesLeft * h3),
    cariesTotalMm3: r2(cariesTot * h3),
    cariesAtDEJLeftMm3: r2(cariesDEJ * h3),
    unsupportedMm2: r2(unsupported * h2),
    bevel,
    unwantedBevelMm2: r2(unwantedBevel * h2),
  };
}

export { intercuspal };

/* ---------------- per-field caches (the ideal does not change while drilling) ---------------- */

interface FloorCols { def: PrepField['ideal']['floors'][number]; cols: { start: V3; tS: number }[] }
const floorCache = new WeakMap<PrepField, FloorCols[]>();

/** columns along each floor's axis where the ideal floor is sound (non-carious) core floor */
function floorColumns(f: PrepField): FloorCols[] {
  const hit = floorCache.get(f);
  if (hit) return hit;
  const g = f.grid, h = g.h, ideal = f.ideal;
  const was = (p: V3) => g.sample(f.baseGrid, p[0], p[1], p[2]);
  const out: FloorCols[] = [];
  for (const fl of ideal.floors) {
    const d = fl.axis;
    const fk = axisOf(d);
    const others = ([0, 1, 2] as const).filter((x) => x !== fk.k);
    const lo = [f.i0, f.j0, f.k0], hi = [f.i1, f.j1, f.k1];
    const span = (hi[fk.k] - lo[fk.k]) * h;
    const cols: FloorCols['cols'] = [];
    for (let u = lo[others[0]]; u <= hi[others[0]]; u++) for (let v = lo[others[1]]; v <= hi[others[1]]; v++) {
      const idx = [0, 0, 0];
      idx[others[0]] = u; idx[others[1]] = v; idx[fk.k] = fk.s > 0 ? lo[fk.k] : hi[fk.k];
      const start = g.pos(idx[0], idx[1], idx[2]);
      const tIn = firstNeg((p) => ideal.sdf(p), start, d, span, h / 2);
      if (tIn < 0) continue;
      const enter: V3 = [start[0] + d[0] * tIn, start[1] + d[1] * tIn, start[2] + d[2] * tIn];
      const tOut = firstNeg((p) => -ideal.sdf(p), enter, d, span - tIn, h / 2);
      if (tOut < 0) continue;
      const I: V3 = [enter[0] + d[0] * tOut, enter[1] + d[1] * tOut, enter[2] + d[2] * tOut];
      if (was(I) >= 0 || !fl.core(I)) continue;
      const tS = firstNeg(was, start, d, span, h / 2);
      if (tS < 0) continue;
      cols.push({ start, tS });
    }
    out.push({ def: fl, cols });
  }
  floorCache.set(f, out);
  return out;
}

const isthCache = new WeakMap<PrepField, number[]>();
/** x positions where the ideal outline is the plain isthmus (not widened to take in caries) */
function isthmusSamples(f: PrepField): number[] {
  const hit = isthCache.get(f);
  if (hit) return hit;
  const xs: number[] = [];
  const I = f.ideal.isthmus, O = f.ideal.occlusal;
  if (I && O) {
    const neg = (p: V3) => f.ideal.sdf(p);
    for (let x = I.span[0]; x <= I.span[1] + 1e-6; x += f.grid.h) {
      const yc = grooveY(f.model, x);
      if (neg([x, yc, I.zMeasure]) >= 0) continue;
      const yb = firstNeg((p) => -neg(p), [x, yc, I.zMeasure], [0, 1, 0], 6, 0.05);
      const yl = firstNeg((p) => -neg(p), [x, yc, I.zMeasure], [0, -1, 0], 6, 0.05);
      if (yb < 0 || yl < 0) continue;
      if (yb + yl <= O.width + 0.3) xs.push(x);
    }
  }
  isthCache.set(f, xs);
  return xs;
}
