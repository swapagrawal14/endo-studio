/**
 * Builds the irrigation grading inputs from the procedure state: WL from step 05 and the prepared
 * shape from step 06, with textbook defaults (reported as assumed) when an earlier step was skipped.
 */
import type { ProcedureState } from '../../../../core/types';
import type { CanalModel } from '../../../../anatomy/toothModel';
import { ISO_SIZES } from '../../../../data/clinical';
import { IRRIGATION } from '../../../../data/irrigation';
import { wlFor } from '../06-shaping/plan';
import type { IrrCanalInput, Prep } from './grade';

function nearestIso(size: number): number {
  let best = ISO_SIZES[0];
  for (const s of ISO_SIZES) if (Math.abs(s - size) < Math.abs(best - size)) best = s;
  return best;
}

export function prepFor(c: CanalModel, proc: ProcedureState): { prep: Prep; assumed: boolean } {
  const sh = proc.canals.canals[c.spec.id]?.shaped;
  if (sh) return { prep: { size: sh.size, taper: sh.taper }, assumed: false };
  return { prep: { size: nearestIso(c.spec.mafRange[0]), taper: IRRIGATION.assumedPrepTaper.v }, assumed: true };
}

export function irrigationInputs(models: CanalModel[], proc: ProcedureState): IrrCanalInput[] {
  return models.map((c) => {
    const { wl, estimated } = wlFor(c, proc.canals.canals[c.spec.id]);
    const { prep, assumed } = prepFor(c, proc);
    return {
      id: c.spec.id,
      label: c.spec.id,
      wl,
      prep,
      assumed: { wl: estimated, shape: assumed },
      events: proc.irrigation.events.filter((e) => e.canalId === c.spec.id),
    };
  });
}
