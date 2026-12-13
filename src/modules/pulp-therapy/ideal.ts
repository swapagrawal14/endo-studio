/** The textbook version of every step, for "Show me" and the tests. */
import type { PulpCase, ProcKind } from '../../data/pulpCases';
import { PT } from '../../data/pulpTherapy';
import { isPrimaryProc } from './procedures';
import type { CaseAnswers, HemoAnswers, IsoAnswers, MatAnswers, PrepAnswers, RestAnswers } from './state';
import { getTooth } from '../../data/teeth';

export const idealCase = (c: PulpCase): CaseAnswers => ({ procChoice: c.answer, dxChoice: c.dx, viewedXray: true });
export const idealIso = (): IsoAnswers => ({ la: true, dam: true, disinfect: true });

export function idealPrep(p: ProcKind): PrepAnswers {
  const base: PrepAnswers = { periphery: false, roofRemoved: false, levelMm: 1.5, depthMm: 0.5, wlShortMm: 0, fileMax: 25 };
  switch (p) {
    case 'ipc': return { ...base, removal: 'selectiveFirm', periphery: true };
    case 'dpc': return { ...base, dpcJudge: 'suitable', dpcAction: 'rinse' };
    case 'pulpotomyPrimary': return { ...base, roofRemoved: true, levelMm: 0, instrument: 'slowRound' };
    case 'pulpotomyFull': return { ...base, roofRemoved: true, levelMm: 0, instrument: 'highDiamond' };
    case 'pulpotomyCvek': return { ...base, depthMm: 2, instrument: 'highDiamond' };
    case 'pulpectomyPrimary': return { ...base, wlShortMm: 1.5, fileMax: 30, irrigant: 'naoclDilute' };
    case 'apexification': return { ...base, wlShortMm: 1, irrigant: 'naoclDilute', minimalInstrumentation: true };
    default: return base;
  }
}

export function idealHemo(p: ProcKind, c: PulpCase): HemoAnswers {
  const base: HemoAnswers = { minutes: 0, paperPoints: 0, dressingWeeks: 0 };
  if (p === 'ipc') return { ...base, ipcCheck: 'noExposure' };
  if (p === 'pulpectomyPrimary') return { ...base, paperPoints: 3, dressing: 'none' };
  if (p === 'apexification') return { ...base, paperPoints: 3, dressing: 'caoh', dressingWeeks: 2 };
  const lim = isPrimaryProc(p) ? PT.hemostasisMaxMinPrimary.v : PT.hemostasisMaxMinPermanent.v;
  const stops = c.bleedMin <= lim;
  return { ...base, agent: isPrimaryProc(p) ? 'salinePellet' : 'naoclPellet', minutes: stops ? c.bleedMin : lim, decision: stops ? 'proceed' : 'escalate' };
}

export function idealMat(p: ProcKind): MatAnswers {
  const base: MatAnswers = { layerMm: 1, contact: 0, fillMm: -3 };
  switch (p) {
    case 'ipc': return { ...base, material: 'caoh', layerMm: 1, base: 'rmgi' };
    case 'pulpectomyPrimary': return { ...base, material: 'zoe', fillMm: 0, carrier: 'lentulo' };
    case 'apexification': return { ...base, material: 'mta', layerMm: 4 };
    default: return { ...base, material: 'mta', layerMm: 2, base: 'rmgi' };
  }
}

export function idealRest(p: ProcKind, c: PulpCase): RestAnswers {
  const t = getTooth(c.tooth);
  const primaryTooth = !!t.primary;
  const restoration = primaryTooth ? 'ssc' : p === 'apexification' ? (c.needsPost ? 'postCoreCrown' : 'composite') : 'composite';
  return { restoration, timing: p === 'apexification' ? 'delayed' : 'sameVisit', recallMonths: 6 };
}
