/**
 * Pure model of obturation: lateral condensation and warm vertical compaction.
 * Turns what the learner did in a canal into the radiographic result (end of fill, voids, density,
 * sealer puff). Lengths are from the canal's reference point, like working length.
 */
import { CLINICAL } from '../../../../data/clinical';
import { OBTURATION as O } from '../../../../data/obturation';
import type { CanalGeom, Prep } from '../08-cone-fit/fit';

export type Sealer = 'zoe' | 'epoxy' | 'bioceramic' | 'calciumHydroxide';
export type Application = 'cone' | 'lentulo' | 'file';
export type Amount = 'thin' | 'moderate' | 'excess';
export type Technique = 'lateral' | 'warmVertical';

export interface LateralRun {
  /** first spreader insertion, mm short of WL */
  firstSpreaderShort?: number;
  accessory: number;
  seared: boolean;
  vertical: boolean;
}
export interface WarmRun {
  downpackShort?: number;
  hold: boolean;
  increments: { mm: number; compacted: boolean }[];
}

export interface MasterCone { size: number; taper: number; length: number; tugBack: boolean; buckled?: boolean }

export interface ObtCanal {
  id: string;
  label: string;
  geom: CanalGeom;
  prep: Prep;
  dry: boolean;
  cone?: MasterCone;
  lateral?: LateralRun;
  warm?: WarmRun;
}

export interface ObtGlobal {
  sealer?: Sealer;
  application?: Application;
  amount?: Amount;
  technique?: Technique;
}

export interface Fill {
  lengthMm: number;
  shortOfApex: number;
  overfillMm: number;
  underfillMm: number;
  voids: number;
  density: number;
  sealerPuff: boolean;
  coronalComplete: boolean;
  /** why voids appeared, for feedback */
  voidReasons: string[];
  coneAssumed: boolean;
  /** warm vertical: the depth the plugger actually reached (mm short of WL) */
  downpackReached?: number;
}

/** canal length from orifice to WL */
export const canalLenFromOrifice = (c: { geom: CanalGeom; prep: Prep }) => Math.max(4, c.prep.wl - c.geom.orificeLen);

/** lateral: where the coronal third starts, in mm short of WL */
export const coronalThirdShort = (c: { geom: CanalGeom; prep: Prep }) => (canalLenFromOrifice(c) * 2) / 3;

/** lateral: how far short of WL the spreader now stops, after n accessory cones */
export function spreaderReach(first: number, n: number): number {
  return first + n * O.accessoryAdvanceMm.v;
}

/** lateral: accessory cones needed until the spreader no longer passes the coronal third */
export function accessoryNeeded(c: { geom: CanalGeom; prep: Prep }, first: number): number {
  return Math.max(1, Math.ceil((coronalThirdShort(c) - first) / O.accessoryAdvanceMm.v));
}

/** warm: the shallowest depth (mm short of WL) the heat plugger can reach in this preparation */
export function pluggerLimitShort(p: Prep): number {
  const d = O.pluggerTipMm.v - p.size / 100;
  if (d <= 0) return 0;
  return p.taper > 0 ? d / p.taper : Infinity;
}

/** warm: length of canal the backfill has to fill (from the down-pack level to the orifice) */
export function backfillNeeded(c: { geom: CanalGeom; prep: Prep }, downpackShort: number): number {
  return Math.max(0, canalLenFromOrifice(c) - downpackShort);
}

export type ExtensionClass = 'over' | 'flush' | 'ideal' | 'slightlyShort' | 'under';
export const EXTENSION_LABEL: Record<ExtensionClass, string> = {
  over: 'Past the apex',
  flush: 'Flush (0-0.5 mm)',
  ideal: '0.5-1 mm short',
  slightlyShort: '1-2 mm short',
  under: 'Over 2 mm short',
};

export function extensionClass(shortOfApex: number): ExtensionClass {
  const [a, b] = O.fillIdealShortOfApexMm.v;
  const [, acc] = CLINICAL.acceptableObturationShortMm.v;
  if (shortOfApex < -0.05) return 'over';
  if (shortOfApex < a - 0.05) return 'flush';
  if (shortOfApex <= b + 0.05) return 'ideal';
  if (shortOfApex <= acc + 0.05) return 'slightlyShort';
  return 'under';
}

export function extensionScore(shortOfApex: number): number {
  switch (extensionClass(shortOfApex)) {
    case 'ideal': return 1;
    case 'flush': return 0.9;
    case 'slightlyShort': return 0.75;
    case 'under': return Math.max(0, 0.5 - (shortOfApex - 2) * 0.25);
    case 'over': return shortOfApex > -1 ? 0.3 : 0;
  }
}

