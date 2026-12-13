/** Grading for step 09 (obturation). Pure: plain data in, StepResult out. */
import type { Feedback, StepResult } from '../../../../core/types';
import { band, clamp01, fb, weighted } from '../../../../core/scoring';
import { CLINICAL } from '../../../../data/clinical';
import { OBTURATION as O } from '../../../../data/obturation';
import {
  EXTENSION_LABEL, accessoryNeeded, backfillNeeded, computeFill, extensionClass, extensionScore, pluggerLimitShort,
  type ExtensionClass, type Fill, type ObtCanal, type ObtGlobal,
} from './model';

export interface ObtCanalInput extends ObtCanal {
  assumed?: { wl: boolean; shape: boolean };
  /** what the learner read on the post-op film for this canal */
  reading?: ExtensionClass;
  voidsSeen?: boolean;
}

export interface ObturationInput {
  canals: ObtCanalInput[];
  global: ObtGlobal;
  xrayTaken: boolean;
}

/** Did the learner do anything in this canal with the chosen technique? */
export function started(c: ObtCanal, g: ObtGlobal): boolean {
  if ((g.technique ?? 'lateral') === 'lateral') {
    const r = c.lateral;
    return !!r && (r.firstSpreaderShort !== undefined || r.accessory > 0 || r.seared || r.vertical);
  }
  return c.warm?.downpackShort !== undefined;
}

/** 0..1 for the global sealer choices */
export function sealerScore(g: ObtGlobal): number {
  if (!g.sealer) return 0;
  let s = 1;
  if (!g.application) s -= 0.3;
  if (!g.amount) s -= 0.2;
  if (g.amount === 'excess') s -= 0.4;
  if (g.sealer === 'bioceramic' && g.technique === 'warmVertical') s -= 0.3;
  return clamp01(s);
}

/** 0..1 for how the chosen technique was carried out in one canal */
export function techniqueScore(c: ObtCanal, g: ObtGlobal): number {
  if ((g.technique ?? 'lateral') === 'lateral') {
    const r = c.lateral;
    if (!r || r.firstSpreaderShort === undefined) return r?.seared || r?.vertical ? 0.15 : 0;
    const [lo, hi] = CLINICAL.spreaderShortOfWL.v;
    const depth = band(r.firstSpreaderShort, lo, hi, 1.5);
    const need = accessoryNeeded(c, r.firstSpreaderShort);
    const acc = Math.min(1, r.accessory / need);
    const finish = (r.seared ? 0.5 : 0) + (r.vertical ? 0.5 : 0);
    return (depth + acc + finish) / 3;
  }
  const r = c.warm;
  if (!r || r.downpackShort === undefined) return 0;
  const reached = Math.max(r.downpackShort, pluggerLimitShort(c.prep));
  const [lo, hi] = CLINICAL.downpackShortOfWL.v;
  const depth = Number.isFinite(reached) ? band(reached, lo, hi, 2) : 0;
  const need = backfillNeeded(c, Number.isFinite(reached) ? reached : r.downpackShort);
  const filled = r.increments.reduce((s, i) => s + i.mm, 0);
  const n = r.increments.length;
  const good = n ? r.increments.filter((i) => i.compacted && i.mm <= O.backfillIncrementMm.v[1]).length / n : 0;
  const backfill = need <= 0.25 ? 1 : 0.5 * Math.min(1, filled / need) + 0.5 * good;
  return (depth + (r.hold ? 1 : 0) + backfill) / 3;
}

/** density 1 -> 1, the floor (0.35) -> 0 */
export const qualityScore = (f: Fill) => clamp01((f.density - 0.35) / 0.65);

/** score caps for a canal whose fill is past the apex / more than 2 mm short (MODELLED, see REVIEW.md) */
export const OVER_CAP = 60;
export const UNDER_CAP = 65;

const mm = (x: number) => `${x.toFixed(1)} mm`;

