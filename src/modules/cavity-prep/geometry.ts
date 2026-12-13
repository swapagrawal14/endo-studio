/**
 * Cavity-prep geometry, all pure functions in the tooth-local frame (mm):
 * the carious lesion, the neighbouring tooth and its contact, and the ideal preparation
 * for a case + material (outline, depth, box, bevel) as a signed-distance field.
 */
import type { V3 } from '../../core/types';
import type { ToothModel } from '../../anatomy/toothModel';
import { getToothModel } from '../../anatomy/toothModel';
import { getTooth } from '../../data/teeth';
import { clamp, sdEllipsoid } from '../../anatomy/sdf';
import { CAVITY, type Material } from '../../data/cavityPrep';
import type { Axis, CavityCase } from '../../data/cavityCases';

/* ------------------------------------------------------------------ */
/* small helpers                                                       */
/* ------------------------------------------------------------------ */

export const AXIS: Record<Axis, { k: 0 | 1 | 2; s: 1 | -1; v: V3 }> = {
  '+x': { k: 0, s: 1, v: [1, 0, 0] },
  '-x': { k: 0, s: -1, v: [-1, 0, 0] },
  '+y': { k: 1, s: 1, v: [0, 1, 0] },
  '-y': { k: 1, s: -1, v: [0, -1, 0] },
  '-z': { k: 2, s: -1, v: [0, 0, -1] },
};

/** index of the dominant component of an axis-aligned unit vector, with its sign */
export function axisOf(v: V3): { k: 0 | 1 | 2; s: 1 | -1 } {
  const a = v.map(Math.abs);
  const k = (a[0] >= a[1] && a[0] >= a[2] ? 0 : a[1] >= a[2] ? 1 : 2) as 0 | 1 | 2;
  return { k, s: v[k] >= 0 ? 1 : -1 };
}

const sdBox = (p: V3, min: V3, max: V3) => Math.max(min[0] - p[0], p[0] - max[0], min[1] - p[1], p[1] - max[1], min[2] - p[2], p[2] - max[2]);

/** enamel thickness at a point (0 on the root) */
export const enamelAt = (m: ToothModel, z: number) => (z > 0 ? m.enamelThickness(z) : 0);

/**
 * The tooth surface seen down a column along an axis-aligned bur direction A: where the column
 * enters the uncut tooth, and the enamel thickness measured along the column (thicker where the
 * surface is inclined to the bur). Sampled on a 0.2 mm lattice and interpolated.
 * Depth along the bur is used instead of the surface distance field, which saturates deep inside
 * the crown near the CEJ.
 */
export interface ColumnSurface {
  /** depth of p below the surface along A (mm), NaN when the column misses the tooth */
  depth(p: V3): number;
  /** enamel thickness along the column through p (0 on root surface) */
  enamel(p: V3): number;
}
const colSurfCache = new Map<string, ColumnSurface>();
export function columnSurface(m: ToothModel, A: V3): ColumnSurface {
  const { k, s } = axisOf(A);
  const key = `${m.spec.fdi}:${m.variant.id}:${k}${s}`;
  const hit = colSurfCache.get(key);
  if (hit) return hit;
  const [a, b] = ([0, 1, 2] as const).filter((x) => x !== k);
  const H = 0.2;
  const nodes = new Map<number, [number, number]>();
  const dir: V3 = [0, 0, 0]; dir[k] = s;
  const outside = s < 0 ? m.bounds.max[k] + 0.5 : m.bounds.min[k] - 0.5;
  const node = (ia: number, ib: number): [number, number] => {
    const id = (ia + 5000) * 10000 + (ib + 5000);
    let n = nodes.get(id);
    if (!n) {
      const st: V3 = [0, 0, 0]; st[a] = ia * H; st[b] = ib * H; st[k] = outside;
      const len = Math.abs(m.bounds.max[k] - m.bounds.min[k]) + 1;
      const P = surfaceHit(m, st, dir, len);
      if (P === st) n = [NaN, 0];
      else {
        const e = 0.05;
        const gx = m.outer(P[0] + e, P[1], P[2]) - m.outer(P[0] - e, P[1], P[2]);
        const gy = m.outer(P[0], P[1] + e, P[2]) - m.outer(P[0], P[1] - e, P[2]);
        const gz = m.outer(P[0], P[1], P[2] + e) - m.outer(P[0], P[1], P[2] - e);
        const gl = Math.hypot(gx, gy, gz) || 1;
        const cos = Math.abs([gx, gy, gz][k] / gl);
        n = [P[k], enamelAt(m, P[2]) / Math.max(0.5, cos)];
      }
      nodes.set(id, n);
    }
    return n;
  };
  const interp = (p: V3, w: 0 | 1) => {
    const fa = p[a] / H, fb = p[b] / H;
    const ia = Math.floor(fa), ib = Math.floor(fb), ta = fa - ia, tb = fb - ib;
    const v00 = node(ia, ib)[w], v10 = node(ia + 1, ib)[w], v01 = node(ia, ib + 1)[w], v11 = node(ia + 1, ib + 1)[w];
    return (v00 * (1 - ta) + v10 * ta) * (1 - tb) + (v01 * (1 - ta) + v11 * ta) * tb;
  };
  const cs: ColumnSurface = {
    depth: (p) => s * (p[k] - interp(p, 0)),
    enamel: (p) => interp(p, 1),
  };
  colSurfCache.set(key, cs);
  return cs;
}

