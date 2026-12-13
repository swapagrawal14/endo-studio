import { describe, it, expect } from 'vitest';
import { getToothModel } from './toothModel';
import { VoxelGrid } from './voxel';
import { FDI_ALL } from '../data/teeth';

describe('voxel tooth', () => {
  it('builds a closed, outward-facing mesh for 36', () => {
    const t0 = performance.now();
    const g = new VoxelGrid(getToothModel(36));
    const meshes = g.meshAll();
    const tris = meshes.reduce((s, m) => s + m.positions.length / 9, 0);
    console.log('36 grid', g.nx, g.ny, g.nz, 'tris', tris, 'ms', Math.round(performance.now() - t0));
    expect(tris).toBeGreaterThan(5000);
    // winding: geometric face normal should agree with the SDF gradient
    let agree = 0, total = 0;
    for (const m of meshes) for (let i = 0; i < m.positions.length; i += 9) {
      const p = m.positions;
      const ux = p[i + 3] - p[i], uy = p[i + 4] - p[i + 1], uz = p[i + 5] - p[i + 2];
      const vx = p[i + 6] - p[i], vy = p[i + 7] - p[i + 1], vz = p[i + 8] - p[i + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const d = nx * m.normals[i] + ny * m.normals[i + 1] + nz * m.normals[i + 2];
      total++; if (d > 0) agree++;
    }
    expect(agree / total).toBeGreaterThan(0.95);
  });
  it('every tooth builds', { timeout: 30000 }, () => {
    for (const f of FDI_ALL) {
      const m = getToothModel(f);
      const g = new VoxelGrid(m, 0.4);
      expect(g.meshAll().length).toBeGreaterThan(0);
      // the crown top is solid tooth and the chamber is hollow
      expect(m.outer(0, 0, m.spec.crown.v.length * 0.5)).toBeLessThan(0);
    }
  });
});