export function gradeCanal(c: ObtCanalInput, g: ObtGlobal, xrayTaken: boolean): { score: number; feedback: Feedback[]; fill?: Fill } {
  const f: Feedback[] = [];
  const name = `${c.label}:`;
  if (!started(c, g)) {
    f.push(fb('error', `${name} not obturated.`, 'GROSSMAN'));
    return { score: 0, feedback: f };
  }
  const fill = computeFill(c, g);
  const tech = g.technique ?? 'lateral';
  if (fill.coneAssumed) f.push(fb('info', `${name} no master cone was recorded in step 08; a #${c.prep.size}/.02 cone at WL was assumed.`));

  // extension
  const ext = extensionClass(fill.shortOfApex);
  if (ext === 'ideal') f.push(fb('good', `${name} fill ends ${mm(fill.shortOfApex)} short of the radiographic apex.`, O.fillIdealShortOfApexMm.src, O.fillIdealShortOfApexMm.loc));
  else if (ext === 'flush') f.push(fb('good', `${name} fill is flush with the apex (${mm(fill.shortOfApex)} short); acceptable, ideal is ${O.fillIdealShortOfApexMm.v[0]}-${O.fillIdealShortOfApexMm.v[1]} mm short.`, O.fillIdealShortOfApexMm.src));
  else if (ext === 'slightlyShort') f.push(fb('warn', `${name} fill ends ${mm(fill.shortOfApex)} short: within the acceptable 0-2 mm, but short of the ideal.`, CLINICAL.acceptableObturationShortMm.src));
  else if (ext === 'under') f.push(fb('error', `${name} underfilled: the fill ends ${mm(fill.shortOfApex)} short of the apex (${mm(fill.underfillMm)} beyond the 2 mm limit). The uncleaned, unfilled apical canal is a cause of failure.`, CLINICAL.acceptableObturationShortMm.src));
  else f.push(fb('error', `${name} overextended: gutta-percha ${mm(fill.overfillMm)} past the radiographic apex. Gross extrusion irritates the periapical tissues and lowers success.`, O.sealerPuffMinorSignificance.src, O.sealerPuffMinorSignificance.loc));
  if (fill.sealerPuff && ext !== 'over') f.push(fb('warn', `${name} small sealer puff past the apex. Usually minor and resorbs; less sealer or a shallower down-pack avoids it.`, O.sealerPuffMinorSignificance.src, O.sealerPuffMinorSignificance.loc));

  // density and voids
  if (fill.voids === 0) f.push(fb('good', `${name} dense, homogeneous fill with no voids.`, O.denseFillNoVoids.src, O.denseFillNoVoids.loc));
  else f.push(fb(fill.voids > 2 ? 'error' : 'warn', `${name} ${fill.voids} void${fill.voids > 1 ? 's' : ''} on the film: ${fill.voidReasons.join('; ')}.`, O.denseFillNoVoids.src, O.denseFillNoVoids.loc));

  // technique detail
  if (tech === 'lateral') {
    const r = c.lateral!;
    const first = r.firstSpreaderShort;
    const [lo, hi] = CLINICAL.spreaderShortOfWL.v;
    if (first === undefined) f.push(fb('error', `${name} no spreader used: a single cone without condensation leaves gaps.`, CLINICAL.spreaderShortOfWL.src, CLINICAL.spreaderShortOfWL.loc));
    else {
      if (first < lo - 0.01) f.push(fb('warn', `${name} first spreader went to ${mm(first)} short of WL, closer than ${lo} mm: wedging there risks a vertical root fracture and drives the master cone past WL.`, CLINICAL.spreaderShortOfWL.src, CLINICAL.spreaderShortOfWL.loc));
      else if (first <= hi + 0.01) f.push(fb('good', `${name} first spreader ${mm(first)} short of WL.`, CLINICAL.spreaderShortOfWL.src, CLINICAL.spreaderShortOfWL.loc));
      const need = accessoryNeeded(c, first);
      if (r.accessory >= need) f.push(fb('good', `${name} ${r.accessory} accessory cones, until the spreader no longer passed the coronal third.`, O.lateralStopAtCoronalThird.src, O.lateralStopAtCoronalThird.loc));
    }
    if (!r.seared) f.push(fb('warn', `${name} excess gutta-percha not seared off at the orifice.`, O.searAtOrifice.src, O.searAtOrifice.loc));
  } else {
    const r = c.warm!;
    const lim = pluggerLimitShort(c.prep);
    const [lo, hi] = CLINICAL.downpackShortOfWL.v;
    if (r.downpackShort !== undefined && lim > r.downpackShort + 0.05) {
      f.push(fb('warn', `${name} the heat plugger bound ${Number.isFinite(lim) ? mm(lim) : 'far'} short of WL, not at the ${mm(r.downpackShort)} you set: a #${c.prep.size}/.${String(Math.round(c.prep.taper * 100)).padStart(2, '0')} preparation is too narrow for it. Warm techniques need a continuous taper of at least .${String(Math.round(O.minTaperForWarm.v * 100)).padStart(2, '0')}.`, O.minTaperForWarm.src, O.minTaperForWarm.loc));
    }
    const reached = fill.downpackReached;
    if (reached !== undefined && reached >= lo - 0.01 && reached <= hi + 0.01) f.push(fb('good', `${name} down-pack to ${mm(reached)} short of WL.`, CLINICAL.downpackShortOfWL.src, CLINICAL.downpackShortOfWL.loc));
    else if (reached !== undefined && reached < lo) f.push(fb('warn', `${name} down-pack to ${mm(reached)} short of WL, deeper than ${lo}-${hi} mm: risk of extruding softened gutta-percha and heating the PDL.`, CLINICAL.downpackShortOfWL.src, CLINICAL.downpackShortOfWL.loc));
    if (r.hold) f.push(fb('good', `${name} apical pressure held while the gutta-percha cooled.`, O.holdPressureSec.src, O.holdPressureSec.loc));
    else f.push(fb('warn', `${name} no pressure held after the down-pack: gutta-percha shrinks as it cools. Hold ${O.holdPressureSec.v[0]}-${O.holdPressureSec.v[1]} s.`, O.holdPressureSec.src, O.holdPressureSec.loc));
    if (fill.coronalComplete) f.push(fb('good', `${name} backfilled to the orifice in ${r.increments.length} increment${r.increments.length > 1 ? 's' : ''}.`, O.backfillIncrementMm.src, O.backfillIncrementMm.loc));
  }

  // film reading
  let film = xrayTaken ? 0.5 : 0;
  if (xrayTaken && c.reading) {
    if (c.reading === ext) { film += 0.25; f.push(fb('good', `${name} you read the fill length correctly (${EXTENSION_LABEL[ext].toLowerCase()}).`)); }
    else f.push(fb('warn', `${name} you read the fill as "${EXTENSION_LABEL[c.reading]}", but it is ${EXTENSION_LABEL[ext].toLowerCase()} (${mm(fill.shortOfApex)} short of the apex).`, O.fillIdealShortOfApexMm.src));
  }
  if (xrayTaken && c.voidsSeen !== undefined) {
    if (c.voidsSeen === fill.voids > 0) film += 0.25;
    else f.push(fb('warn', `${name} you read the fill as ${c.voidsSeen ? 'having voids' : 'void-free'}, but it has ${fill.voids || 'no'} void${fill.voids === 1 ? '' : 's'}.`, O.denseFillNoVoids.src));
  }
  if (c.assumed?.wl || c.assumed?.shape) {
    const parts = [c.assumed.wl ? `WL ${c.prep.wl} mm` : '', c.assumed.shape ? `preparation #${c.prep.size}/.${String(Math.round(c.prep.taper * 100)).padStart(2, '0')}` : ''].filter(Boolean);
    f.push(fb('info', `${name} ${parts.join(' and ')} assumed (earlier step not recorded).`));
  }

  const raw = weighted([
    { w: 35, v: extensionScore(fill.shortOfApex) },
    { w: 25, v: qualityScore(fill) },
    { w: 20, v: techniqueScore(c, g) },
    { w: 10, v: film },
    { w: 10, v: sealerScore(g) },
  ]);
  // an overextended or underfilled canal cannot score well however clean the rest was (grading choice)
  const score = ext === 'over' ? Math.min(raw, OVER_CAP) : ext === 'under' ? Math.min(raw, UNDER_CAP) : raw;
  return { score, feedback: f, fill };
}