/** y of the central groove at x (lowest point of the occlusal table across the tooth) */
const grooveCache = new WeakMap<ToothModel, Map<number, number>>();
export function grooveY(m: ToothModel, x: number): number {
  let c = grooveCache.get(m);
  if (!c) { c = new Map(); grooveCache.set(m, c); }
  const key = Math.round(x * 10);
  let y = c.get(key);
  if (y === undefined) {
    let best = Infinity;
    y = 0;
    for (let yy = -1.6; yy <= 1.6001; yy += 0.05) {
      const h = m.occlusalHeight(key / 10, yy);
      if (h < best) { best = h; y = yy; }
    }
    c.set(key, y);
  }
  return y;
}

/** first point on the tooth surface reached by marching from `start` along `dir` */
export function surfaceHit(m: ToothModel, start: V3, dir: V3, maxLen = 20): V3 {
  let prev = -1;
  for (let t = 0; t < maxLen; t += 0.05) {
    const p: V3 = [start[0] + dir[0] * t, start[1] + dir[1] * t, start[2] + dir[2] * t];
    if (m.outer(p[0], p[1], p[2]) < 0) {
      // bisect between prev and t
      let lo = Math.max(0, prev), hi = t;
      for (let i = 0; i < 8; i++) {
        const mid = (lo + hi) / 2;
        if (m.outer(start[0] + dir[0] * mid, start[1] + dir[1] * mid, start[2] + dir[2] * mid) < 0) hi = mid; else lo = mid;
      }
      return [start[0] + dir[0] * hi, start[1] + dir[1] * hi, start[2] + dir[2] * hi];
    }
    prev = t;
  }
  return start;
}

/** intercuspal distance: mean buccal cusp tip y minus mean lingual cusp tip y */
export function intercuspal(m: ToothModel): number {
  const b = m.spec.cusps.filter((c) => c.at[1] > 0), l = m.spec.cusps.filter((c) => c.at[1] < 0);
  if (!b.length || !l.length) return 0;
  const mean = (a: typeof b) => a.reduce((s, c) => s + c.at[1], 0) / a.length;
  return mean(b) - mean(l);
}

/* ------------------------------------------------------------------ */
/* lesion                                                              */
/* ------------------------------------------------------------------ */

export interface Lesion {
  /** entry point on the surface */
  P: V3;
  n: V3;
  k: 0 | 1 | 2;
  /** end of the enamel lesion (at the DEJ) */
  Q: V3;
  rs: number;
  rd: number;
  /** dentin lesion ellipsoid */
  C: V3;
  R: V3;
  loss?: { min: V3; max: V3 };
}

