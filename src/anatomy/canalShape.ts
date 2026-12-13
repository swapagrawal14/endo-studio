/** Geometry of a canal before and after shaping (used by rendering and grading). */
import type { CanalProgress } from '../core/types';
import type { CanalModel } from './toothModel';

/** radius (mm) of the original canal at arc parameter t */
export function originalRadius(c: CanalModel, t: number): number {
  return c.tube.radiusAt(t);
}

/** radius of the prepared canal at a given length from the reference point */
export function shapedRadiusAtLength(len: number, size: number, taper: number, wl: number): number {
  if (len > wl) return 0;
  return (size / 100 + taper * (wl - len)) / 2;
}

export function canalRadius(c: CanalModel, t: number, p?: CanalProgress): number {
  const r0 = originalRadius(c, t);
  if (!p?.shaped || p.wl === undefined) return r0;
  const len = c.refToOrifice + t * c.tube.len;
  return Math.max(r0, shapedRadiusAtLength(len, p.shaped.size, p.shaped.taper, p.wl));
}

/** canal diameter (mm) at a depth below WL for an irrigation needle check */
export function preparedDiameterShortOfWL(size: number, taper: number, mmShort: number): number {
  return size / 100 + taper * mmShort;
}