export function gradeObturation(input: ObturationInput): StepResult {
  const g = input.global;
  const feedback: Feedback[] = [];
  // sealer
  if (!g.sealer) feedback.push(fb('error', 'No sealer chosen. Gutta-percha does not bond to dentine; the sealer fills the gaps between cones and the canal wall.', O.sealerCoatsWalls.src, O.sealerCoatsWalls.loc));
  else {
    if (g.amount === 'excess') feedback.push(fb('warn', 'Excess sealer: coat the walls lightly. Sealer shrinks and dissolves over time; gutta-percha should make up the bulk.', O.sealerCoatsWalls.src, O.sealerCoatsWalls.loc));
    if (g.application === 'lentulo') feedback.push(fb('info', `Lentulo spiral: run it slowly, ${O.lentuloShortOfWLMm.v[0]}-${O.lentuloShortOfWLMm.v[1]} mm short of WL, and withdraw while it turns.`, O.lentuloShortOfWLMm.src, O.lentuloShortOfWLMm.loc));
    if (g.sealer === 'bioceramic' && g.technique === 'warmVertical') feedback.push(fb('warn', 'Calcium silicate sealer with warm vertical compaction: heat can reduce its flow and setting. Most are made for cold or single-cone use; check the manufacturer.', O.bioceramicHeatCaution.src, O.bioceramicHeatCaution.loc));
    if (g.sealer === 'zoe') feedback.push(fb('info', 'ZOE sealer: clean every trace from the chamber before a bonded restoration; eugenol inhibits resin.', O.eugenolInhibitsResin.src, O.eugenolInhibitsResin.loc));
  }
  if (!input.xrayTaken) feedback.push(fb('error', 'No post-obturation radiograph. Check the length, density and taper of the fill on an IOPA before you seal the access.', O.denseFillNoVoids.src, O.denseFillNoVoids.loc));
  else feedback.push(fb('good', 'Post-obturation IOPA taken.', O.denseFillNoVoids.src));
  const per = input.canals.map((c) => gradeCanal(c, g, input.xrayTaken));
  for (const p of per) feedback.push(...p.feedback);
  const score = per.length ? Math.round(per.reduce((s, p) => s + p.score, 0) / per.length) : 0;
  const metrics: Record<string, number | string | boolean> = { technique: g.technique ?? 'lateral', sealer: g.sealer ?? 'none', xray: input.xrayTaken };
  input.canals.forEach((c, i) => {
    const fl = per[i].fill;
    if (!fl) return;
    metrics[`${c.id}.short`] = fl.shortOfApex;
    metrics[`${c.id}.voids`] = fl.voids;
    metrics[`${c.id}.density`] = Math.round(fl.density * 100) / 100;
  });
  return { score, feedback, metrics };
}
