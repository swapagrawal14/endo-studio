import type { Feedback, StepResult } from '../../../../core/types';
import { band, fb, weighted } from '../../../../core/scoring';
import { PT } from '../../../../data/pulpTherapy';
import type { ProcKind } from '../../../../data/pulpCases';
import { RESTORATION_LABELS, family, restorationScore } from '../../procedures';
import type { RestAnswers } from '../../state';

export interface RestoreCtx { anterior: boolean; needsPost: boolean; primaryTooth: boolean }

export function gradeRestore(proc: ProcKind, ctx: RestoreCtx, a: RestAnswers): StepResult {
  const f: Feedback[] = [];
  const rv = a.restoration ? restorationScore(proc, a.restoration, ctx) : 0;
  if (!a.restoration) f.push(fb('error', 'Choose the restoration.'));
  else if (rv === 1) f.push(fb('good', `${RESTORATION_LABELS[a.restoration]}.`, ctx.primaryTooth ? 'AAPD' : proc === 'apexification' ? 'COHEN' : 'AAPD'));
  else if (ctx.primaryTooth) f.push(fb('warn', PT.sscAfterPulpTherapy.v, 'AAPD', PT.sscAfterPulpTherapy.loc));
  else if (proc === 'apexification') f.push(fb('warn', PT.apexMtaBackfill.v, 'COHEN', PT.apexMtaBackfill.loc));
  else f.push(fb(rv < 0.5 ? 'error' : 'warn', PT.sealingRestoration.v, 'AAPD', PT.sealingRestoration.loc));

  // a delayed definitive restoration is fine for apexification (the MTA plug sets first) but costs marks elsewhere
  const tv = a.timing === 'sameVisit' ? 1 : a.timing === 'delayed' ? (proc === 'apexification' ? 1 : 0.5) : 0;
  if (!a.timing) f.push(fb('error', 'When will the definitive restoration go on?'));
  else if (tv === 1) f.push(fb('good', proc === 'apexification' && a.timing === 'delayed' ? 'Moist pellet over the MTA, temporary seal, definitive restoration once the plug has set.' : 'Definitive, sealed restoration at the same visit.', proc === 'apexification' ? 'COHEN' : 'AAPD'));
  else f.push(fb('warn', PT.sealingRestoration.v, 'AAPD', PT.sealingRestoration.loc));

  const [lo, hi] = PT.recallMonths.v;
  const cv = band(a.recallMonths, lo, hi, 3);
  f.push(cv === 1 ? fb('good', `Clinical and radiographic review at ${a.recallMonths} months${family(proc) === 'wound' && !ctx.primaryTooth ? ' (check vitality and a dentin bridge / continued root growth)' : ''}.`, 'AAPD', PT.recallMonths.loc) : fb('warn', `First review at ${a.recallMonths} months; ${PT.recallMonths.note}`, 'AAPD', PT.recallMonths.loc));
  if (proc === 'ipc') f.push(fb('info', PT.ipcReentry.v, 'AAPD', PT.ipcReentry.loc));
  return { score: weighted([{ w: 55, v: rv }, { w: 20, v: tv }, { w: 25, v: cv }]), feedback: f, metrics: { restoration: a.restoration ?? '', recall: a.recallMonths } };
}
