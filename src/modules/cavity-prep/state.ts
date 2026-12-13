/**
 * Cavity-prep module state. The module keeps its own small store instead of adding slices to
 * core/types.ts: the chosen case, the learner's design answers, the bur, the live metrics.
 * The voxel field for the case (large, mutable) lives outside React, like the voxel grid itself.
 */
import { create } from 'zustand';
import type { V3 } from '../../core/types';
import { useApp } from '../../core/store';
import { getSession, remeshAll } from '../../anatomy/session';
import { CAVITY_CASES, getCavityCase, type CavityCase } from '../../data/cavityCases';
import type { CavityClass, Material } from '../../data/cavityPrep';
import { cariesSdf, placeNeighbour, toNeighbour, type Neighbour } from './geometry';
import { preparePrepField, type PrepField } from './field';
import type { CavityMetrics } from './metrics';
import type { BurId } from './burs';

export const MODULE_ID = 'cavity-prep';

export interface CavityUi {
  caseId: string;
  clsPick: CavityClass | null;
  materialPick: Material | null;
  /** material the preparation is graded for (the pick when it is indicated, else the indicated one) */
  material: Material | null;
  burId: BurId;
  bursUsed: BurId[];
  metrics: CavityMetrics | null;
  neighbourMm3: number;
  strokes: number;
  /** bumps whenever the field is rebuilt (scene guides re-read it) */
  fieldVersion: number;
  set(p: Partial<Omit<CavityUi, 'set'>>): void;
}

export const useCavity = create<CavityUi>((set) => ({
  caseId: CAVITY_CASES[0].id,
  clsPick: null,
  materialPick: null,
  material: null,
  burId: 'b330',
  bursUsed: [],
  metrics: null,
  neighbourMm3: 0,
  strokes: 0,
  fieldVersion: 0,
  set: (p) => set(p),
}));

/** the material a case is prepared for when the learner has not chosen one yet */
export function defaultMaterial(c: CavityCase): Material {
  return c.materials.composite.ok ? 'composite' : 'amalgam';
}

/* ---------------- the live field ---------------- */

let field: PrepField | null = null;
let neighbour: Neighbour | null | undefined;
const nbCells = new Set<string>();

export const activeField = () => field;
export const activeNeighbour = () => neighbour ?? null;

const STAIN_ENAMEL: V3 = [0.42, 0.29, 0.17];
const STAIN_DENTIN: V3 = [0.62, 0.43, 0.2];

/**
 * Build (or rebuild) the field for the current case and material: fresh tooth, Class IV loss,
 * caries stain on the mesh. Returns the field.
 */
export function ensureField(force = false): PrepField {
  const st = useCavity.getState();
  const c = getCavityCase(st.caseId);
  const material = st.material ?? defaultMaterial(c);
  if (!force && field && field.caseId === c.id && field.material === material) return field;
  const app = useApp.getState();
  if (app.proc.case.fdi !== c.fdi) app.setTooth(c.fdi);
  const s = getSession(c.fdi);
  field = preparePrepField(s.grid, s.model, c, material);
  const les = field.ideal.lesion;
  const lo: V3 = [les.C[0] - les.R[0] - 1.5, les.C[1] - les.R[1] - 1.5, les.C[2] - les.R[2] - 1.5];
  const hi: V3 = [les.C[0] + les.R[0] + 1.5, les.C[1] + les.R[1] + 1.5, les.C[2] + les.R[2] + 1.5];
  const m = s.model;
  s.grid.colorHook = (x, y, z, rgb) => {
    if (x < lo[0] || y < lo[1] || z < lo[2] || x > hi[0] || y > hi[1] || z > hi[2]) return rgb;
    const d = cariesSdf(les, [x, y, z]);
    if (d > 0.12) return rgb;
    const t = Math.min(1, (0.12 - d) / 0.14);
    const deep = -s.grid.sample(s.grid.outer0, x, y, z) > (z > 0 ? m.enamelThickness(z) : 0);
    const c2 = deep ? STAIN_DENTIN : STAIN_ENAMEL;
    return [rgb[0] + (c2[0] - rgb[0]) * t, rgb[1] + (c2[1] - rgb[1]) * t, rgb[2] + (c2[2] - rgb[2]) * t];
  };
  remeshAll(s);
  neighbour = c.kind === 'proximalPost' || c.kind === 'proximalAnt' ? placeNeighbour(m, field.ideal.lesion.n[0] < 0 ? 1 : -1) : null;
  nbCells.clear();
  useCavity.setState((u) => ({ metrics: null, neighbourMm3: 0, strokes: 0, bursUsed: [], fieldVersion: u.fieldVersion + 1 }));
  return field;
}

/** drop the field and give the plain tooth back (leaving the module) */
export function releaseCavity() {
  if (!field) return;
  const s = getSession(field.model.spec.fdi);
  s.grid.colorHook = null;
  s.grid.reset();
  remeshAll(s);
  field = null;
  neighbour = undefined;
  nbCells.clear();
}

/** record bur contact with the adjacent tooth; returns the damaged volume so far (mm³) */
export function touchNeighbour(caps: { a: V3; b: V3; r: number }[]): number {
  const nb = neighbour;
  if (!nb) return 0;
  const H = 0.1;
  for (const c of caps) {
    const mid: V3 = [(c.a[0] + c.b[0]) / 2, (c.a[1] + c.b[1]) / 2, (c.a[2] + c.b[2]) / 2];
    const half = Math.hypot(c.b[0] - c.a[0], c.b[1] - c.a[1], c.b[2] - c.a[2]) / 2;
    const qm = toNeighbour(nb, mid);
    if (nb.model.outer(qm[0], qm[1], qm[2]) > c.r + half + 0.3) continue;
    const lo = [Math.min(c.a[0], c.b[0]) - c.r, Math.min(c.a[1], c.b[1]) - c.r, Math.min(c.a[2], c.b[2]) - c.r];
    const hi = [Math.max(c.a[0], c.b[0]) + c.r, Math.max(c.a[1], c.b[1]) + c.r, Math.max(c.a[2], c.b[2]) + c.r];
    const bx = c.b[0] - c.a[0], by = c.b[1] - c.a[1], bz = c.b[2] - c.a[2];
    const L2 = bx * bx + by * by + bz * bz || 1e-9;
    for (let x = Math.floor(lo[0] / H) * H; x <= hi[0]; x += H) for (let y = Math.floor(lo[1] / H) * H; y <= hi[1]; y += H) for (let z = Math.floor(lo[2] / H) * H; z <= hi[2]; z += H) {
      const px = x - c.a[0], py = y - c.a[1], pz = z - c.a[2];
      const t = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / L2));
      if (Math.hypot(px - bx * t, py - by * t, pz - bz * t) > c.r) continue;
      const q = toNeighbour(nb, [x, y, z]);
      if (nb.model.outer(q[0], q[1], q[2]) < 0) nbCells.add(`${Math.round(x / H)},${Math.round(y / H)},${Math.round(z / H)}`);
    }
  }
  return Math.round(nbCells.size * H * H * H * 1000) / 1000;
}

// leaving the module (home screen or another module) restores the plain tooth for everyone else
useApp.subscribe((s, prev) => {
  if (prev.moduleId === MODULE_ID && (s.moduleId !== MODULE_ID || (s.screen === 'home' && prev.screen !== 'home'))) releaseCavity();
});

// handle for the walkthrough script and debugging, next to window.__endo
if (typeof window !== 'undefined') (window as any).__cavity = { store: useCavity, field: () => field };
