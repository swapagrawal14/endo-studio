/** Grading for step 10 (coronal seal and restoration plan). Pure: plain data in, StepResult out. */
import type { Feedback, RestorationSlice, StepResult } from '../../../../core/types';
import { band, clamp01, fb, weighted } from '../../../../core/scoring';
import { CLINICAL } from '../../../../data/clinical';
import { OBTURATION as O } from '../../../../data/obturation';

export type Barrier = NonNullable<RestorationSlice['barrierMaterial']>;
export type Core = 'temporaryOnly' | 'composite' | 'amalgamCore';
export type Coverage = NonNullable<RestorationSlice['coverage']>;

export interface RestorationInput {
  isAnterior: boolean;
  /** sealer used in step 09 */
  sealer?: 'zoe' | 'epoxy' | 'bioceramic' | 'calciumHydroxide';
  /** at least one canal obturated in step 09 */
  obturated: boolean;
  /** mm of gutta-percha removed below the orifices; undefined = excess GP left in the chamber */
  gpCutMm?: number;
  /** z (tooth-local, mm; CEJ = 0) of each canal orifice, for the anterior below-CEJ check */
  orificeZ: number[];
  chamberCleaned: boolean;
  barrier?: Barrier;
  core?: Core;
  temporaryMm?: number;
  coverage?: Coverage;
  xrayTaken: boolean;
}

/** total barrier thickness: the space left below the orifice plus the layer over the floor */
export const barrierThickness = (cut: number) => cut + O.barrierFloorLayerMm.v;

/** highest point of the remaining gutta-percha (tooth-local z) */
export const gpTopZ = (orificeZ: number[], cut: number) => Math.max(...orificeZ) - cut;

export function gpScore(r: RestorationInput): number {
  if (r.gpCutMm === undefined) return 0;
  const [, hi] = O.gpCutBelowOrificeMm.v;
  let s = band(r.gpCutMm, 0, hi, O.gpCutTooDeepMm.v - hi + 0.5);
  if (r.isAnterior && r.orificeZ.length && gpTopZ(r.orificeZ, r.gpCutMm) > 0) s *= 0.5;
  return s;
}

export function barrierScore(r: RestorationInput): number {
  if (!r.barrier || r.barrier === 'none') return 0;
  const [lo, hi] = CLINICAL.orificeBarrierMm.v;
  return band(barrierThickness(r.gpCutMm ?? 0), lo, hi, 1.5);
}

export function sealScore(r: RestorationInput): number {
  if (!r.core) return 0;
  if (r.core === 'temporaryOnly') return 0.6 * band(r.temporaryMm ?? 0, CLINICAL.tempSealMinMm.v, O.tempSealMaxGradedMm.v, 2);
  if (r.core === 'amalgamCore' && r.isAnterior) return 0.3;
  const bonded = r.core === 'composite' || r.barrier === 'flowable';
  if (bonded && r.sealer === 'zoe' && !r.chamberCleaned) return 0.5;
  return 1;
}

export function coverageScore(r: RestorationInput): number {
  const c = r.coverage;
  if (!c) return 0;
  if (r.isAnterior) return { none: 1, crown: 0.7, onlay: 0.5, postCoreCrown: 0.4 }[c];
  return { crown: 1, onlay: 1, postCoreCrown: 0.6, none: 0.1 }[c];
}

