/**
 * Access-cavity geometry: the ideal outline per tooth and the grading metrics measured on the
 * carved voxel grid (outline match, unroofing, straight-line access, gouging, perforation).
 */
import type { AccessMetrics, V2, V3 } from '../../../../core/types';
import type { ToothModel } from '../../../../anatomy/toothModel';
import type { VoxelGrid } from '../../../../anatomy/voxel';
import { CLINICAL } from '../../../../data/clinical';

/** Projection used for an access: posterior teeth are opened from occlusal (+z), anteriors from lingual (-y). */
export type AccessAxis = 'z' | 'y';
export const accessAxis = (m: ToothModel): AccessAxis => (m.spec.isAnterior ? 'y' : 'z');

/* ---------------- convex hull + offset ---------------- */

function hull(points: V2[]): V2[] {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: V2, a: V2, b: V2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo: V2[] = [], up: V2[] = [];
  for (const q of p) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (const q of [...p].reverse()) { while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}

export function pointInPoly(x: number, y: number, poly: V2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** distance from a point to a polygon boundary (positive outside) */
export function polyDist(x: number, y: number, poly: V2[]): number {
  let d = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[j], [bx, by] = poly[i];
    const vx = bx - ax, vy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy || 1)));
    d = Math.min(d, Math.hypot(x - ax - vx * t, y - ay - vy * t));
  }
  return pointInPoly(x, y, poly) ? -d : d;
}

/**
 * Ideal outline in projection coordinates: (x, y) for posterior teeth, (x, z) for anteriors.
 * Posterior: hull of every orifice (oval canals contribute their buccolingual extent) expanded ~0.9 mm,
 * which reproduces the textbook triangle / rhomboid / trapezoid / oval outlines.
 */
export function idealOutline(m: ToothModel): V2[] {
  const spec = m.spec;
  const pts: V2[] = [];
  if (!spec.isAnterior) {
    const margin = spec.cls.endsWith('Molar') ? 0.95 : 1.0;
    for (const c of m.canals) {
      const o = c.spec.orifice;
      const r = c.spec.rOrifice + margin;
      // oval (ribbon) canals in premolars and the distal canal of mandibular molars widen buccolingually
      const by = c.spec.rOrifice >= 0.55 ? r + 0.9 : r;
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        pts.push([o[0] + Math.cos(a) * r, o[1] + Math.sin(a) * by]);
      }
    }
    // premolars: oval, buccolingually elongated even with one canal
    if (spec.cls.endsWith('Premolar')) {
      const ch = spec.chamber.v;
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        pts.push([Math.cos(a) * (ch.halfMD + 0.2), Math.sin(a) * (ch.halfBL + 0.1)]);
      }
    }
    return hull(pts);
  }
  // anteriors, on the lingual surface (x across, z up the crown): the outline is the projection of the
  // coronal pulp (horns included) plus the cingulum entry point, so it is triangular for incisors with
  // two horns and oval for canines, as the texts describe.
  const L = spec.crown.v.length;
  const ch = spec.chamber.v;
  const proj: V2[] = [];
  for (let x = -ch.halfMD - 1; x <= ch.halfMD + 1; x += 0.2) for (let z = L * 0.33; z <= ch.roofZ + 1.5; z += 0.2) {
    for (let y = -3; y <= 3; y += 0.25) if (m.chamber(x, y, z) < 0) { proj.push([x, z]); break; }
  }
  proj.push([0, L * 0.22]);
  const h0 = hull(proj);
  const grown: V2[] = [];
  for (const [x, z] of h0) for (let i = 0; i < 8; i++) { const a2 = (i / 8) * Math.PI * 2; grown.push([x + Math.cos(a2) * 0.35, z + Math.sin(a2) * 0.35]); }
  return hull(grown);
}

/* ---------------- per-tooth column cache ---------------- */

interface Columns {
  axis: AccessAxis;
  na: number; nb: number;
  /** grid index along the access axis where the chamber starts, per column (-1 = no chamber) */
  chamberEdge: Int32Array;
  ideal: Uint8Array;
  idealWide: Uint8Array;
  outline: V2[];
}
const colCache = new WeakMap<VoxelGrid, Columns>();

