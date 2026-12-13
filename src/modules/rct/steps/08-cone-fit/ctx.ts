/**
 * Reads what earlier steps recorded about each canal (WL, shaped size and taper, ledges) and fills
 * gaps with textbook defaults so steps 08-10 still work when an earlier step was skipped.
 * Every default is reported back so the grader can say what it assumed.
 */
import type { ProcedureState } from '../../../../core/types';
import type { ToothModel } from '../../../../anatomy/toothModel';
import { ISO_SIZES } from '../../../../data/clinical';
import { defaultWL, type CanalGeom, type Prep } from './fit';

export interface CanalCtx {
  id: string;
  label: string;
  geom: CanalGeom;
  prep: Prep;
  /** which values were assumed because an earlier step did not record them */
  assumed: { wl: boolean; shape: boolean };
}

export function nearestIso(size: number): number {
  let best = ISO_SIZES[0];
  for (const s of ISO_SIZES) if (Math.abs(s - size) < Math.abs(best - size)) best = s;
  return best;
}

export function canalContexts(model: ToothModel, proc: ProcedureState): CanalCtx[] {
  return model.canals.map((cm) => {
    const pr = proc.canals.canals[cm.spec.id] ?? { found: true, negotiated: true };
    const geom: CanalGeom = { orificeLen: cm.refToOrifice, canalLen: cm.canalLen, apexLen: cm.apexLen };
    const wl = pr.wl ?? defaultWL(geom);
    const size = pr.shaped?.size ?? nearestIso(cm.spec.mafRange[0]);
    const taper = pr.shaped?.taper ?? 0.04;
    return {
      id: cm.spec.id,
      label: cm.spec.label,
      geom,
      prep: { wl, size, taper, ledge: !!pr.ledge },
      assumed: { wl: pr.wl === undefined, shape: !pr.shaped },
    };
  });
}
