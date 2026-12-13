/**
 * How each pulp-therapy procedure is graded: which steps apply, what each material, agent and
 * restoration is worth for it, and the bands. Clinical facts live in data/pulpTherapy.ts (cited);
 * the scores in these tables are our grading choices and are listed in REVIEW.md "To verify".
 */
import type { ProcKind } from '../../data/pulpCases';
import { PT, type MaterialId } from '../../data/pulpTherapy';
import type { SourceId } from '../../data/citations';
import type { HemoAgent, Instrument, Irrigant, RestorationId } from './state';

export type ProcFamily = 'ipc' | 'wound' | 'canal';

export function family(p: ProcKind): ProcFamily {
  if (p === 'ipc') return 'ipc';
  if (p === 'pulpectomyPrimary' || p === 'apexification') return 'canal';
  return 'wound';
}

/** Procedures done on primary teeth (AAPD primary-tooth rules apply). */
export const isPrimaryProc = (p: ProcKind) => p === 'pulpotomyPrimary' || p === 'pulpectomyPrimary';

/** Minutes of pellet pressure after which uncontrolled bleeding means the remaining pulp is inflamed. */
export function hemostasisLimit(p: ProcKind): { min: number; src: SourceId } {
  return isPrimaryProc(p)
    ? { min: PT.hemostasisMaxMinPrimary.v, src: PT.hemostasisMaxMinPrimary.src }
    : { min: PT.hemostasisMaxMinPermanent.v, src: PT.hemostasisMaxMinPermanent.src };
}

export const AGENT_LABELS: Record<HemoAgent, string> = {
  naoclPellet: 'Sodium hypochlorite pellet, light pressure',
  chxPellet: 'Chlorhexidine pellet, light pressure',
  salinePellet: 'Moist sterile cotton pellet (saline / water)',
  ferricSulfate: 'Ferric sulfate 15.5%, burnished',
  dryPressure: 'Dry cotton, firm pressure',
};

/** Haemostatic agent scores. Primary: AAPD / McDonald; permanent: AAPD and AAE VPT. */
export function agentScore(p: ProcKind, a: HemoAgent): number {
  if (isPrimaryProc(p)) return { naoclPellet: 1, chxPellet: 0.8, salinePellet: 1, ferricSulfate: 1, dryPressure: 0.4 }[a];
  return { naoclPellet: 1, chxPellet: 1, salinePellet: 0.9, ferricSulfate: 0.3, dryPressure: 0.4 }[a];
}

export const INSTRUMENT_LABELS: Record<Instrument, string> = {
  slowRound: 'Large sterile round bur, slow speed',
  spoon: 'Sharp spoon excavator',
  highDiamond: 'High-speed diamond with water coolant',
  highNoWater: 'High-speed bur without coolant',
};
export function instrumentScore(p: ProcKind, i: Instrument): number {
  if (i === 'highNoWater') return 0;
  if (p === 'pulpotomyPrimary') return { slowRound: 1, spoon: 1, highDiamond: 0.8, highNoWater: 0 }[i];
  // permanent teeth: high-speed diamond with copious water is least traumatic to the remaining pulp (Cvek; AAPD)
  return { slowRound: 0.7, spoon: 0.6, highDiamond: 1, highNoWater: 0 }[i];
}

export const IRRIGANT_LABELS: Record<Irrigant, string> = {
  naoclDilute: 'Sodium hypochlorite (diluted), gentle',
  chx: 'Chlorhexidine 2%',
  saline: 'Saline only',
  h2o2: 'Hydrogen peroxide',
};
export function irrigantScore(p: ProcKind, i: Irrigant): number {
  if (p === 'apexification') return { naoclDilute: 1, chx: 0.8, saline: 0.5, h2o2: 0.2 }[i];
  return { naoclDilute: 1, chx: 1, saline: 0.6, h2o2: 0.3 }[i];
}

/** Material scores by procedure (our grading of the AAPD / AAE / Cohen recommendations). */
export const MATERIAL_SCORE: Record<ProcKind, Partial<Record<MaterialId | 'none', number>>> = {
  ipc: { caoh: 1, rmgi: 1, gic: 1, mta: 1, biodentine: 1, none: 0.8, zoe: 0.6, ferricSulfate: 0, formocresol: 0, caohIodoform: 0.2, gp: 0 },
  dpc: { mta: 1, biodentine: 1, caoh: 0.7, zoe: 0.1, rmgi: 0.2, ferricSulfate: 0, formocresol: 0, caohIodoform: 0.1, gp: 0, none: 0 },
  pulpotomyPrimary: { mta: 1, biodentine: 1, ferricSulfate: 0.85, formocresol: 0.75, caoh: 0.3, zoe: 0.15, caohIodoform: 0.2, gp: 0, none: 0 },
  pulpotomyCvek: { mta: 1, biodentine: 1, caoh: 0.75, zoe: 0, ferricSulfate: 0.2, formocresol: 0, caohIodoform: 0.1, gp: 0, none: 0 },
  pulpotomyFull: { mta: 1, biodentine: 1, caoh: 0.75, zoe: 0, ferricSulfate: 0.2, formocresol: 0, caohIodoform: 0.1, gp: 0, none: 0 },
  pulpectomyPrimary: { zoe: 1, caohIodoform: 1, caoh: 0.4, mta: 0.1, biodentine: 0.1, gp: 0, ferricSulfate: 0, formocresol: 0, none: 0 },
  apexification: { mta: 1, biodentine: 0.85, caoh: 0.5, zoe: 0, gp: 0, caohIodoform: 0.2, ferricSulfate: 0, formocresol: 0, none: 0 },
  perforation: { mta: 1, biodentine: 0.9 },
  regen: { mta: 1, biodentine: 1 },
};

