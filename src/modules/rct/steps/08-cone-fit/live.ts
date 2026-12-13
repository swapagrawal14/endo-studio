/** Working state of the cone-fit step (kept outside the procedure slice until it is committed). */
import { create } from 'zustand';
import type { ConeChoice, ConeSeat, ConeStatus } from './fit';

export interface ConeFitCanalLive {
  points: number;
  readings: ('wet' | 'damp' | 'dry' | 'bloody')[];
  choice?: ConeChoice;
  seat?: ConeSeat;
  tugChecked: boolean;
  reading?: ConeStatus;
}

interface Live {
  key: string;
  canals: Record<string, ConeFitCanalLive>;
  xrayTaken: boolean;
  /** what the 3D scene shows in the active canal right now */
  show: null | { kind: 'paper'; wet: number; at: number } | { kind: 'cone'; at: number };
  reset(key: string): void;
  up(id: string, v: Partial<ConeFitCanalLive>): void;
  set(v: Partial<Pick<Live, 'xrayTaken' | 'show'>>): void;
}

export const blankCanal = (): ConeFitCanalLive => ({ points: 0, readings: [], tugChecked: false });

export const useConeFit = create<Live>((set) => ({
  key: '',
  canals: {},
  xrayTaken: false,
  show: null,
  reset: (key) => set({ key, canals: {}, xrayTaken: false, show: null }),
  up: (id, v) => set((s) => ({ canals: { ...s.canals, [id]: { ...(s.canals[id] ?? blankCanal()), ...v } } })),
  set: (v) => set(v),
}));
