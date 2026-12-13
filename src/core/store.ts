/** Global app state (zustand). Steps write only their own procedure slice via `patch`. */
import { create } from 'zustand';
import type { ProcedureState, StepResult } from './types';
import { getTooth, getVariant } from '../data/teeth';
import { defaultScenarioFor } from '../data/scenarios';

export type Screen = 'home' | 'procedure' | 'report';

export interface ViewState {
  xray: boolean;
  cutaway: boolean;
  guide: boolean;
  lite: boolean;
  radiograph: null | { title: string; key: number };
}

export interface AppState {
  screen: Screen;
  moduleId: string;
  stepIndex: number;
  maxReached: number;
  proc: ProcedureState;
  results: Record<string, StepResult>;
  view: ViewState;
  hinglish: boolean;
  /** bumps whenever the voxel grid changes, so meshes and graders refresh */
  gridVersion: number;
  activeCanal: string | null;
  toast: { text: string; level: 'good' | 'warn' | 'error' | 'info'; key: number } | null;

  setScreen(s: Screen): void;
  startModule(id: string): void;
  setTooth(fdi: number, variantId?: string): void;
  patch<K extends keyof ProcedureState>(k: K, v: Partial<ProcedureState[K]>): void;
  complete(stepId: string, r: StepResult): void;
  goto(i: number): void;
  next(): void;
  setView(v: Partial<ViewState>): void;
  setHinglish(b: boolean): void;
  bumpGrid(): void;
  setActiveCanal(id: string | null): void;
  showToast(text: string, level?: 'good' | 'warn' | 'error' | 'info'): void;
  showRadiograph(title: string): void;
  resetProcedure(): void;
}

export function freshProcedure(fdi = 36, variantId?: string): ProcedureState {
  const v = getVariant(fdi, variantId);
  const canals: ProcedureState['canals']['canals'] = {};
  for (const c of v.canals) canals[c.id] = { found: false, negotiated: false };
  return {
    case: { fdi, variantId: v.id, scenarioId: defaultScenarioFor(getTooth(fdi)).id, viewedIopa: false },
    isolation: { ligature: false, damPlaced: false, sealed: false },
    access: { burId: 'round', strokes: 0 },
    canals: { canals, extirpated: false, explorerTaps: 0, missedTaps: 0 },
    shaping: { sequence: [] },
    irrigation: { events: [] },
    obturation: { accessoryCones: 0, seared: false },
    restoration: { orificeBarrier: false, postOpTaken: false },
  };
}

export const useApp = create<AppState>((set, get) => ({
  screen: 'home',
  moduleId: 'rct',
  stepIndex: 0,
  maxReached: 0,
  proc: freshProcedure(),
  results: {},
  view: { xray: false, cutaway: false, guide: true, lite: false, radiograph: null },
  hinglish: false,
  gridVersion: 0,
  activeCanal: null,
  toast: null,

  setScreen: (screen) => set({ screen }),
  startModule: (id) => set({ moduleId: id, screen: 'procedure', stepIndex: 0, maxReached: 0, results: {}, proc: freshProcedure(get().proc.case.fdi, get().proc.case.variantId) }),
  setTooth: (fdi, variantId) => set({ proc: freshProcedure(fdi, variantId), results: {}, maxReached: 0, gridVersion: get().gridVersion + 1, activeCanal: null }),
  patch: (k, v) => set((s) => ({ proc: { ...s.proc, [k]: { ...s.proc[k], ...v } } })),
  complete: (stepId, r) => set((s) => ({ results: { ...s.results, [stepId]: r } })),
  goto: (i) => set((s) => ({ stepIndex: i, maxReached: Math.max(s.maxReached, i), view: { ...s.view, radiograph: null } })),
  next: () => set((s) => ({ stepIndex: s.stepIndex + 1, maxReached: Math.max(s.maxReached, s.stepIndex + 1), view: { ...s.view, radiograph: null } })),
  setView: (v) => set((s) => ({ view: { ...s.view, ...v } })),
  setHinglish: (b) => set({ hinglish: b }),
  bumpGrid: () => set((s) => ({ gridVersion: s.gridVersion + 1 })),
  setActiveCanal: (id) => set({ activeCanal: id }),
  showToast: (text, level = 'info') => set({ toast: { text, level, key: Date.now() } }),
  showRadiograph: (title) => set((s) => ({ view: { ...s.view, radiograph: { title, key: Date.now() } } })),
  resetProcedure: () => set((s) => ({ proc: freshProcedure(s.proc.case.fdi, s.proc.case.variantId), results: {}, stepIndex: 0, maxReached: 0, gridVersion: s.gridVersion + 1 })),
}));