function columns(g: VoxelGrid, m: ToothModel): Columns {
  let c = colCache.get(g);
  if (c) return c;
  const axis = accessAxis(m);
  const outline = idealOutline(m);
  const na = g.nx, nb = axis === 'z' ? g.ny : g.nz;
  const chamberEdge = new Int32Array(na * nb).fill(-1);
  const ideal = new Uint8Array(na * nb), idealWide = new Uint8Array(na * nb);
  for (let a = 0; a < na; a++) for (let b = 0; b < nb; b++) {
    const x = g.origin[0] + a * g.h;
    const v = axis === 'z' ? g.origin[1] + b * g.h : g.origin[2] + b * g.h;
    const d = polyDist(x, v, outline);
    ideal[a * nb + b] = d <= 0 ? 1 : 0;
    idealWide[a * nb + b] = d <= 0.6 ? 1 : 0;
    if (axis === 'z') {
      for (let k = g.nz - 1; k >= 0; k--) {
        const z = g.origin[2] + k * g.h;
        if (z < m.spec.chamber.v.floorZ - 0.3) break;
        if (m.chamber(x, v, z) < 0) { chamberEdge[a * nb + b] = k; break; }
      }
    } else {
      // from the lingual side (j = 0 is most lingual) towards labial
      if (v < m.spec.crown.v.length * 0.33) continue; // unroofing in anteriors concerns the coronal pulp and horns
      for (let j = 0; j < g.ny; j++) {
        const y = g.origin[1] + j * g.h;
        if (m.chamber(x, y, v) < 0) { chamberEdge[a * nb + b] = j; break; }
      }
    }
  }
  c = { axis, na, nb, chamberEdge, ideal, idealWide, outline };
  colCache.set(g, c);
  return c;
}

/* ---------------- straight-line access ---------------- */

