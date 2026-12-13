/** Geometry for the scene guides: the ghost ideal preparation and its outline on the tooth surface. */
import * as THREE from 'three';
import type { V3 } from '../../core/types';
import { polygonize } from '../../anatomy/mc';
import { axisOf, columnSurface, toNeighbour, type Neighbour } from './geometry';
import type { PrepField } from './field';

/** the ideal preparation as a translucent volume (inside the uncut tooth only) */
export function idealVolume(f: PrepField): THREE.BufferGeometry {
  const g = f.grid;
  const { roiMin, roiMax } = f.ideal;
  const P = polygonize((x, y, z) => Math.max(f.ideal.sdf([x, y, z]), g.sample(f.baseGrid, x, y, z)), roiMin, roiMax, 0.2);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(P.positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(P.normals, 3));
  return geo;
}

/** points along the ideal outline on the uncut surface, seen down the bur */
export function outlinePoints(f: PrepField): V3[] {
  const A = f.ideal.burDir;
  const { k, s } = axisOf(A);
  const [a, b] = ([0, 1, 2] as const).filter((x) => x !== k);
  const col = columnSurface(f.model, A);
  const { roiMin, roiMax } = f.ideal;
  const H = 0.08;
  const na = Math.ceil((roiMax[a] - roiMin[a]) / H) + 1, nb = Math.ceil((roiMax[b] - roiMin[b]) / H) + 1;
  const S: (V3 | null)[] = new Array(na * nb);
  const v = new Float32Array(na * nb);
  for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) {
    const p: V3 = [0, 0, 0];
    p[a] = roiMin[a] + i * H; p[b] = roiMin[b] + j * H; p[k] = (roiMin[k] + roiMax[k]) / 2;
    const d = col.depth(p);
    const n = i * nb + j;
    if (Number.isNaN(d)) { S[n] = null; v[n] = 1; continue; }
    const surf: V3 = [p[0], p[1], p[2]];
    surf[k] = p[k] - s * d;
    S[n] = surf;
    v[n] = f.ideal.sdf([surf[0] + A[0] * 0.15, surf[1] + A[1] * 0.15, surf[2] + A[2] * 0.15]);
  }
  const out: V3[] = [];
  const edge = (n0: number, n1: number) => {
    const p0 = S[n0], p1 = S[n1];
    if (!p0 || !p1 || (v[n0] < 0) === (v[n1] < 0)) return;
    const t = v[n0] / (v[n0] - v[n1]);
    out.push([p0[0] + (p1[0] - p0[0]) * t - A[0] * 0.06, p0[1] + (p1[1] - p0[1]) * t - A[1] * 0.06, p0[2] + (p1[2] - p0[2]) * t - A[2] * 0.06]);
  };
  for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) {
    if (i + 1 < na) edge(i * nb + j, (i + 1) * nb + j);
    if (j + 1 < nb) edge(i * nb + j, i * nb + j + 1);
  }
  return out;
}

/** the adjacent tooth's crown, in the prepared tooth's frame */
export function neighbourCrown(nb: Neighbour): THREE.BufferGeometry {
  const m = nb.model;
  const L = m.spec.crown.v.length;
  const w = m.spec.crown.v.mdCrown / 2 + 0.6, bl = m.spec.crown.v.blCrown / 2 + 0.8;
  // neighbour-local box -> our frame: x_ours = mirror * x_nb + dir * off
  const xa = nb.mirror * -w + nb.dir * nb.off, xb = nb.mirror * w + nb.dir * nb.off;
  const min: V3 = [Math.min(xa, xb), -bl, -1.2], max: V3 = [Math.max(xa, xb), bl, L + 0.8];
  const P = polygonize((x, y, z) => { const q = toNeighbour(nb, [x, y, z]); return Math.max(m.outer(q[0], q[1], q[2]), -1.0 - z); }, min, max, 0.3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(P.positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(P.normals, 3));
  return geo;
}
