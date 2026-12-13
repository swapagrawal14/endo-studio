/** Transient view state shared by the irrigation Panel and Scene (not part of the procedure record). */
import { create } from 'zustand';
import type { IrrigantId, NeedleId } from '../../../../data/irrigation';

export interface NeedlePreview {
  irrigant: IrrigantId;
  needle: NeedleId;
  /** mm short of WL (negative = past WL) */
  short: number;
  bound: boolean;
  activating: boolean;
}

interface IrrUi {
  preview: NeedlePreview | null;
  /** time of the last delivery (drives the flush animation) */
  flushAt: number;
  /** time of the last hypochlorite accident (drives the periapical extrusion) */
  accidentAt: number;
  setPreview(p: NeedlePreview | null): void;
  flush(): void;
  accident(): void;
}

export const useIrrUi = create<IrrUi>((set) => ({
  preview: null,
  flushAt: 0,
  accidentAt: 0,
  setPreview: (p) => set({ preview: p }),
  flush: () => set({ flushAt: Date.now() }),
  accident: () => set({ accidentAt: Date.now() }),
}));
