/**
 * Voxel grid of the tooth's signed distance, carved by burs and remeshed chunk by chunk
 * with marching cubes. Lives outside React state (it is large and mutated in place).
 */
import { edgeTable, triTable } from 'three/examples/jsm/objects/MarchingCubes.js';
import type { V3 } from '../core/types';
import type { ToothModel } from './toothModel';
import { clamp, smoothstep } from './sdf';

export const CHUNK = 16;

export interface ChunkMesh {
  key: string;
  positions: Float32Array;
  normals: Float32Array;
  colors: Float32Array;
}

export interface CarveOptions {
  /** a safe-ended (non-end-cutting) bur: does not cut below this z (tooth-local) */
  noCutBelowZ?: number;
  /** only cut where this returns true (e.g. a slow round bur that removes soft carious dentin only) */
  mask?: (x: number, y: number, z: number) => boolean;
}

// enamel, dentin, floor, cementum colours (linear-ish sRGB, tuned for the studio look)
const ENAMEL: V3 = [0.94, 0.9, 0.8];
const DENTIN: V3 = [0.95, 0.8, 0.55];
const FLOOR: V3 = [0.48, 0.36, 0.28];
const CEMENTUM: V3 = [0.9, 0.82, 0.64];

export class VoxelGrid {
  nx: number; ny: number; nz: number;
  origin: V3;
  h: number;
  solid: Float32Array;
  solid0: Float32Array;
  outer0: Float32Array;
  pulp0: Float32Array;
  version = 0;
  removedVoxels = 0;
  /** optional per-vertex tint applied when meshing (e.g. a module staining caries); null = plain tooth */
  colorHook: ((x: number, y: number, z: number, rgb: V3) => V3) | null = null;

  constructor(public model: ToothModel, h = 0.25) {
    this.h = h;
    const { min, max } = model.bounds;
    this.origin = [min[0], min[1], min[2]];
    this.nx = Math.ceil((max[0] - min[0]) / h) + 1;
    this.ny = Math.ceil((max[1] - min[1]) / h) + 1;
    this.nz = Math.ceil((max[2] - min[2]) / h) + 1;
    const N = this.nx * this.ny * this.nz;
    this.solid = new Float32Array(N);
    this.outer0 = new Float32Array(N);
    this.pulp0 = new Float32Array(N);
    let p = 0;
    for (let k = 0; k < this.nz; k++) {
      const z = this.origin[2] + k * h;
      for (let j = 0; j < this.ny; j++) {
        const y = this.origin[1] + j * h;
        for (let i = 0; i < this.nx; i++, p++) {
          const x = this.origin[0] + i * h;
          const o = model.outer(x, y, z);
          this.outer0[p] = o;
          if (o < 1.2) {
            const pu = model.pulp(x, y, z);
            this.pulp0[p] = pu;
            this.solid[p] = Math.max(o, -pu);
          } else {
            this.pulp0[p] = 5;
            this.solid[p] = o;
          }
        }
      }
    }
    // keep the grid boundary outside the tooth so meshes are closed
    for (let k = 0; k < this.nz; k++) for (let j = 0; j < this.ny; j++) for (let i = 0; i < this.nx; i++) {
      if (i === 0 || j === 0 || k === 0 || i === this.nx - 1 || j === this.ny - 1 || k === this.nz - 1) {
        const q = this.idx(i, j, k);
        this.solid[q] = Math.max(this.solid[q], 0.1);
      }
    }
    this.solid0 = this.solid.slice();
  }

  idx(i: number, j: number, k: number) {
    return i + this.nx * (j + this.ny * k);
  }

  /** trilinear sample of a field at tooth-local coordinates */
  sample(field: Float32Array, x: number, y: number, z: number): number {
    const fx = (x - this.origin[0]) / this.h, fy = (y - this.origin[1]) / this.h, fz = (z - this.origin[2]) / this.h;
    const i = clamp(Math.floor(fx), 0, this.nx - 2), j = clamp(Math.floor(fy), 0, this.ny - 2), k = clamp(Math.floor(fz), 0, this.nz - 2);
    const tx = clamp(fx - i, 0, 1), ty = clamp(fy - j, 0, 1), tz = clamp(fz - k, 0, 1);
    const a = this.idx(i, j, k), sx = 1, sy = this.nx, sz = this.nx * this.ny;
    const c00 = field[a] * (1 - tx) + field[a + sx] * tx;
    const c10 = field[a + sy] * (1 - tx) + field[a + sy + sx] * tx;
    const c01 = field[a + sz] * (1 - tx) + field[a + sz + sx] * tx;
    const c11 = field[a + sz + sy] * (1 - tx) + field[a + sz + sy + sx] * tx;
    return (c00 * (1 - ty) + c10 * ty) * (1 - tz) + (c01 * (1 - ty) + c11 * ty) * tz;
  }