/** Materials offered in the material step (the same list for every case, so a wrong pick is possible). */
export const MATERIAL_CHOICES: (MaterialId | 'none')[] = ['mta', 'biodentine', 'caoh', 'zoe', 'ferricSulfate', 'formocresol', 'caohIodoform', 'rmgi', 'gp', 'none'];

export const RESTORATION_LABELS: Record<RestorationId, string> = {
  ssc: 'Stainless steel crown',
  composite: 'Bonded composite (or fragment reattachment)',
  amalgam: 'Amalgam',
  gicTemp: 'Glass ionomer / IRM only (interim)',
  postCoreCrown: 'Backfill, post-and-core, crown',
};

export function restorationScore(p: ProcKind, r: RestorationId, opts: { anterior: boolean; needsPost: boolean; primaryTooth: boolean }): number {
  if (opts.primaryTooth) return { ssc: 1, composite: 0.6, amalgam: 0.6, gicTemp: 0.2, postCoreCrown: 0 }[r];
  if (p === 'apexification') return opts.needsPost ? { postCoreCrown: 1, composite: 0.6, amalgam: 0, ssc: 0, gicTemp: 0.2 }[r] : { composite: 1, postCoreCrown: 0.4, amalgam: 0.3, ssc: 0, gicTemp: 0.2 }[r];
  if (opts.anterior) return { composite: 1, gicTemp: 0.4, postCoreCrown: 0, amalgam: 0, ssc: 0 }[r];
  // permanent posterior (IPT, DPC, complete pulpotomy); SSC is acceptable on a young permanent molar
  return { composite: 1, amalgam: 0.9, ssc: p === 'pulpotomyFull' ? 0.9 : 0.5, gicTemp: 0.4, postCoreCrown: 0 }[r];
}

/** Layer-thickness band for the chosen material and procedure, or null when thickness is not graded. */
export function layerBand(p: ProcKind, m: MaterialId | 'none'): { band: [number, number]; src: SourceId; label: string } | null {
  if (p === 'apexification' && (m === 'mta' || m === 'biodentine')) return { band: PT.mtaPlugMm.v, src: PT.mtaPlugMm.src, label: 'Apical plug thickness' };
  if (family(p) !== 'wound') return null;
  if (m === 'mta' || m === 'biodentine') return { band: PT.capLayerMm.v, src: PT.capLayerMm.src, label: 'Calcium-silicate layer' };
  if (m === 'caoh') return { band: PT.caohLayerMm.v, src: PT.caohLayerMm.src, label: 'Ca(OH)2 layer' };
  return null;
}

/** Contact-time band for the primary pulpotomy agents that are applied and removed. */
export function contactBand(m: MaterialId | 'none'): { band: [number, number]; unit: 's' | 'min'; src: SourceId } | null {
  if (m === 'ferricSulfate') return { band: [10, 20], unit: 's', src: PT.ferricSulfateSeconds.src };
  if (m === 'formocresol') return { band: [4, 6], unit: 'min', src: PT.formocresolMinutes.src };
  return null;
}

/** Whether the material needs a separate base over it, and which bases count. */
export function baseRule(p: ProcKind, m: MaterialId | 'none'): { ok: (MaterialId | 'none')[]; note: string } | null {
  if (family(p) !== 'wound') return null;
  if (m === 'ferricSulfate' || m === 'formocresol') return { ok: ['zoe'], note: 'Zinc oxide-eugenol base over the fixed or haemostased stumps.' };
  if (m === 'biodentine') return { ok: ['none', 'rmgi', 'gic', 'zoe'], note: 'Biodentine can double as the dentin substitute; a separate base is optional.' };
  if (m === 'mta' || m === 'caoh') return { ok: ['rmgi', 'gic', 'zoe'], note: 'A sealing base (glass ionomer / RMGI, or ZOE) over the capping layer.' };
  return null;
}

export const BASE_CHOICES: (MaterialId | 'none')[] = ['rmgi', 'gic', 'zoe', 'none'];