export function computeFill(c: ObtCanal, g: ObtGlobal): Fill {
  const reasons: string[] = [];
  const coneAssumed = !c.cone;
  const cone: MasterCone = c.cone ?? { size: c.prep.size, taper: 0.02, length: c.prep.wl, tugBack: true };
  let tip = cone.length;
  let voids = 0;
  let density = 1;
  let coronalComplete = false;
  let downpackReached: number | undefined;
  if (cone.buckled) { voids++; reasons.push('the buckled master cone left an apical gap'); }
  if (!c.dry && g.sealer !== 'bioceramic') { voids++; reasons.push('sealer did not wet the moist canal walls'); }
  if (g.amount === 'excess') { density -= 0.1; reasons.push('excess sealer instead of a gutta-percha core'); }
  const tech = g.technique ?? 'lateral';
  if (tech === 'lateral') {
    const r = c.lateral ?? { accessory: 0, seared: false, vertical: false };
    const first = r.firstSpreaderShort ?? Infinity;
    if (Number.isFinite(first)) {
      const need = accessoryNeeded(c, first);
      if (r.accessory < need) {
        const v = Math.ceil((need - r.accessory) / 2);
        voids += v;
        density -= 0.08 * (need - r.accessory);
        reasons.push(`stopped ${need - r.accessory} accessory cone${need - r.accessory > 1 ? 's' : ''} early`);
      }
      if (first > CLINICAL.spreaderShortOfWL.v[1] + 0.01) { voids++; reasons.push('the first spreader stayed too far from WL, so the apical third was not condensed'); }
      if (first < 0.5) tip += 0.5; // spreader wedged at WL drives the master cone apically
    } else {
      voids += 2; density -= 0.3; reasons.push('single cone with no condensation');
    }
    if (!r.vertical) { voids++; reasons.push('no vertical condensation at the orifice'); }
    coronalComplete = r.seared && r.vertical;
  } else {
    const r = c.warm ?? { hold: false, increments: [] };
    const chosen = r.downpackShort ?? Infinity;
    if (Number.isFinite(chosen)) {
      const reached = Math.max(chosen, pluggerLimitShort(c.prep));
      downpackReached = reached;
      if (reached < O.downpackTooDeepMm.v) tip += (O.downpackTooDeepMm.v - reached) * 0.4;
      if (reached > O.downpackTooShallowMm.v) { voids++; density -= 0.1; reasons.push('the down-pack stopped too far from WL to adapt the apical gutta-percha'); }
      if (!r.hold) { voids++; reasons.push('no apical pressure held while the gutta-percha cooled (shrinkage gap)'); }
      const need = backfillNeeded(c, Number.isFinite(reached) ? reached : chosen);
      const filled = r.increments.reduce((s, i) => s + i.mm, 0);
      const long = r.increments.filter((i) => i.mm > O.backfillIncrementMm.v[1]).length;
      const loose = r.increments.filter((i) => !i.compacted).length;
      if (long) { voids += long; reasons.push(`${long} backfill increment${long > 1 ? 's' : ''} longer than ${O.backfillIncrementMm.v[1]} mm`); }
      if (loose) { voids += loose; reasons.push(`${loose} backfill increment${loose > 1 ? 's' : ''} not compacted`); }
      if (filled < need - 0.25) { voids++; density -= 0.1; reasons.push('backfill stopped short of the orifice'); }
      coronalComplete = filled >= need - 0.25;
    } else {
      voids += 2; density -= 0.3; reasons.push('no down-pack');
    }
  }
  const sealerPuff = g.amount === 'excess'
    || (tech === 'warmVertical' && g.amount === 'moderate' && (downpackReached ?? 9) < CLINICAL.downpackShortOfWL.v[0])
    || tip > c.geom.canalLen + 0.05;
  const shortOfApex = c.geom.apexLen - tip;
  return {
    lengthMm: Math.round(tip * 100) / 100,
    shortOfApex: Math.round(shortOfApex * 100) / 100,
    overfillMm: Math.max(0, Math.round(-shortOfApex * 100) / 100),
    underfillMm: Math.max(0, Math.round((shortOfApex - CLINICAL.acceptableObturationShortMm.v[1]) * 100) / 100),
    voids,
    density: Math.max(0.35, Math.min(1, density - 0.08 * voids)),
    sealerPuff,
    coronalComplete,
    voidReasons: reasons,
    coneAssumed,
    downpackReached,
  };
}
