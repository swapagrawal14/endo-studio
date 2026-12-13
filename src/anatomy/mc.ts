/** Generic marching cubes over an SDF function (for pulp, gingiva, bone: meshed once). */
import { edgeTable, triTable } from 'three/examples/jsm/objects/MarchingCubes.js';
import type { V3 } from '../core/types';

export interface Polygonized {
  positions: Float32Array;
  normals: Float32Array;
}

export function polygonize(fn: (x: number, y: number, z: number) => number, min: V3, max: V3, h: number): Polygonized {
  const nx = Math.ceil((max[0] - min[0]) / h) + 1;
  const ny = Math.ceil((max[1] - min[1]) / h) + 1;
  const nz = Math.ceil((max[2] - min[2]) / h) + 1;
  const f = new Float32Array(nx * ny * nz);
  let p = 0;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++, p++) {
    const edge = i === 0 || j === 0 || k === 0 || i === nx - 1 || j === ny - 1 || k === nz - 1;
    const v = fn(min[0] + i * h, min[1] + j * h, min[2] + k * h);
    f[p] = edge ? Math.max(v, 0.05) : v;
  }
  const id = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  const samp = (x: number, y: number, z: number) => {
    const fx = (x - min[0]) / h, fy = (y - min[1]) / h, fz = (z - min[2]) / h;
    const i = Math.max(0, Math.min(nx - 2, Math.floor(fx))), j = Math.max(0, Math.min(ny - 2, Math.floor(fy))), k = Math.max(0, Math.min(nz - 2, Math.floor(fz)));
    const tx = Math.min(1, Math.max(0, fx - i)), ty = Math.min(1, Math.max(0, fy - j)), tz = Math.min(1, Math.max(0, fz - k));
    const a = id(i, j, k), sy = nx, sz = nx * ny;
    const c00 = f[a] * (1 - tx) + f[a + 1] * tx, c10 = f[a + sy] * (1 - tx) + f[a + sy + 1] * tx;
    const c01 = f[a + sz] * (1 - tx) + f[a + sz + 1] * tx, c11 = f[a + sz + sy] * (1 - tx) + f[a + sz + sy + 1] * tx;
    return (c00 * (1 - ty) + c10 * ty) * (1 - tz) + (c01 * (1 - ty) + c11 * ty) * tz;
  };
  const pos: number[] = [], nor: number[] = [];
  const ox = [0, 1, 1, 0, 0, 1, 1, 0], oy = [0, 0, 1, 1, 0, 0, 1, 1], oz = [0, 0, 0, 0, 1, 1, 1, 1];
  const E = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
  const cv = new Float64Array(8), vl = new Float64Array(36);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let cube = 0;
    for (let c = 0; c < 8; c++) { const v = f[id(i + ox[c], j + oy[c], k + oz[c])]; cv[c] = v; if (v < 0) cube |= 1 << c; }
    const edges = edgeTable[cube];
    if (!edges) continue;
    for (let e = 0; e < 12; e++) {
      if (!(edges & (1 << e))) continue;
      const [a, b] = E[e];
      const t = cv[a] === cv[b] ? 0.5 : cv[a] / (cv[a] - cv[b]);
      vl[e * 3] = min[0] + (i + ox[a] + (ox[b] - ox[a]) * t) * h;
      vl[e * 3 + 1] = min[1] + (j + oy[a] + (oy[b] - oy[a]) * t) * h;
      vl[e * 3 + 2] = min[2] + (k + oz[a] + (oz[b] - oz[a]) * t) * h;
    }
    const base = cube * 16;
    for (let n = 0; triTable[base + n] !== -1; n += 3) {
      for (const m of [0, 2, 1]) {
        const e = triTable[base + n + m];
        const x = vl[e * 3], y = vl[e * 3 + 1], z = vl[e * 3 + 2];
        pos.push(x, y, z);
        const d = h * 0.7;
        const gx = samp(x + d, y, z) - samp(x - d, y, z), gy = samp(x, y + d, z) - samp(x, y - d, z), gz = samp(x, y, z + d) - samp(x, y, z - d);
        const l = Math.hypot(gx, gy, gz) || 1;
        nor.push(gx / l, gy / l, gz / l);
      }
    }
  }
  return { positions: new Float32Array(pos), normals: new Float32Array(nor) };
}