/** Unit vector continuing the coronal part of the canal out of the orifice. */
export function slaDirection(m: ToothModel, canalIndex: number): V3 {
  const p = m.canals[canalIndex].spec.path;
  const a = p[0], b = p[Math.min(3, p.length - 1)];
  let d: V3 = [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  if (m.spec.isAnterior) {
    // incisor access line runs from the orifice towards the incisal edge, slightly lingual
    d = [0, -0.25, 1];
  }
  const l = Math.hypot(d[0], d[1], d[2]) || 1;
  return [d[0] / l, d[1] / l, d[2] / l];
}

function slaClearFraction(g: VoxelGrid, m: ToothModel, ci: number): number {
  const o = m.canals[ci].spec.orifice;
  const d = slaDirection(m, ci);
  const top = m.spec.crown.v.length + 0.5;
  let blocked = 0, total = 0;
  for (let s = 0.4; s < 25; s += g.h) {
    const p: V3 = [o[0] + d[0] * s, o[1] + d[1] * s, o[2] + d[2] * s];
    if (p[2] > top) break;
    if (g.sample(g.outer0, p[0], p[1], p[2]) > 0) break; // left the tooth
    total++;
    if (g.sample(g.solid, p[0], p[1], p[2]) < 0) blocked++;
  }
  return total ? 1 - blocked / total : 1;
}

/* ---------------- metrics ---------------- */

export function computeAccessMetrics(g: VoxelGrid, m: ToothModel): AccessMetrics {
  const C = columns(g, m);
  const { nx, ny, nz, h } = g;
  const carvedCol = new Uint8Array(C.na * C.nb);
  const blockedCol = new Uint8Array(C.na * C.nb);
  const ch = m.spec.chamber.v;
  let removed = 0, removedOutside = 0, gouge = 0;
  let perforation = false;
  let site: AccessMetrics['perforationSite'];
  const trunk = m.spec.trunk?.v ?? 0;
  for (let k = 0; k < nz; k++) {
    const z = g.origin[2] + k * h;
    for (let j = 0; j < ny; j++) {
      const y = g.origin[1] + j * h;
      for (let i = 0; i < nx; i++) {
        const q = g.idx(i, j, k);
        const was = g.solid0[q] < 0;
        const now = g.solid[q] < 0;
        const col = C.axis === 'z' ? i * C.nb + j : i * C.nb + k;
        const e = C.chamberEdge[col];
        // material still standing between the access surface and the chamber
        if (now && e >= 0) {
          if (C.axis === 'z' ? k > e : j < e) blockedCol[col] = 1;
        }
        if (!(was && !now)) continue;
        removed++;
        const x = g.origin[0] + i * h;
        carvedCol[col] = 1;
        if (!C.idealWide[col]) removedOutside++;
        const outer = g.outer0[q];
        const pulpD = g.pulp0[q];
        // perforation: cut reaches within 0.25 mm of the external root surface, or the axial wall
        if (outer > -0.25) {
          const lingualAccessSurface = m.spec.isAnterior && y < 0 && z > 0;
          const occlusalSurface = !m.spec.isAnterior && z > m.occlusalHeight(x, y) - 2.2;
          if (!lingualAccessSurface && !occlusalSurface) {
            perforation = true;
            if ((globalThis as any).__dbgPerf) console.log('perf at', x.toFixed(2), y.toFixed(2), z.toFixed(2), outer.toFixed(2));
            site = z < -trunk + 0.5 && trunk > 0 ? 'furcation' : z < 0 ? 'lateral' : 'cervical';
          }
        }
        // floor gouging: dentin removed below the chamber floor, away from the orifices
        if (!m.spec.isAnterior && pulpD > 0 && z < ch.floorZ + 0.35) {
          let nearOrifice = false;
          for (const cm of m.canals) {
            const o = cm.spec.orifice;
            if (Math.hypot(x - o[0], y - o[1]) < cm.spec.rOrifice + 0.55) { nearOrifice = true; break; }
          }
          if (!nearOrifice) gouge = Math.max(gouge, ch.floorZ + 0.35 - z);
        }
      }
    }
  }
  let inter = 0, uni = 0, foot = 0, open = 0;
  for (let c = 0; c < C.na * C.nb; c++) {
    const a = carvedCol[c] === 1, b = C.ideal[c] === 1;
    if (a && b) inter++;
    if (a || b) uni++;
    if (C.chamberEdge[c] >= 0) {
      foot++;
      if (!blockedCol[c]) open++;
    }
  }
  let sla = 0;
  m.canals.forEach((_, ci) => { if (slaClearFraction(g, m, ci) > 0.85) sla++; });
  const vox = h * h * h;
  return {
    outlineIoU: uni ? inter / uni : 0,
    unroofed: foot ? open / foot : 0,
    straightLine: m.canals.length ? sla / m.canals.length : 0,
    perforation,
    perforationSite: site,
    gouge: +gouge.toFixed(2),
    overExtension: removed ? removedOutside / removed : 0,
    removedMm3: +(removed * vox).toFixed(1),
  };
}

/* ---------------- the textbook access, carved automatically ("Show me") ---------------- */

export function idealAccessStrokes(g: VoxelGrid, m: ToothModel): { a: V3; b: V3; r: number }[] {
  const strokes: { a: V3; b: V3; r: number }[] = [];
  const outline = idealOutline(m);
  const L = m.spec.crown.v.length;
  const step = 0.45;
  if (!m.spec.isAnterior) {
    const ch = m.spec.chamber.v;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const [x, y] of outline) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
    for (let x = minX; x <= maxX; x += step) for (let y = minY; y <= maxY; y += step) {
      if (polyDist(x, y, outline) > -0.35) continue;
      // cut down until just inside the chamber (or to the roof level where there is no chamber)
      let bottom = ch.roofZ;
      for (let z = ch.roofZ + 1.5; z > ch.floorZ; z -= 0.2) { if (m.chamber(x, y, z) < 0) { bottom = z + 0.1; break; } }
      strokes.push({ a: [x, y, L + 1], b: [x, y, bottom], r: 0.5 });
    }
  } else {
    for (let x = -3; x <= 3; x += step) for (let z = 0; z <= L; z += step) {
      if (polyDist(x, z, outline) > -0.35) continue;
      let deep: number | null = null;
      for (let y = -4; y < 3; y += 0.2) { if (m.chamber(x, y, z) < 0) { deep = y + 0.15; break; } }
      if (deep === null) {
        let labial = 0;
        for (let y = 5; y > -4; y -= 0.1) { if (m.outer(x, y, z) < 0) { labial = y; break; } }
        deep = labial - 1.4;
      }
      strokes.push({ a: [x, -6, z], b: [x, deep, z], r: 0.4 });
    }
  }
  // flare for straight-line access along each canal's coronal axis
  m.canals.forEach((c, ci) => {
    const d = slaDirection(m, ci);
    const o = c.spec.orifice;
    const r = Math.max(0.45, c.spec.rOrifice + 0.1);
    strokes.push({ a: [o[0] + d[0] * 0.5, o[1] + d[1] * 0.5, o[2] + d[2] * 0.5], b: [o[0] + d[0] * 14, o[1] + d[1] * 14, o[2] + d[2] * 14], r });
  });
  return strokes;
}

export const ACCESS_LIMITS = { gougeMm: CLINICAL.floorGougeLimitMm.v };
