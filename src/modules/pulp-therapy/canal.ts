import type { V3 } from '../../core/types';

/** Points of a canal path between two distances measured back from the terminus (fromEnd > toEnd). */
export function polyAlong(path: V3[], fromEnd: number, toEnd: number): V3[] {
  const seg: number[] = [0];
  for (let i = 1; i < path.length; i++) seg.push(seg[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1], path[i][2] - path[i - 1][2]));
  const L = seg[seg.length - 1];
  const a = Math.max(0, L - fromEnd), b = Math.min(L, L - toEnd);
  const at = (d: number): V3 => {
    let i = 1;
    while (i < seg.length - 1 && seg[i] < d) i++;
    const t = (d - seg[i - 1]) / Math.max(1e-6, seg[i] - seg[i - 1]);
    const p = path[i - 1], q = path[i];
    return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
  };
  const out: V3[] = [];
  for (let k = 0; k <= 20; k++) out.push(at(a + ((b - a) * k) / 20));
  return out;
}