  pos(i: number, j: number, k: number): V3 {
    return [this.origin[0] + i * this.h, this.origin[1] + j * this.h, this.origin[2] + k * this.h];
  }

  chunkCounts(): V3 {
    return [Math.ceil((this.nx - 1) / CHUNK), Math.ceil((this.ny - 1) / CHUNK), Math.ceil((this.nz - 1) / CHUNK)];
  }

  /**
   * Remove material inside a capsule (a bur stroke). Returns dirty chunk keys.
   * The removed field is max(solid, -capsule).
   */
  carveCapsule(a: V3, b: V3, r: number, opts: CarveOptions = {}): Set<string> {
    const dirty = new Set<string>();
    const h = this.h;
    const lo = [Math.min(a[0], b[0]) - r - h, Math.min(a[1], b[1]) - r - h, Math.min(a[2], b[2]) - r - h];
    const hi = [Math.max(a[0], b[0]) + r + h, Math.max(a[1], b[1]) + r + h, Math.max(a[2], b[2]) + r + h];
    const i0 = clamp(Math.floor((lo[0] - this.origin[0]) / h), 1, this.nx - 2), i1 = clamp(Math.ceil((hi[0] - this.origin[0]) / h), 1, this.nx - 2);
    const j0 = clamp(Math.floor((lo[1] - this.origin[1]) / h), 1, this.ny - 2), j1 = clamp(Math.ceil((hi[1] - this.origin[1]) / h), 1, this.ny - 2);
    const k0 = clamp(Math.floor((lo[2] - this.origin[2]) / h), 1, this.nz - 2), k1 = clamp(Math.ceil((hi[2] - this.origin[2]) / h), 1, this.nz - 2);
    const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2];
    const L2 = bax * bax + bay * bay + baz * baz || 1e-9;
    let changed = false;
    for (let k = k0; k <= k1; k++) {
      const z = this.origin[2] + k * h;
      if (opts.noCutBelowZ !== undefined && z < opts.noCutBelowZ) continue;
      for (let j = j0; j <= j1; j++) {
        const y = this.origin[1] + j * h;
        for (let i = i0; i <= i1; i++) {
          const x = this.origin[0] + i * h;
          if (opts.mask && !opts.mask(x, y, z)) continue;
          const pax = x - a[0], pay = y - a[1], paz = z - a[2];
          const t = clamp((pax * bax + pay * bay + paz * baz) / L2, 0, 1);
          const d = Math.hypot(pax - bax * t, pay - bay * t, paz - baz * t) - r;
          const q = this.idx(i, j, k);
          const nv = Math.max(this.solid[q], -d);
          if (nv !== this.solid[q]) {
            if (this.solid[q] < 0 && nv >= 0) this.removedVoxels++;
            this.solid[q] = nv;
            changed = true;
            // mark this and neighbouring chunks (cells that share this sample)
            for (const di of [-1, 0]) for (const dj of [-1, 0]) for (const dk of [-1, 0]) {
              const ci = Math.floor((i + di) / CHUNK), cj = Math.floor((j + dj) / CHUNK), ck = Math.floor((k + dk) / CHUNK);
              if (ci >= 0 && cj >= 0 && ck >= 0) dirty.add(`${ci},${cj},${ck}`);
            }
          }
        }
      }
    }
    if (changed) this.version++;
    return dirty;
  }

  /** restore the uncut tooth */
  reset() {
    this.solid.set(this.solid0);
    this.removedVoxels = 0;
    this.version++;
  }

  /** Marching cubes over one chunk (cells [ci*CHUNK, ...)). */
  meshChunk(ci: number, cj: number, ck: number): ChunkMesh {
    const pos: number[] = [], nor: number[] = [], col: number[] = [];
    const { nx, ny, nz, h, solid } = this;
    const i0 = ci * CHUNK, j0 = cj * CHUNK, k0 = ck * CHUNK;
    const i1 = Math.min(i0 + CHUNK, nx - 1), j1 = Math.min(j0 + CHUNK, ny - 1), k1 = Math.min(k0 + CHUNK, nz - 1);
    const cv = new Float64Array(8);
    const vlist = new Float64Array(36);
    const ox = [0, 1, 1, 0, 0, 1, 1, 0], oy = [0, 0, 1, 1, 0, 0, 1, 1], oz = [0, 0, 0, 0, 1, 1, 1, 1];
    const E = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
    const model = this.model;
    const ch = model.spec.chamber.v;
    for (let k = k0; k < k1; k++) for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
      let cube = 0;
      for (let c = 0; c < 8; c++) {
        const v = solid[this.idx(i + ox[c], j + oy[c], k + oz[c])];
        cv[c] = v;
        if (v < 0) cube |= 1 << c;
      }
      const edges = edgeTable[cube];
      if (edges === 0) continue;
      for (let e = 0; e < 12; e++) {
        if (!(edges & (1 << e))) continue;
        const [a, b] = E[e];
        const va = cv[a], vb = cv[b];
        const t = va === vb ? 0.5 : va / (va - vb);
        vlist[e * 3] = this.origin[0] + (i + ox[a] + (ox[b] - ox[a]) * t) * h;
        vlist[e * 3 + 1] = this.origin[1] + (j + oy[a] + (oy[b] - oy[a]) * t) * h;
        vlist[e * 3 + 2] = this.origin[2] + (k + oz[a] + (oz[b] - oz[a]) * t) * h;
      }
      const base = cube * 16;
      for (let n = 0; triTable[base + n] !== -1; n += 3) {
        // reverse the table winding so faces point out of the solid (negative inside)
        for (const m of [0, 2, 1]) {
          const e = triTable[base + n + m];
          const x = vlist[e * 3], y = vlist[e * 3 + 1], z = vlist[e * 3 + 2];
          pos.push(x, y, z);
          const g = this.gradient(x, y, z);
          nor.push(g[0], g[1], g[2]);
          // material colour from depth below the ORIGINAL surface
          const depth = -this.sample(this.outer0, x, y, z);
          const et = model.enamelThickness(z);
          let r: number, gg: number, bb: number;
          if (z > -0.05 && et > 0) {
            const f = smoothstep(et - 0.2, et + 0.15, depth);
            r = ENAMEL[0] + (DENTIN[0] - ENAMEL[0]) * f;
            gg = ENAMEL[1] + (DENTIN[1] - ENAMEL[1]) * f;
            bb = ENAMEL[2] + (DENTIN[2] - ENAMEL[2]) * f;
          } else if (depth < 0.12) {
            [r, gg, bb] = CEMENTUM;
          } else {
            [r, gg, bb] = DENTIN;
          }
          // the chamber floor is darker than the walls (Krasner & Rankow law of colour change)
          const pu = this.sample(this.pulp0, x, y, z);
          if (pu < 0.35 && z < ch.floorZ + 0.7 && !model.spec.isAnterior) {
            const f = smoothstep(0.35, 0.0, pu) * smoothstep(ch.floorZ + 0.7, ch.floorZ + 0.1, z);
            r += (FLOOR[0] - r) * f; gg += (FLOOR[1] - gg) * f; bb += (FLOOR[2] - bb) * f;
          }
          if (this.colorHook) [r, gg, bb] = this.colorHook(x, y, z, [r, gg, bb]);
          col.push(r, gg, bb);
        }
      }
    }
    return { key: `${ci},${cj},${ck}`, positions: new Float32Array(pos), normals: new Float32Array(nor), colors: new Float32Array(col) };
  }

  gradient(x: number, y: number, z: number): V3 {
    const e = this.h * 0.75;
    const f = this.solid;
    const gx = this.sample(f, x + e, y, z) - this.sample(f, x - e, y, z);
    const gy = this.sample(f, x, y + e, z) - this.sample(f, x, y - e, z);
    const gz = this.sample(f, x, y, z + e) - this.sample(f, x, y, z - e);
    const l = Math.hypot(gx, gy, gz) || 1;
    return [gx / l, gy / l, gz / l];
  }

  /** mesh every chunk */
  meshAll(): ChunkMesh[] {
    const [cx, cy, cz] = this.chunkCounts();
    const out: ChunkMesh[] = [];
    for (let k = 0; k < cz; k++) for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++) {
      const m = this.meshChunk(i, j, k);
      if (m.positions.length) out.push(m);
    }
    return out;
  }

  /** true if the solid at point p has been removed relative to the uncut tooth */
  isRemoved(x: number, y: number, z: number) {
    return this.sample(this.solid0, x, y, z) < 0 && this.sample(this.solid, x, y, z) >= 0;
  }
}

/* ---------------- session cache: one grid per (tooth, variant) ---------------- */

const grids = new Map<string, VoxelGrid>();
export function getGrid(model: ToothModel): VoxelGrid {
  const key = `${model.spec.fdi}:${model.variant.id}`;
  let g = grids.get(key);
  if (!g) {
    g = new VoxelGrid(model);
    grids.set(key, g);
  }
  return g;
}
export function dropGrids() {
  grids.clear();
}
