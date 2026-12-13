/** Working state of the obturation step (kept outside the procedure slice until it is committed). */
import { create } from 'zustand';
import type { CanalProgress } from '../../../../core/types';
import type { CanalCtx } from '../08-cone-fit/ctx';
import type { ExtensionClass, LateralRun, MasterCone, ObtGlobal, WarmRun } from './model';
import { backfillNeeded, computeFill, pluggerLimitShort, spreaderReach } from './model';
import type { ObtCanalInput, ObturationInput } from './grade';

export interface ObtCanalLive {
  lateral: LateralRun;
  warm: WarmRun;
  reading?: ExtensionClass;
  voidsSeen?: boolean;
}

export type Show = null | { kind: 'spreader' | 'plugger' | 'backfill' | 'sear'; canalId: string; at: number };

interface Live {
  key: string;
  global: ObtGlobal;
  canals: Record<string, ObtCanalLive>;
  xrayTaken: boolean;
  show: Show;
  reset(key: string): void;
  up(id: string, v: Partial<ObtCanalLive>): void;
  setGlobal(v: Partial<ObtGlobal>): void;
  set(v: Partial<Pick<Live, 'xrayTaken' | 'show'>>): void;
}

export const blankObt = (): ObtCanalLive => ({ lateral: { accessory: 0, seared: false, vertical: false }, warm: { hold: false, increments: [] } });

export const useObturation = create<Live>((set) => ({
  key: '',
  global: {},
  canals: {},
  xrayTaken: false,
  show: null,
  reset: (key) => set({ key, global: {}, canals: {}, xrayTaken: false, show: null }),
  up: (id, v) => set((s) => ({ canals: { ...s.canals, [id]: { ...(s.canals[id] ?? blankObt()), ...v } } })),
  setGlobal: (v) => set((s) => ({ global: { ...s.global, ...v } })),
  set: (v) => set(v),
}));

export function masterConeOf(p: CanalProgress | undefined): MasterCone | undefined {
  const m = p?.masterCone;
  return m ? { size: m.size, taper: m.taper, length: m.length, tugBack: m.tugBack, buckled: m.buckled } : undefined;
}

export function toObtInput(ctx: CanalCtx[], progress: Record<string, CanalProgress>, live: Record<string, ObtCanalLive>, global: ObtGlobal, xrayTaken: boolean): ObturationInput {
  const canals: ObtCanalInput[] = ctx.map((c) => {
    const l = live[c.id] ?? blankObt();
    const p = progress[c.id];
    return {
      id: c.id, label: c.label, geom: c.geom, prep: c.prep, assumed: c.assumed,
      dry: p?.dry ?? false,
      cone: masterConeOf(p),
      lateral: l.lateral, warm: l.warm, reading: l.reading, voidsSeen: l.voidsSeen,
    };
  });
  return { canals, global, xrayTaken };
}

/**
 * The span of the canal (lengths from the reference point) filled so far, for the 3D scene and
 * the film: lateral grows coronally as cones are added; warm = apical plug, then the backfill.
 */
export function fillSpan(c: ObtCanalInput, g: ObtGlobal): { from: number; to: number } | null {
  const tech = g.technique ?? 'lateral';
  const orifice = c.geom.orificeLen;
  const f = computeFill(c, g);
  if (tech === 'lateral') {
    const r = c.lateral;
    if (!r || (r.firstSpreaderShort === undefined && !r.seared)) return null;
    if (r.seared) return { from: orifice, to: f.lengthMm };
    const reach = spreaderReach(r.firstSpreaderShort ?? 0, r.accessory);
    return { from: Math.max(orifice, c.prep.wl - reach), to: f.lengthMm };
  }
  const r = c.warm;
  if (!r || r.downpackShort === undefined) return null;
  const reached = Math.max(r.downpackShort, pluggerLimitShort(c.prep));
  const plug = Number.isFinite(reached) ? reached : r.downpackShort;
  const need = backfillNeeded(c, plug);
  const filled = r.increments.reduce((s, i) => s + i.mm, 0);
  return { from: orifice + Math.max(0, need - filled), to: f.lengthMm };
}