export function resolveLesion(m: ToothModel, c: CavityCase): Lesion {
  const L = c.lesion;
  const ax = AXIS[L.n];
  const [u, v] = L.at;
  let start: V3;
  if (ax.k === 2) {
    // occlusal entry: at = [x, y]; 'groove' in either slot puts that coordinate on the central groove
    const xx = typeof u === 'number' ? u : 0;
    const yy = typeof v === 'number' ? v : grooveY(m, xx);
    start = [xx, yy, m.spec.crown.v.length + 3];
  } else if (ax.k === 0) {
    start = [-ax.s * 12, u as number, v as number];
  } else {
    start = [u as number, -ax.s * 12, v as number];
  }
  const P = surfaceHit(m, start, ax.v, 30);
  const et = enamelAt(m, P[2]);
  const n = ax.v;
  const Q: V3 = [P[0] + n[0] * (et + 0.1), P[1] + n[1] * (et + 0.1), P[2] + n[2] * (et + 0.1)];
  const dd = et + L.dentinDepth;
  const C: V3 = [P[0] + n[0] * dd, P[1] + n[1] * dd, P[2] + n[2] * dd];
  return { P, n, k: ax.k, Q, rs: L.rs, rd: L.rd, C, R: L.R, loss: L.loss };
}

/** cone from a (radius ra) to b (radius rb) */
function sdCone(p: V3, a: V3, b: V3, ra: number, rb: number) {
  const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2];
  const pax = p[0] - a[0], pay = p[1] - a[1], paz = p[2] - a[2];
  const t = clamp((pax * bax + pay * bay + paz * baz) / (bax * bax + bay * bay + baz * baz || 1), 0, 1);
  return Math.hypot(pax - bax * t, pay - bay * t, paz - baz * t) - (ra + (rb - ra) * t);
}

/** signed distance to the carious lesion (enamel cone + dentin ellipsoid) */
export function cariesSdf(les: Lesion, p: V3): number {
  return Math.min(sdEllipsoid(p[0], p[1], p[2], les.C, les.R), sdCone(p, les.P, les.Q, les.rs, les.rd));
}

/**
 * The lesion grown by `grow` mm (negative shrinks) and extruded outward along `u` (unit, axis-aligned)
 * until it leaves the tooth: the opening a bur travelling along -u needs to reach it.
 */
export function extrudedLesion(les: Lesion, p: V3, u: V3, grow: number, minR = 0.35): number {
  const { k, s } = axisOf(u);
  const qe: V3 = [p[0], p[1], p[2]];
  if ((p[k] - les.C[k]) * s > 0) qe[k] = les.C[k];
  const R: V3 = [Math.max(minR, les.R[0] + grow), Math.max(minR, les.R[1] + grow), Math.max(minR, les.R[2] + grow)];
  const e = sdEllipsoid(qe[0], qe[1], qe[2], les.C, R);
  // enamel cone: clamp along u relative to its outer end
  const qc: V3 = [p[0], p[1], p[2]];
  const outer = (les.P[k] - les.Q[k]) * s >= 0 ? les.P : les.Q;
  if ((p[k] - outer[k]) * s > 0) qc[k] = outer[k];
  const c = sdCone(qc, les.P, les.Q, Math.max(minR, les.rs + grow), Math.max(minR, les.rd + grow));
  return Math.min(e, c);
}

/** 2D footprint of the lesion seen along axis k (sdf in the other two coordinates), grown by `grow` */
export function lesionFootprint(les: Lesion, p: V3, k: 0 | 1 | 2, grow: number): number {
  const q: V3 = [p[0], p[1], p[2]];
  q[k] = les.C[k];
  const e = sdEllipsoid(q[0], q[1], q[2], les.C, les.R);
  const a = ([0, 1, 2] as const).filter((i) => i !== k);
  const disc = Math.hypot(p[a[0]] - les.P[a[0]], p[a[1]] - les.P[a[1]]) - Math.max(les.rs, les.rd);
  return Math.min(e, disc) - grow;
}

/* ------------------------------------------------------------------ */
/* neighbour tooth and contact                                         */
/* ------------------------------------------------------------------ */

export interface Neighbour {
  fdi: number;
  model: ToothModel;
  /** which side of the prepared tooth it is on: +1 mesial (+x), -1 distal */
  dir: 1 | -1;
  /** -1 when the neighbour is across the midline (its frame is mirrored in x) */
  mirror: 1 | -1;
  off: number;
}