export function gradeRestoration(r: RestorationInput): StepResult {
  const f: Feedback[] = [];
  if (!r.obturated) f.push(fb('warn', 'No root filling was recorded in step 09; the coronal seal is graded on its own.'));

  // gutta-percha level
  const [glo, ghi] = O.gpCutBelowOrificeMm.v;
  if (r.gpCutMm === undefined) f.push(fb('error', 'Gutta-percha and sealer left in the pulp chamber. Remove them to the orifices and clean the chamber before sealing.', O.cleanChamber.src, O.cleanChamber.loc));
  else if (r.gpCutMm <= ghi + 0.01) f.push(fb('good', r.gpCutMm < glo - 0.01 ? 'Gutta-percha removed to the orifice level and condensed.' : `Gutta-percha removed ${r.gpCutMm} mm below the orifices and condensed, leaving room for a barrier.`, O.gpCutBelowOrificeMm.src, O.gpCutBelowOrificeMm.loc));
  else f.push(fb('warn', `Gutta-percha removed ${r.gpCutMm} mm below the orifices: deeper than needed (${glo}-${ghi} mm) when no post is planned.`, O.gpCutTooDeepMm.src, O.gpCutTooDeepMm.loc));
  if (r.isAnterior && r.gpCutMm !== undefined && r.orificeZ.length && gpTopZ(r.orificeZ, r.gpCutMm) > 0) f.push(fb('warn', 'Anterior tooth: the gutta-percha still reaches above the CEJ and will grey the crown. Remove it to below the CEJ.', O.cleanChamber.src, O.cleanChamber.loc));

  // chamber
  if (r.chamberCleaned) f.push(fb('good', 'Chamber cleaned of sealer and gutta-percha with alcohol.', O.cleanChamber.src, O.cleanChamber.loc));
  else f.push(fb('warn', 'Chamber not cleaned: sealer left on the walls discolours the crown and weakens bonding.', O.cleanChamber.src, O.cleanChamber.loc));
  if (r.sealer === 'zoe' && !r.chamberCleaned && (r.core === 'composite' || r.barrier === 'flowable')) f.push(fb('error', 'ZOE sealer left in the chamber under a bonded material: eugenol inhibits resin polymerisation.', O.eugenolInhibitsResin.src, O.eugenolInhibitsResin.loc));

  // barrier
  const [blo, bhi] = CLINICAL.orificeBarrierMm.v;
  if (!r.barrier || r.barrier === 'none') f.push(fb('warn', `No orifice barrier. A ${blo}-${bhi} mm barrier over the orifices protects the root filling if the coronal restoration leaks.`, CLINICAL.orificeBarrierMm.src));
  else {
    const t = barrierThickness(r.gpCutMm ?? 0);
    if (t >= blo - 0.01 && t <= bhi + 0.01) f.push(fb('good', `Orifice barrier about ${t} mm thick.`, CLINICAL.orificeBarrierMm.src));
    else f.push(fb('warn', `Orifice barrier about ${t} mm thick; aim for ${blo}-${bhi} mm${t < blo ? ' (remove a little more gutta-percha first)' : ''}.`, CLINICAL.orificeBarrierMm.src));
  }

  // seal / core
  if (!r.core) f.push(fb('error', 'Access left unsealed.', O.coronalLeakage.src, O.coronalLeakage.loc));
  else if (r.core === 'temporaryOnly') {
    const mm = r.temporaryMm ?? 0;
    if (mm < CLINICAL.tempSealMinMm.v) f.push(fb('error', `Temporary only ${mm} mm thick: at least ${CLINICAL.tempSealMinMm.v} mm is needed for a seal.`, CLINICAL.tempSealMinMm.src, CLINICAL.tempSealMinMm.loc));
    f.push(fb('warn', 'Temporary seal only: root fillings exposed to saliva are recontaminated within weeks. Place the definitive restoration as soon as possible.', O.coronalLeakage.src, O.coronalLeakage.loc));
  } else if (r.core === 'amalgamCore' && r.isAnterior) f.push(fb('error', 'Amalgam in an anterior access: use bonded composite.', O.amalgamNotAnterior.src, O.amalgamNotAnterior.loc));
  else f.push(fb('good', `Definitive ${r.core === 'composite' ? 'bonded composite' : 'amalgam'} core placed at the same visit.`, O.coronalLeakage.src, O.coronalLeakage.loc));

  // coverage
  const cov = r.coverage;
  if (!cov) f.push(fb('error', 'No final restoration planned.', CLINICAL.posteriorCuspalCoverage.src, CLINICAL.posteriorCuspalCoverage.loc));
  else if (!r.isAnterior) {
    if (cov === 'crown' || cov === 'onlay') f.push(fb('good', `${cov === 'crown' ? 'Full crown' : 'Onlay'} planned: cuspal coverage for a posterior root-filled tooth.`, O.crownSurvival.src, O.crownSurvival.loc));
    else if (cov === 'none') f.push(fb('error', 'Posterior root-filled tooth with no cuspal coverage: these fracture far more often. Plan a crown or onlay.', O.crownSurvival.src, O.crownSurvival.loc));
    else f.push(fb('warn', 'A post was planned, but enough coronal structure remains to retain a core. A post does not strengthen the tooth; crown over a core.', CLINICAL.postOnlyIfNeeded.src));
  } else {
    if (cov === 'none') f.push(fb('good', 'Conservative anterior access restored with bonded composite; a crown is not needed routinely.', O.cuspalCoverageAnteriorNotRoutine.src, O.cuspalCoverageAnteriorNotRoutine.loc));
    else if (cov === 'postCoreCrown') f.push(fb('warn', 'A post is not needed in an anterior tooth with intact marginal ridges and a conservative access.', CLINICAL.postOnlyIfNeeded.src));
    else f.push(fb('warn', `${cov === 'crown' ? 'A crown' : 'An onlay'} is not routine for an anterior tooth with only a conservative access.`, O.cuspalCoverageAnteriorNotRoutine.src, O.cuspalCoverageAnteriorNotRoutine.loc));
  }

  if (r.xrayTaken) f.push(fb('good', 'Final post-operative IOPA taken for the record and for comparison at recall.', O.denseFillNoVoids.src));
  else f.push(fb('error', 'No final post-operative radiograph.', O.denseFillNoVoids.src));

  const score = weighted([
    { w: 20, v: gpScore(r) },
    { w: 10, v: r.chamberCleaned ? 1 : 0 },
    { w: 20, v: barrierScore(r) },
    { w: 20, v: sealScore(r) },
    { w: 20, v: coverageScore(r) },
    { w: 10, v: r.xrayTaken ? 1 : 0 },
  ]);
  return {
    score: Math.round(clamp01(score / 100) * 100),
    feedback: f,
    metrics: { gpCutMm: r.gpCutMm ?? 'none', barrier: r.barrier ?? 'none', core: r.core ?? 'none', coverage: r.coverage ?? 'none', xray: r.xrayTaken },
  };
}
