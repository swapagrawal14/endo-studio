/**
 * Irrigation: solutions, needles, activation and safety numbers for the irrigation step.
 * Every value carries its source; teaching simplifications are flagged in REVIEW.md.
 */
import type { Cited } from '../core/types';
import { CLINICAL } from './clinical';

export type IrrigantId = 'naocl' | 'edta' | 'saline' | 'chx';
export type NeedleId = 'sideVented30' | 'openEnded27';
export type ActivationId = 'none' | 'manualDynamic' | 'sonic' | 'ultrasonic';

export const IRRIGANTS: Record<IrrigantId, { label: string; short: string; concs: number[]; defaultConc: number; colour: string; role: Cited<string> }> = {
  naocl: {
    label: 'Sodium hypochlorite', short: 'NaOCl', concs: [0.5, 1, 2.5, 3, 5.25], defaultConc: 3, colour: '#e9f59a',
    role: { v: 'Main irrigant: dissolves organic tissue and kills bacteria. Used throughout shaping.', src: 'GROSSMAN', loc: 'Irrigants: sodium hypochlorite' },
  },
  edta: {
    label: 'EDTA', short: 'EDTA', concs: [17], defaultConc: 17, colour: '#cfeaff',
    role: { v: 'Chelator: removes the inorganic smear layer after shaping. 17% for about 1 minute.', src: 'COHEN', loc: 'Irrigation: chelators' },
  },
  saline: {
    label: 'Normal saline', short: 'Saline', concs: [0.9], defaultConc: 0.9, colour: '#eef6ff',
    role: { v: 'Inert rinse: flushes debris and clears NaOCl before chlorhexidine.', src: 'GROSSMAN', loc: 'Irrigants' },
  },
  chx: {
    label: 'Chlorhexidine', short: 'CHX', concs: [2], defaultConc: 2, colour: '#f6e3ff',
    role: { v: 'Optional final rinse: substantive antibacterial action. Does not dissolve tissue.', src: 'COHEN', loc: 'Irrigation: chlorhexidine' },
  },
};

export const NEEDLES: Record<NeedleId, { label: string; outerMm: Cited<number>; closedTip: boolean }> = {
  sideVented30: { label: '30G side-vented', outerMm: CLINICAL.needle30GOuterMm, closedTip: true },
  openEnded27: {
    label: '27G open-ended', closedTip: false,
    outerMm: { v: 0.41, src: 'COHEN', loc: 'Irrigation delivery', note: '27-gauge outer diameter ~0.41 mm (ISO 9626 needle tubing, regular wall).' },
  },
};

export const ACTIVATION_LABEL: Record<ActivationId, string> = {
  none: 'No activation',
  manualDynamic: 'Manual dynamic (GP cone pumping)',
  sonic: 'Sonic',
  ultrasonic: 'Passive ultrasonic',
};