export function toNeighbour(nb: Neighbour, p: V3): V3 {
  return [nb.mirror * (p[0] - nb.dir * nb.off), p[1], p[2]];
}

/** x extent of a tooth crown at height z (max over y), toward +x (sgn 1) or -x (sgn -1) */
function crownExtent(m: ToothModel, z: number, sgn: 1 | -1): number {
  let best = 0;
  for (let y = -5; y <= 5; y += 0.25) {
    for (let x = 7.5; x >= 0; x -= 0.05) {
      if (m.outer(sgn * x, y, z) < 0) { best = Math.max(best, x); break; }
    }
  }
  return best;
}

const nbCache = new Map<string, Neighbour>();
/** Place the neighbour so the two crowns touch at their heights of contour (slight overlap = contact area). */
export function placeNeighbour(m: ToothModel, dir: 1 | -1): Neighbour | null {
  const fdi = m.spec.neighbours[dir === 1 ? 0 : 1];
  if (!fdi) return null;
  const key = `${m.spec.fdi}:${dir}`;
  const hit = nbCache.get(key);
  if (hit) return hit;
  const nm = getToothModel(fdi);
  const q = Math.floor(m.spec.fdi / 10), qn = Math.floor(fdi / 10);
  const mirror: 1 | -1 = q === qn ? 1 : -1;
  const L = Math.min(m.spec.crown.v.length, nm.spec.crown.v.length);
  let off = 0;
  for (let z = 0.5; z <= L - 0.3; z += 0.25) {
    const a = crownExtent(m, z, dir);
    // the neighbour's face toward us, in its own frame: our +x side meets its -x (same quadrant) or +x (mirrored)
    const faceSgn = (-dir * mirror) as 1 | -1;
    const b = crownExtent(nm, z, faceSgn);
    off = Math.max(off, a + b);
  }
  const nb: Neighbour = { fdi, model: nm, dir, mirror, off: off - 0.12 };
  nbCache.set(key, nb);
  return nb;
}

export interface Contact {
  dir: 1 | -1;
  points: V3[];
  yMin: number; yMax: number; zMin: number; zMax: number;
  /** x of the proximal face at the contact */
  xFace: number;
}

const contactCache = new Map<string, Contact | null>();
export function contactWith(m: ToothModel, nb: Neighbour): Contact | null {
  const key = `${m.spec.fdi}:${nb.fdi}`;
  if (contactCache.has(key)) return contactCache.get(key)!;
  const pts: V3[] = [];
  const L = m.spec.crown.v.length;
  for (let z = 0.2; z < L; z += 0.2) for (let y = -5; y <= 5; y += 0.2) {
    let x = -1;
    for (let xx = 7.5; xx >= 0; xx -= 0.1) if (m.outer(nb.dir * xx, y, z) < 0) { x = xx; break; }
    if (x < 0) continue;
    const p: V3 = [nb.dir * x, y, z];
    const q = toNeighbour(nb, p);
    if (nb.model.outer(q[0], q[1], q[2]) < 0.3) pts.push(p);
  }
  if (!pts.length) { contactCache.set(key, null); return null; }
  let yMin = Infinity, yMax = -Infinity, zMin = Infinity, zMax = -Infinity, xs = 0;
  for (const p of pts) { yMin = Math.min(yMin, p[1]); yMax = Math.max(yMax, p[1]); zMin = Math.min(zMin, p[2]); zMax = Math.max(zMax, p[2]); xs += p[0]; }
  const c: Contact = { dir: nb.dir, points: pts, yMin, yMax, zMin, zMax, xFace: xs / pts.length };
  contactCache.set(key, c);
  return c;
}

/* ------------------------------------------------------------------ */
/* the ideal preparation                                               */
/* ------------------------------------------------------------------ */

export interface FloorDef {
  id: 'pulpal' | 'axial';
  label: string;
  /** bur direction into the tooth (axis-aligned) */
  axis: V3;
  /** columns used for the measurement */
  core: (p: V3) => boolean;
  /** graded band, mm into dentin */
  target: [number, number];
  ideal: number;
  /** how depth into dentin is read: along the bur column (default) or normal to the surface (flat occlusal floor) */
  measure?: 'column' | 'normal';
}

