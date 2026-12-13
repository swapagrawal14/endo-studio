import type { Feedback, StepResult } from '../../../../core/types';
import { band, fb, weighted } from '../../../../core/scoring';
import { PT } from '../../../../data/pulpTherapy';
import { PROC_LABELS, type PulpCase, type ProcKind } from '../../../../data/pulpCases';
import { AGENT_LABELS, agentScore, family, hemostasisLimit } from '../../procedures';
import type { HemoAnswers } from '../../state';

/** Paper points that come out wet before one comes out dry (modelled). */
export const POINTS_TO_DRY = 3;

/** Simulation: bleeding stops once the pellet has been held for the case's bleed time. */
export function bleedingStopped(c: PulpCase, minutes: number): boolean {
  return c.bleedMin < 99 && minutes >= c.bleedMin;
}

/**
 * `proc` is the procedure being performed (before any escalation made in this step).
 * Haemostasis is the diagnostic test of the remaining pulp: proceed only once bleeding stops within
 * the limit; escalate when it does not.
 */
export function gradeHemostasis(proc: ProcKind, c: PulpCase, a: HemoAnswers): StepResult {
  const f: Feedback[] = [];
  const fam = family(proc);
  if (fam === 'ipc') {
    const ok = a.ipcCheck === 'noExposure';
    f.push(ok ? fb('good', 'No exposure: a layer of affected dentin protects the pulp. No haemostasis needed.', 'AAPD', 'Indirect pulp treatment') : fb('error', 'There is no exposure here: the leathery dentin over the pulp is meant to stay. Do not convert to a direct cap.', 'AAPD', 'Indirect pulp treatment'));
    return { score: ok ? 100 : 30, feedback: f };
  }
  if (fam === 'canal') {
    const dry = a.paperPoints >= POINTS_TO_DRY;
    const parts = [{ w: 50, v: dry ? 1 : a.paperPoints / POINTS_TO_DRY }];
    f.push(dry ? fb('good', `Canals dried with paper points (${a.paperPoints}) before the material.`, 'GROSSMAN') : fb('error', 'Dry the canals with paper points until one comes out dry before placing the material.', 'GROSSMAN'));
    if (proc === 'apexification') {
      const dv = a.dressing === 'caoh' ? 1 : 0;
      const wv = a.dressing === 'caoh' ? band(a.dressingWeeks, PT.caohDressingWeeks.v[0], PT.caohDressingWeeks.v[1], 2) : 0;
      parts.push({ w: 25, v: dv }, { w: 25, v: wv });
      f.push(dv ? fb('good', 'Calcium hydroxide dressing to disinfect before the apical barrier.', 'COHEN', PT.caohDressingWeeks.loc) : fb('error', `${PT.caohDressingWeeks.note}`, 'COHEN', PT.caohDressingWeeks.loc));
      if (dv) f.push(wv === 1 ? fb('good', `Dressing left ${a.dressingWeeks} week(s).`, 'COHEN') : fb('warn', `${a.dressingWeeks} week(s): ${PT.caohDressingWeeks.note}`, 'COHEN', PT.caohDressingWeeks.loc));
    } else {
      const v = a.dressing === 'formocresol' ? 0.3 : 1;
      parts.push({ w: 50, v });
      f.push(v === 1 ? fb('good', 'Single-visit primary pulpectomy, or a Ca(OH)2 dressing if the canals stay wet: both acceptable.', 'MCDONALD', PT.pulpectomyIrrigant.loc) : fb('warn', `Formocresol dressing is avoidable. ${PT.formocresolSafety.v}`, 'IARC'));
    }
    return { score: weighted(parts), feedback: f, metrics: { paperPoints: a.paperPoints } };
  }

  // wound procedures: DPC, pulpotomies
  const lim = hemostasisLimit(proc);
  const stopped = bleedingStopped(c, a.minutes);
  const stoppable = c.bleedMin <= lim.min;
  let dv = 0;
  if (stoppable) {
    if (a.decision === 'proceed' && stopped) { dv = 1; f.push(fb('good', `Bleeding stopped at ${a.minutes} min: the remaining pulp is healthy enough to keep.`, lim.src)); }
    else if (a.decision === 'proceed') { dv = 0; f.push(fb('error', 'You placed the material on a bleeding pulp. A clot under the material is the classic cause of failure: hold the pellet until bleeding stops.', lim.src)); }
    else if (a.decision === 'escalate') { dv = 0.3; f.push(fb('warn', `Bleeding was controllable (it stops by ${c.bleedMin} min). Escalating removed healthy pulp unnecessarily.`, lim.src)); }
  } else {
    if (a.decision === 'escalate' && a.minutes >= lim.min) { dv = 1; f.push(fb('good', `No haemostasis after ${a.minutes} min (limit ≈ ${lim.min} min): the remaining pulp is inflamed. Correctly changed to ${c.escalateTo && c.escalateTo !== 'extraction' ? PROC_LABELS[c.escalateTo] : 'extraction'}.`, lim.src)); }
    else if (a.decision === 'escalate') { dv = 0.7; f.push(fb('warn', `Escalation was right, but give the pellet a fair trial (about ${lim.min} min) first.`, lim.src)); }
    else { dv = 0; f.push(fb('error', `Bleeding never stopped, yet you proceeded. Uncontrolled bleeding after about ${lim.min} min means inflamed radicular pulp: ${c.escalateTo && c.escalateTo !== 'extraction' ? PROC_LABELS[c.escalateTo] : 'extraction'} is indicated.`, lim.src)); }
  }
  if (!a.decision) f.push(fb('error', 'Decide: proceed to the material, or escalate.'));
  const av = a.agent ? agentScore(proc, a.agent) : 0;
  f.push(!a.agent ? fb('error', 'Choose a haemostatic agent.') : av >= 0.9 ? fb('good', `${AGENT_LABELS[a.agent]}.`, proc === 'pulpotomyPrimary' ? 'MCDONALD' : 'AAE_VPT') : fb('warn', proc === 'pulpotomyPrimary' ? PT.hemostasisPrimaryAgent.v : PT.hemostasisAgentPermanent.v, proc === 'pulpotomyPrimary' ? 'MCDONALD' : 'AAE_VPT'));
  if (a.agent === 'dryPressure') f.push(fb('warn', 'Firm pressure with dry cotton tears the clot off again when removed and can mask inflamed pulp.', 'AAE_VPT'));
  if (a.agent === 'ferricSulfate' && proc !== 'pulpotomyPrimary') f.push(fb('warn', 'Ferric sulfate is a primary-tooth pulpotomy agent; it can mask bleeding from inflamed pulp in a permanent tooth.', 'AAPD'));
  const over = stoppable && stopped ? Math.max(0, a.minutes - c.bleedMin) : Math.max(0, a.minutes - lim.min);
  const tv = 1 - Math.min(1, over / 5);
  if (over > 1) f.push(fb('info', `Pellet held ${over} min longer than needed.`));
  return { score: weighted([{ w: 60, v: dv }, { w: 25, v: av }, { w: 15, v: tv }]), feedback: f, metrics: { minutes: a.minutes, decision: a.decision ?? '' } };
}
