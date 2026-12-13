/**
 * Positions along a canal measured the way a clinician measures: mm from the reference point
 * (cusp tip / incisal edge) down the file path. Above the orifice the path runs straight up the
 * canal's coronal axis (straight-line access). Shared by the shaping and irrigation scenes.
 */
import type { V3 } from '../../../../core/types';
import type { CanalModel } from '../../../../anatomy/toothModel';

export function coronalAxis(c: CanalModel): V3 {
  const { tan } = c.tube.at(0);
  const l = Math.hypot(tan[0], tan[1], tan[2]) || 1;
  return [-tan[0] / l, -tan[1] / l, -tan[2] / l];
}

/** point at length L from the reference (L may be negative: above the reference) */
export function pointAtLength(c: CanalModel, L: number): V3 {
  if (L >= c.refToOrifice) {
    const s = L - c.refToOrifice;
    if (s <= c.tube.len) return c.tube.at(s / c.tube.len).p;
    // beyond the canal terminus: continue along the apical tangent
    const { p, tan } = c.tube.at(1);
    const e = s - c.tube.len;
    return [p[0] + tan[0] * e, p[1] + tan[1] * e, p[2] + tan[2] * e];
  }
  const o = c.tube.at(0).p;
  const up = coronalAxis(c);
  const d = c.refToOrifice - L;
  return [o[0] + up[0] * d, o[1] + up[1] * d, o[2] + up[2] * d];
}

/** polyline from length `from` (coronal) to length `to` (apical), tip last */
export function pathBetween(c: CanalModel, from: number, to: number, step = 0.4): V3[] {
  const n = Math.max(2, Math.ceil(Math.abs(to - from) / step));
  const pts: V3[] = [];
  for (let i = 0; i <= n; i++) pts.push(pointAtLength(c, from + ((to - from) * i) / n));
  return pts;
}