export const IRRIGATION = {
  naoclConc: CLINICAL.naoclConc,
  naoclCommonConc: { v: [2.5, 5.25] as [number, number], src: 'GROSSMAN', loc: 'Irrigants: sodium hypochlorite', note: '2.5-5.25% common in practice (lower concentrations need more volume and time).' } as Cited<[number, number]>,
  edtaConc: CLINICAL.edtaConc,
  edtaMinutes: { v: [1, 3] as [number, number], src: 'COHEN', loc: 'Irrigation: chelators', note: 'About 1 minute removes the smear layer; we accept 1-3 min. Longer exposure (around 10 min) erodes peritubular and intertubular dentin.' } as Cited<[number, number]>,
  chxConc: CLINICAL.chxConc,
  needleShortOfWL: CLINICAL.needleShortOfWL,
  /** NaOCl volume per canal through the whole procedure (final irrigation step) */
  naoclMinMlPerCanal: { v: 5, src: 'COHEN', note: 'Our threshold: at least 5 ml NaOCl per canal in the irrigation step (copious irrigation; see clinical.ts minNaoclMlPerCanal).' } as Cited<number>,
  edtaMlPerCanal: { v: [1, 5] as [number, number], src: 'COHEN', note: 'Our grading band for 17% EDTA volume per canal: 1-5 ml.' } as Cited<[number, number]>,
  /** the needle must be loose: clearance needed between needle and canal wall */
  needleClearanceMm: { v: 0.02, src: 'COHEN', loc: 'Irrigation safety', note: 'Our model: the needle binds when the prepared canal diameter at its tip is less than needle OD + 0.02 mm.' } as Cited<number>,
  precipitate: {
    v: 'NaOCl and chlorhexidine form an orange-brown precipitate (reported as para-chloroaniline) that stains dentin and blocks tubules. Rinse with saline or distilled water between them.',
    src: 'COHEN', loc: 'Irrigation: interactions between irrigants',
  } as Cited<string>,
  edtaChx: {
    v: 'EDTA followed directly by chlorhexidine forms a white precipitate. Rinse with saline between them.',
    src: 'COHEN', loc: 'Irrigation: interactions between irrigants',
    note: 'Please confirm this is taught in your department; it is graded as a warning, not an error.',
  } as Cited<string>,
  accidentSigns: {
    v: 'Hypochlorite accident: sudden severe pain, rapid swelling, ecchymosis and bleeding from the canal.',
    src: 'GROSSMAN', loc: 'Procedural accidents: hypochlorite extrusion',
  } as Cited<string>,
  accidentManagement: {
    v: 'Stop, reassure, irrigate the canal gently with saline, cold compresses first and warm compresses later, analgesics; antibiotics and antihistamines or steroids as indicated; refer if the airway is at risk.',
    src: 'GROSSMAN', loc: 'Procedural accidents: hypochlorite extrusion',
  } as Cited<string>,
  edtaErosionMinutes: { v: 10, src: 'COHEN', loc: 'Irrigation: chelators', note: 'Around 10 min of 17% EDTA causes marked dentin erosion; graded as an error from here (our threshold).' } as Cited<number>,
  /** side-vented needles: the irrigant is exchanged only about 1 mm beyond the needle tip */
  exchangeBeyondTipMm: { v: 1, src: 'COHEN', loc: 'Irrigation: delivery and fluid dynamics', note: 'Irrigant replacement reaches roughly 1 mm beyond the tip of a side-vented needle (Boutsioukis et al., cited in Cohen). Used to draw how far the fresh irrigant reaches and to explain why the needle goes 1-2 mm short of WL.' } as Cited<number>,
  /** grading band: how far past the ideal depth the needle can sit before the apical third is missed */
  needleDepthSoftMm: { v: 2, src: 'COHEN', note: 'Our grading model: depth score falls linearly to zero 2 mm shallower than the ideal position.' } as Cited<number>,
  /**
   * Hypochlorite-accident risk per delivery (our teaching model, not a textbook figure): the parts add
   * up and an accident happens at 1.0. Binding and forceful pressure together, or forcing at or past WL,
   * extrude NaOCl into the periapex.
   */
  accidentRisk: {
    v: { bound: 0.6, forceful: 0.4, atOrBeyondWL: 0.5, withinOneMm: 0.3, openEndedNearWL: 0.2 },
    src: 'GROSSMAN', loc: 'Procedural accidents: hypochlorite extrusion',
    note: 'Causes named in the texts: needle wedged in the canal, excessive pressure, needle at or beyond the apex, open-ended needle, wide or open apex. The weights are our model.',
  } as Cited<{ bound: number; forceful: number; atOrBeyondWL: number; withinOneMm: number; openEndedNearWL: number }>,
  /** a NaOCl accident caps the irrigation score */
  accidentScoreCap: { v: 40, src: 'GROSSMAN', note: 'Our grading choice: a hypochlorite accident caps the step at 40.' } as Cited<number>,
  /** default preparation assumed when shaping did not record one (same rule as the cone-fit step) */
  assumedPrepTaper: { v: 0.04, src: 'COHEN', note: 'When step 06 did not record a shape, the apical size is the smallest of the canal\'s mafRange and the taper .04 (flagged as assumed).' } as Cited<number>,
  activationBenefit: {
    v: 'Activating the final irrigant (sonic, passive ultrasonic or manual dynamic) improves cleaning of the apical third and canal irregularities.',
    src: 'COHEN', loc: 'Irrigation: activation',
  } as Cited<string>,
} as const;
