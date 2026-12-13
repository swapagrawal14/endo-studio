import type { Feedback, StepResult } from '../../../../core/types';
import { band, fb, weighted } from '../../../../core/scoring';
import { OBTURATION as O } from '../../../../data/obturation';
import type { CanalGeom, ConeChoice, ConeSeat, ConeStatus, Prep } from './fit';

export interface ConeFitCanal {
  id: string;
  label: string;
  geom: CanalGeom;
  prep: Prep;
  assumed?: { wl: boolean; shape: boolean };
  /** paper points used, and what the last one looked like */
  points: number;
  lastPoint?: 'wet' | 'damp' | 'dry' | 'bloody';
  cone?: { choice: ConeChoice; seat: ConeSeat };
  tugChecked: boolean;
  /** what the learner read on the cone-fit radiograph for this canal */
  reading?: ConeStatus;
}

export interface ConeFitInput {
  canals: ConeFitCanal[];
  xrayTaken: boolean;
}

export const STATUS_LABEL: Record<ConeStatus, string> = {
  ok: 'At WL',
  short: 'Short',
  long: 'Long',
  buckled: 'Buckled',
};

export function coneScore(c: ConeFitCanal): number {
  if (!c.cone) return 0;
  const { seat } = c.cone;
  if (seat.status === 'buckled') return 0;
  if (seat.status === 'long') return seat.pastApex ? 0 : 0.2;
  if (seat.status === 'short') return 0.6 * band(c.prep.wl - seat.tipLen, 0, O.coneWithinWLMm.v, 2);
  return seat.tugBack ? 1 : 0.6;
}

