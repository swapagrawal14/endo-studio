/** Transient view state shared by the shaping Panel and Scene (not part of the procedure record). */
import { create } from 'zustand';

export interface ShownFile {
  kind: 'K' | 'H' | 'rotary';
  size: number;
  taper: number;
  /** target depth from the reference (mm) */
  toLength: number;
  /** bumps on every insertion so the scene replays the advance */
  key: number;
}

interface ShapingUi {
  file: ShownFile | null;
  irrigating: number;
  show(f: Omit<ShownFile, 'key'>): void;
  irrigate(): void;
  clear(): void;
}

export const useShapingUi = create<ShapingUi>((set) => ({
  file: null,
  irrigating: 0,
  show: (f) => set({ file: { ...f, key: Date.now() + Math.random() } }),
  irrigate: () => set({ irrigating: Date.now() }),
  clear: () => set({ file: null }),
}));
