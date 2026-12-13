/** Small signed-distance toolkit (mm). Negative = inside. */
import type { V3 } from '../core/types';

export const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** polynomial smooth minimum (union) */
export function smin(a: number, b: number, k: number): number {
  if (k <= 0) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}
/** smooth maximum (intersection / subtraction) */
export function smax(a: number, b: number, k: number): number {
  return -smin(-a, -b, k);
}

export function sdSphere(px: number, py: number, pz: number, c: V3, r: number) {
  return Math.hypot(px - c[0], py - c[1], pz - c[2]) - r;
}

/** iq's ellipsoid bound (good near the surface) */
export function sdEllipsoid(px: number, py: number, pz: number, c: V3, r: V3) {
  const x = (px - c[0]) / r[0], y = (py - c[1]) / r[1], z = (pz - c[2]) / r[2];
  const k0 = Math.hypot(x, y, z);
  const k1 = Math.hypot(x / r[0], y / r[1], z / r[2]);
  if (k1 === 0) return -Math.min(r[0], r[1], r[2]);
  return (k0 * (k0 - 1)) / k1;
}

/** capsule from a to b with radius r */
export function sdCapsule(px: number, py: number, pz: number, a: V3, b: V3, r: number) {
  const pax = px - a[0], pay = py - a[1], paz = pz - a[2];
  const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2];
  const h = clamp((pax * bax + pay * bay + paz * baz) / (bax * bax + bay * bay + baz * baz || 1), 0, 1);
  return Math.hypot(pax - bax * h, pay - bay * h, paz - baz * h) - r;
}

/**
 * Polyline "tube" with a radius that varies along its length, optionally elliptical in the xy plane.
 * Returns [distance, t (0..1 along the arc)].
 */
export class Tube {
  pts: V3[];
  cum: number[];
  len: number;
  bbMin: V3;
  bbMax: V3;
  constructor(pts: V3[], public r0: number, public r1: number, public ell: [number, number] = [1, 1], public taperPow = 1) {
    this.pts = pts;
    this.cum = [0];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      this.cum.push(this.cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
    }
    this.len = this.cum[this.cum.length - 1];
    const rMax = Math.max(r0, r1) * Math.max(ell[0], ell[1]) + 0.5;
    this.bbMin = [Infinity, Infinity, Infinity];
    this.bbMax = [-Infinity, -Infinity, -Infinity];
    for (const p of pts) for (let k = 0; k < 3; k++) {
      this.bbMin[k] = Math.min(this.bbMin[k], p[k] - rMax);
      this.bbMax[k] = Math.max(this.bbMax[k], p[k] + rMax);
    }
  }
  radiusAt(t: number) {
    return lerp(this.r0, this.r1, Math.pow(clamp(t, 0, 1), this.taperPow));
  }
  /** returns signed distance; writes the arc parameter into out[0] */
  dist(px: number, py: number, pz: number, out?: number[]): number {
    if (px < this.bbMin[0] - 2 || py < this.bbMin[1] - 2 || pz < this.bbMin[2] - 2 || px > this.bbMax[0] + 2 || py > this.bbMax[1] + 2 || pz > this.bbMax[2] + 2) {
      return 3;
    }
    let best = Infinity, bt = 0, bx = 0, by = 0, bz = 0;
    const P = this.pts;
    for (let i = 1; i < P.length; i++) {
      const a = P[i - 1], b = P[i];
      const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2];
      const pax = px - a[0], pay = py - a[1], paz = pz - a[2];
      const L2 = bax * bax + bay * bay + baz * baz || 1;
      const h = clamp((pax * bax + pay * bay + paz * baz) / L2, 0, 1);
      const dx = pax - bax * h, dy = pay - bay * h, dz = paz - baz * h;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < best) {
        best = d2;
        bt = (this.cum[i - 1] + h * (this.cum[i] - this.cum[i - 1])) / this.len;
        bx = dx; by = dy; bz = dz;
      }
    }
    const r = this.radiusAt(bt);
    if (out) out[0] = bt;
    if (this.ell[0] === 1 && this.ell[1] === 1) return Math.sqrt(best) - r;
    const m = Math.min(this.ell[0], this.ell[1]);
    const qx = (bx * m) / this.ell[0], qy = (by * m) / this.ell[1];
    return (Math.hypot(qx, qy, bz) - r * m);
  }
  /** point and tangent at arc parameter t */
  at(t: number): { p: V3; tan: V3 } {
    const s = clamp(t, 0, 1) * this.len;
    let i = 1;
    while (i < this.cum.length - 1 && this.cum[i] < s) i++;
    const a = this.pts[i - 1], b = this.pts[i];
    const seg = this.cum[i] - this.cum[i - 1] || 1;
    const h = (s - this.cum[i - 1]) / seg;
    const tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2];
    const tl = Math.hypot(tx, ty, tz) || 1;
    return { p: [a[0] + tx * h, a[1] + ty * h, a[2] + tz * h], tan: [tx / tl, ty / tl, tz / tl] };
  }
}