export function gradeCanal(c: ConeFitCanal, xrayTaken: boolean): { score: number; feedback: Feedback[] } {
  const f: Feedback[] = [];
  const name = `${c.label}:`;
  // drying
  const dry = c.lastPoint === 'dry' ? 1 : c.lastPoint === 'damp' ? 0.5 : 0;
  if (c.lastPoint === 'bloody') f.push(fb('error', `${name} blood on the paper point tip. The canal was prepared past the constriction (WL ${c.prep.wl} mm vs canal terminus ${c.geom.canalLen.toFixed(1)} mm); recheck the working length.`, O.bloodOnPointMeansLongWL.src));
  else if (dry === 1) f.push(fb('good', `${name} dried with ${c.points} paper point${c.points === 1 ? '' : 's'} until one came out dry.`, O.paperPointToWL.src, O.paperPointToWL.loc));
  else if (c.points === 0) f.push(fb('error', `${name} not dried. Sealer does not adapt to a wet canal: use paper points at WL until one comes out dry.`, O.paperPointToWL.src));
  else f.push(fb('warn', `${name} the last paper point was still ${c.lastPoint}. Keep going until a point comes out dry.`, O.paperPointToWL.src));

  // cone
  let sizing = 0;
  if (!c.cone) {
    f.push(fb('error', `${name} no master cone fitted.`, 'GROSSMAN'));
  } else {
    const { choice, seat } = c.cone;
    const eff = Math.round(seat.tipDia * 100);
    const taperOk = choice.taper <= c.prep.taper + 1e-9;
    const sizeOk = Math.abs(eff - c.prep.size) <= 3;
    sizing = (taperOk ? 0.5 : 0) + (sizeOk ? 0.5 : 0);
    const cone = `#${choice.size}/.${String(Math.round(choice.taper * 100)).padStart(2, '0')}${choice.trimMm ? ` (tip trimmed ${choice.trimMm} mm, now ~#${eff})` : ''}`;
    if (seat.status === 'ok' && seat.tugBack) f.push(fb('good', `${name} ${cone} seated at ${seat.tipLen.toFixed(1)} mm (WL ${c.prep.wl}) with apical tug-back.`, 'GROSSMAN', 'Master cone selection'));
    else if (seat.status === 'ok') f.push(fb('warn', `${name} ${cone} reached WL but slides out with no tug-back: it is loose and may go long. Trim ${O.coneTrimMm.v} mm off the tip or take the next size.`, O.coneTrimMm.src, O.coneTrimMm.loc));
    else if (seat.status === 'short') f.push(fb('error', `${name} ${cone} stops ${(c.prep.wl - seat.tipLen).toFixed(1)} mm short of WL${seat.binding === 'coronal' ? ': it binds coronally (cone taper more than the preparation), a false tug-back' : c.prep.ledge ? ': it catches on the ledge' : ': cone too large for the apical preparation'}.`, seat.binding === 'coronal' ? O.coneTaperNotOverPrep.src : 'GROSSMAN'));
    else if (seat.status === 'long') f.push(fb('error', `${name} ${cone} goes ${(seat.tipLen - c.prep.wl).toFixed(1)} mm past WL${seat.pastApex ? ', beyond the radiographic apex' : ''}. Trim the tip or use a larger cone so it binds at WL.`, O.coneTrimMm.src, O.coneTrimMm.loc));
    else f.push(fb('error', `${name} ${cone} buckled: a fine cone was forced past the point where it caught. Never force gutta-percha; find why it stops (ledge, debris, under-prepared canal).`, O.buckleMaxConeSize.src));
    if (!taperOk && seat.status !== 'short') f.push(fb('warn', `${name} cone taper .${Math.round(choice.taper * 100)} is more than the preparation (.${Math.round(c.prep.taper * 100)}); it risks binding coronally.`, O.coneTaperNotOverPrep.src));
  }
  if (c.cone && !c.tugChecked) f.push(fb('warn', `${name} tug-back not checked. Pull gently: a well-fitting cone resists removal.`, 'GROSSMAN'));
  // radiograph reading
  let xr = xrayTaken ? 0.5 : 0;
  if (xrayTaken && c.cone && c.reading) {
    if (c.reading === c.cone.seat.status) { xr += 0.5; f.push(fb('good', `${name} you read the cone-fit film correctly (${STATUS_LABEL[c.reading].toLowerCase()}).`)); }
    else f.push(fb('warn', `${name} you read the film as "${STATUS_LABEL[c.reading]}", but the cone is ${STATUS_LABEL[c.cone.seat.status].toLowerCase()}.`, 'GROSSMAN'));
  }
  if (c.assumed?.wl || c.assumed?.shape) f.push(fb('info', `${name} ${c.assumed.wl ? `WL assumed ${c.prep.wl} mm` : ''}${c.assumed.wl && c.assumed.shape ? ', ' : ''}${c.assumed.shape ? `preparation assumed #${c.prep.size}/.${Math.round(c.prep.taper * 100).toString().padStart(2, '0')}` : ''} (earlier step not recorded).`));
  const score = weighted([
    { w: 20, v: dry },
    { w: 35, v: coneScore(c) },
    { w: 15, v: sizing },
    { w: 10, v: c.cone && c.tugChecked ? 1 : 0 },
    { w: 20, v: xr },
  ]);
  return { score, feedback: f };
}

export function gradeConeFit(input: ConeFitInput): StepResult {
  const per = input.canals.map((c) => gradeCanal(c, input.xrayTaken));
  const score = per.length ? Math.round(per.reduce((s, p) => s + p.score, 0) / per.length) : 0;
  const feedback: Feedback[] = [];
  if (!input.xrayTaken) feedback.push(fb('error', 'No cone-fit radiograph. Always confirm the master cone position on an IOPA before you obturate.', 'GROSSMAN', 'Master cone selection'));
  else feedback.push(fb('good', 'Cone-fit IOPA taken before obturation.', 'GROSSMAN'));
  for (const p of per) feedback.push(...p.feedback);
  const metrics: Record<string, number | string | boolean> = { xray: input.xrayTaken };
  for (const c of input.canals) {
    metrics[`${c.id}.points`] = c.points;
    if (c.cone) { metrics[`${c.id}.cone`] = c.cone.seat.status; metrics[`${c.id}.tip`] = c.cone.seat.tipLen; }
  }
  return { score, feedback, metrics };
}