export interface IdealPrep {
  material: Material;
  sdf: (p: V3) => number;
  /** voxel-space bounding box of the region worth evaluating */
  roiMin: V3;
  roiMax: V3;
  floors: FloorDef[];
  bevel: null | { range: [number, number] };
  isthmus: null | { span: [number, number]; zMeasure: number; ideal: number; limit: number; icd: number };
  ridges: { side: 1 | -1; min: number }[];
  box: null | { dir: 1 | -1; yLo: number; yHi: number; seatZ: number; xAxial: number; zFloor: number };
  contact: Contact | null;
  lesion: Lesion;
  burDir: V3;
  /** amalgam occlusal outline (Class I occlusal, Class II): flat pulpal floor and the fissure chain */
  occlusal: null | { zFloor: number; x0: number; x1: number; width: number; chain: (x: number, y: number) => number };
}

export function bevelRangeFor(cls: number, material: Material): [number, number] | null {
  if (material !== 'composite') return null;
  if (cls === 3) return CAVITY.compositeBevelClassIIIMm.v;
  if (cls === 4) return CAVITY.compositeBevelClassIVMm.v;
  if (cls === 5) return CAVITY.compositeBevelClassVMm.v;
  return null;
}

const idealCache = new Map<string, IdealPrep>();

export function buildIdeal(m: ToothModel, c: CavityCase, material: Material): IdealPrep {
  const key = `${c.id}:${material}:${m.spec.fdi}`;
  const hit = idealCache.get(key);
  if (hit) return hit;
  const les = resolveLesion(m, c);
  const u: V3 = [-c.burDir[0], -c.burDir[1], -c.burDir[2]];
  const molar = m.spec.cls.endsWith('Molar');
  const ridgeMin = molar ? CAVITY.marginalRidgeMolarMm.v : CAVITY.marginalRidgePremolarMm.v;
  const caries = (p: V3) => cariesSdf(les, p);
  const floors: FloorDef[] = [];
  let sdf: (p: V3) => number;
  let isthmus: IdealPrep['isthmus'] = null;
  let ridges: IdealPrep['ridges'] = [];
  let box: IdealPrep['box'] = null;
  let contact: Contact | null = null;
  let occlusal: IdealPrep['occlusal'] = null;
  const bmin: V3 = [les.C[0] - les.R[0], les.C[1] - les.R[1], les.C[2] - les.R[2]];
  const bmax: V3 = [les.C[0] + les.R[0], les.C[1] + les.R[1], les.C[2] + les.R[2]];
  const grow = (p: V3) => { for (let i = 0; i < 3; i++) { bmin[i] = Math.min(bmin[i], p[i]); bmax[i] = Math.max(bmax[i], p[i]); } };
  grow(les.P);

  // proximal cases: the contact with the neighbour on the lesion side
  if (c.kind === 'proximalPost' || c.kind === 'proximalAnt') {
    const dir = (les.n[0] < 0 ? 1 : -1) as 1 | -1; // lesion runs -x from the mesial surface
    const nb = placeNeighbour(m, dir);
    contact = nb ? contactWith(m, nb) : null;
  }

  const posteriorOcclusal = c.kind === 'occlusal' || c.kind === 'proximalPost';
  if (material === 'amalgam' && posteriorOcclusal) {
    /* ---- G.V. Black outline: all the fissures pit to pit, isthmus ≤ 1/4 ICD, flat pulpal floor ---- */
    const icd = intercuspal(m);
    const w = clamp(icd * CAVITY.isthmusIdealFractionICD.v, 1.0, 1.6);
    const yg0 = grooveY(m, 0);
    const zg = m.occlusalHeight(0, yg0);
    const zFloor = zg - (enamelAt(m, zg) + 0.15);
    // mesial/distal end of the fissure outline: keep the marginal ridge
    const ext = (s: 1 | -1) => { let x = 0; for (let xx = 0; xx < 8; xx += 0.05) if (m.outer(s * xx, grooveY(m, s * xx), zFloor + 0.8) < 0) x = xx; return x; };
    const xM = ext(1), xD = ext(-1);
    let x1 = xM - ridgeMin - w / 2 - 0.25, x0 = -(xD - ridgeMin - w / 2 - 0.25);
    const side = c.kind === 'proximalPost' ? ((les.n[0] < 0 ? 1 : -1) as 1 | -1) : 0;
    if (side === 1) x1 = xM + 1; if (side === -1) x0 = -xD - 1;
    // facial and lingual walls converge occlusally (the shape a pear bur held along the long axis leaves)
    const tanC = Math.tan((CAVITY.amalgamWallConvergenceDeg.v[0] + CAVITY.amalgamWallConvergenceDeg.v[1]) / 2 * Math.PI / 180);
    const chain = (x: number, y: number) => {
      if (x >= x0 && x <= x1) return Math.abs(y - grooveY(m, x)) - w / 2;
      const xe = x < x0 ? x0 : x1;
      return Math.hypot(x - xe, y - grooveY(m, xe)) - w / 2;
    };
    const chainZ = (p: V3) => chain(p[0], p[1]) + Math.max(0, p[2] - zFloor) * tanC;
    const occl = (p: V3) => Math.max(Math.min(chainZ(p), lesionFootprint(les, p, 2, 0.3)), zFloor - p[2]);
    occlusal = { zFloor, x0, x1, width: w, chain };
    grow([x0 - w, -w - 1, zFloor]); grow([x1 + w, w + 1, m.spec.crown.v.length + 1]);
    if (side !== 0 && contact) {
      const etC = enamelAt(m, (contact.zMin + contact.zMax) / 2);
      const xAxial = contact.xFace - side * (etC + CAVITY.amalgamAxialIntoDentinMm.v);
      const yLo = contact.yMin - 0.35, yHi = contact.yMax + 0.35;
      const lesBottom = Math.min(les.C[2] - les.R[2], les.P[2] - les.rs);
      const seatZ = Math.min(contact.zMin - CAVITY.gingivalClearanceMm.v, lesBottom - 0.2);
      box = { dir: side, yLo, yHi, seatZ, xAxial, zFloor };
      const boxSdf = (p: V3) => Math.max(yLo - p[1], p[1] - yHi, seatZ - p[2], side * (xAxial - p[0]));
      sdf = (p) => Math.min(occl(p), boxSdf(p), caries(p) - 0.15);
      grow([xAxial, yLo, seatZ]); grow([contact.xFace + side * 1.5, yHi, zFloor]);
      floors.push({
        id: 'axial', label: 'Axial wall', axis: [-side, 0, 0], ideal: CAVITY.amalgamAxialIntoDentinMm.v, target: CAVITY.axialAcceptMm.v,
        core: (p) => p[1] > yLo + 0.3 && p[1] < yHi - 0.3 && p[2] > seatZ + 0.3 && p[2] < zFloor - 0.3 && caries(p) > 0.2,
      });
      ridges = [{ side: (-side) as 1 | -1, min: ridgeMin }];
    } else {
      sdf = (p) => Math.min(occl(p), caries(p) - 0.15);
      ridges = [{ side: 1, min: ridgeMin }, { side: -1, min: ridgeMin }];
    }
    floors.unshift({
      id: 'pulpal', label: 'Pulpal floor', axis: [0, 0, -1], ideal: CAVITY.amalgamPulpalIntoDentinMm.v[1], target: CAVITY.amalgamDepthAcceptMm.v, measure: 'normal',
      core: (p) => chain(p[0], p[1]) < -0.3 && lesionFootprint(les, p, 2, 0.2) > 0 && (!box || box.dir * (p[0] - box.xAxial) < -0.4),
    });
    const spanLo = side === -1 ? (box ? box.xAxial + 0.6 : x0 + 0.6) : x0 + 0.6;
    const spanHi = side === 1 ? (box ? box.xAxial - 0.6 : x1 - 0.6) : x1 - 0.6;
    isthmus = { span: [spanLo, spanHi], zMeasure: zFloor + 0.6, ideal: icd * CAVITY.isthmusIdealFractionICD.v, limit: icd * CAVITY.isthmusLimitFractionICD.v, icd };
  } else if (material === 'amalgam') {
    /* ---- amalgam on a pit, a cervical lesion or an anterior proximal lesion: lesion outline + 0.3 mm, set depth ---- */
    const col = columnSurface(m, c.burDir);
    const D = (p: V3) => {
      const et = col.enamel(p);
      if (c.kind === 'pit') return et + CAVITY.amalgamPitIntoDentinMm.v[1];
      if (et < 0.25) return CAVITY.amalgamRootAxialDepthMm.v;
      return et + CAVITY.amalgamAxialIntoDentinMm.v;
    };
    const below = (p: V3) => { const d = col.depth(p); return Number.isNaN(d) ? -1 : d; };
    // pit and Class V: the lesion outline + 0.3 mm, walls along the bur (perpendicular to the surface)
    const kb = axisOf(c.burDir).k;
    const open = c.kind === 'proximalAnt' ? (p: V3) => extrudedLesion(les, p, u, 0.3, 0.5) : (p: V3) => lesionFootprint(les, p, kb, 0.3);
    if (c.kind === 'proximalAnt') sdf = (p) => Math.min(open(p), caries(p) - 0.15);
    else sdf = (p) => Math.min(Math.max(open(p), below(p) - D(p)), caries(p) - 0.15);
    if (c.kind !== 'proximalAnt') {
      const target = c.kind === 'pit' ? CAVITY.amalgamDepthAcceptMm.v : CAVITY.axialAcceptMm.v;
      floors.push({
        id: c.kind === 'pit' ? 'pulpal' : 'axial', label: c.kind === 'pit' ? 'Pulpal floor' : 'Axial wall', axis: c.burDir, target,
        ideal: c.kind === 'pit' ? CAVITY.amalgamPitIntoDentinMm.v[1] : CAVITY.amalgamAxialIntoDentinMm.v,
        core: (p) => lesionFootprint(les, p, kb, 0.3) < -0.1 && caries(p) > 0.2,
      });
    }
  } else {
    /* ---- composite: caries-driven, conservative opening, bevel where indicated ---- */
    const loss = les.loss;
    sdf = (p) => {
      let d = Math.min(caries(p) - 0.15, extrudedLesion(les, p, u, -0.3, 0.35));
      if (loss) d = Math.min(d, sdBox(p, loss.min, loss.max));
      return d;
    };
    if (loss) { grow(loss.min); grow([Math.min(loss.max[0], 6), Math.min(loss.max[1], 5), Math.min(loss.max[2], m.spec.crown.v.length + 1)]); }
    if (c.kind === 'occlusal') ridges = [{ side: 1, min: ridgeMin }, { side: -1, min: ridgeMin }];
    if (c.kind === 'proximalPost') ridges = [{ side: (les.n[0] < 0 ? -1 : 1) as 1 | -1, min: ridgeMin }];
  }

  // the opening runs out to the surface along u
  const top: V3 = [les.C[0] + u[0] * 8, les.C[1] + u[1] * 8, les.C[2] + u[2] * 8];
  for (let i = 0; i < 3; i++) if (u[i] !== 0) { bmin[i] = Math.min(bmin[i], top[i]); bmax[i] = Math.max(bmax[i], top[i]); }
  const pad = 1.8;
  const B = m.bounds;
  const ideal: IdealPrep = {
    material,
    sdf: sdf!,
    roiMin: [Math.max(B.min[0], bmin[0] - pad), Math.max(B.min[1], bmin[1] - pad), Math.max(B.min[2], bmin[2] - pad)],
    roiMax: [Math.min(B.max[0], bmax[0] + pad), Math.min(B.max[1], bmax[1] + pad), Math.min(B.max[2], bmax[2] + pad)],
    floors,
    bevel: bevelRangeFor(c.cls, material) ? { range: bevelRangeFor(c.cls, material)! } : null,
    isthmus,
    ridges,
    box,
    contact,
    lesion: les,
    burDir: c.burDir,
    occlusal,
  };
  idealCache.set(key, ideal);
  return ideal;
}

/** the teeth on either side (for display), nearest first */
export function neighboursOf(m: ToothModel): Neighbour[] {
  const out: Neighbour[] = [];
  for (const d of [1, -1] as const) { const nb = placeNeighbour(m, d); if (nb) out.push(nb); }
  return out;
}

export const toothName = (fdi: number) => getTooth(fdi).name;
