/**
 * The live tooth for the current case: model + voxel grid + carve listeners.
 * Rendering and grading share this one instance.
 */
import type { V3 } from '../core/types';
import { getToothModel, type ToothModel } from './toothModel';
import { getGrid, type ChunkMesh, type CarveOptions, type VoxelGrid } from './voxel';

type Listener = (updated: ChunkMesh[], removedKeys: string[]) => void;
const listeners = new Set<Listener>();

export interface Session {
  model: ToothModel;
  grid: VoxelGrid;
}

let current: Session | null = null;

export function getSession(fdi: number, variantId?: string): Session {
  const model = getToothModel(fdi, variantId);
  if (!current || current.model !== model) {
    current = { model, grid: getGrid(model) };
  }
  return current;
}

export function currentSession(): Session | null {
  return current;
}

export function onRemesh(l: Listener): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** carve a batch of bur strokes, remesh only the touched chunks, notify meshes */
export function carveStrokes(s: Session, strokes: { a: V3; b: V3; r: number; opts?: CarveOptions }[]): number {
  const dirty = new Set<string>();
  for (const st of strokes) for (const k of s.grid.carveCapsule(st.a, st.b, st.r, st.opts)) dirty.add(k);
  if (!dirty.size) return 0;
  const [cx, cy, cz] = s.grid.chunkCounts();
  const updated: ChunkMesh[] = [];
  const empty: string[] = [];
  for (const key of dirty) {
    const [i, j, k] = key.split(',').map(Number);
    if (i >= cx || j >= cy || k >= cz) continue;
    const m = s.grid.meshChunk(i, j, k);
    if (m.positions.length) updated.push(m); else empty.push(key);
  }
  listeners.forEach((l) => l(updated, empty));
  return dirty.size;
}

export function resetCarve(s: Session) {
  s.grid.reset();
  const all = s.grid.meshAll();
  listeners.forEach((l) => l(all, ['*']));
}

/** remesh every chunk after the grid was changed directly (a module writing grid.solid itself) */
export function remeshAll(s: Session) {
  const all = s.grid.meshAll();
  listeners.forEach((l) => l(all, ['*']));
}
