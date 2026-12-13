/**
 * Pure model of drying and master cone fit, used by the panel, the scene and the grader.
 * Lengths are measured from the canal's reference point (cusp tip / incisal edge), in mm,
 * exactly like working length.
 */
import { OBTURATION as O } from '../../../../data/obturation';
import { CLINICAL } from '../../../../data/clinical';

export interface CanalGeom {
  /** reference point to orifice (straight) */
  orificeLen: number;
  /** reference point to the canal terminus (major foramen) */
  canalLen: number;
  /** reference point to the radiographic apex */
  apexLen: number;
}

export interface Prep {
  wl: number;
  size: number; // ISO
  taper: number; // mm/mm
  ledge?: boolean;
}

export interface ConeChoice {
  size: number;
  taper: number;
  /** mm cut off the tip */
  trimMm: number;
  /** length marked on the cone with locking pliers (the cone cannot go deeper than this) */
  markLen: number;
}

export type ConeStatus = 'ok' | 'short' | 'long' | 'buckled';

export interface ConeSeat {
  tipLen: number;
  /** deepest length the cone could reach before binding (Infinity = never binds) */
  bindLen: number;
  binding: 'apical' | 'coronal' | 'none';
  tugBack: boolean;
  buckled: boolean;
  status: ConeStatus;
  /** effective tip diameter after trimming (mm) */
  tipDia: number;
  /** tip past the radiographic apex */
  pastApex: boolean;
}

/** Default working length when step 05 has not recorded one: mid-way in the 0.5-1 mm band short of the apex. */
export function defaultWL(g: CanalGeom): number {
  const [a, b] = CLINICAL.wlShortOfRadiographicApex.v;
  return Math.round((g.apexLen - (a + b) / 2) * 2) / 2;
}

/** where the apical constriction (minor diameter) sits */
export function constrictionLen(g: CanalGeom): number {
  return g.canalLen - O.constrictionToForamenMm.v;
}

/** Diameter (mm) of the canal at length `l`, after preparation. Infinity = outside the root (no resistance). */
export function canalDiameter(l: number, g: CanalGeom, p: Prep): number {
  if (p.ledge && l > p.wl - O.ledgeBlockShortOfWLMm.v) return 0.12; // ledge: the canal is blocked for anything wider than a fine file
  if (l <= p.wl + 1e-6) return p.size / 100 + p.taper * Math.max(0, p.wl - l);
  if (l > g.canalLen + 1e-6) return Infinity;
  const pastConstriction = p.wl - constrictionLen(g);
  if (pastConstriction > O.apicalStopLostPastConstrictionMm.v) return Math.max(O.foramenDiameterMm.v, p.size / 100);
  return Math.min(p.size / 100, O.constrictionDiameterMm.v);
}

/** Does a cone with its tip at length T fit without binding? Returns the first length that binds, or null. */
function bindsAt(T: number, tipDia: number, taper: number, g: CanalGeom, p: Prep): number | null {
  const top = Math.max(g.orificeLen, T - 30);
  const n = Math.floor((T - top) / 0.05 + 1e-6);
  for (let i = 0; i <= n; i++) {
    const l = T - i * 0.05;
    const cone = tipDia + taper * (T - l);
    if (cone > canalDiameter(l, g, p) + 1e-6) return l;
  }
  return null;
}

/** Seat a cone: push it until it binds or reaches the mark. */
export function seatCone(g: CanalGeom, p: Prep, c: ConeChoice): ConeSeat {
  const tipDia = c.size / 100 + c.taper * c.trimMm;
  const start = Math.round((g.orificeLen + 0.5) * 20) / 20;
  let bindLen = Infinity;
  let bindPoint: number | null = null;
  const limit = Math.max(c.markLen, p.wl) + 6;
  for (let i = 0; start + i * 0.05 <= limit; i++) {
    const T = round2(start + i * 0.05);
    const b = bindsAt(round2(T + 0.05), tipDia, c.taper, g, p);
    if (b !== null) { bindLen = T; bindPoint = b; break; }
  }
  const tipLen = Math.min(c.markLen, bindLen);
  const reachesBind = Number.isFinite(bindLen) && c.markLen >= bindLen - 0.05;
  const binding: ConeSeat['binding'] = !reachesBind || bindPoint === null ? 'none' : bindLen + 0.05 - bindPoint <= O.apicalBindZoneMm.v ? 'apical' : 'coronal';
  const buckled = Number.isFinite(bindLen) && bindLen < p.wl - 0.05 && c.markLen - bindLen > O.bucklePushMm.v && tipDia <= O.buckleMaxConeSize.v / 100 + 1e-6;
  const tugBack = binding === 'apical';
  let status: ConeStatus = 'ok';
  if (buckled) status = 'buckled';
  else if (tipLen > p.wl + 0.05) status = 'long';
  else if (tipLen < p.wl - O.coneWithinWLMm.v - 0.01) status = 'short';
  return { tipLen: round2(tipLen), bindLen, binding, tugBack, buckled, status, tipDia, pastApex: tipLen > g.apexLen };
}

/** Moisture left in the canal after n paper points (1 = just irrigated). */
export function moistureAfter(n: number): number {
  return Math.pow(1 - O.paperPointUptake.v, n);
}

/** What the n-th paper point (1-based) looks like when withdrawn. */
export function pointReading(n: number, wl: number, g: CanalGeom): 'wet' | 'damp' | 'dry' | 'bloody' {
  const picked = moistureAfter(n - 1) * O.paperPointUptake.v;
  if (wl > g.canalLen + 0.1 && n >= 2) return 'bloody';
  if (picked <= O.dryThreshold.v) return 'dry';
  return picked <= O.dryThreshold.v * 2.5 ? 'damp' : 'wet';
}

export const round2 = (x: number) => Math.round(x * 100) / 100;
