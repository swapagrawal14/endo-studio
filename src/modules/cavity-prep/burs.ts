/**
 * Burs for cavity preparation and how each one cuts the voxel tooth.
 * Head sizes come from data/cavityPrep.ts (Sturdevant); the cutting model is ours.
 */
import type { V3 } from '../../core/types';
import type { SourceId } from '../../data/citations';
import { CAVITY } from '../../data/cavityPrep';

export type BurId = 'b330' | 'b245' | 'round' | 'round4' | 'flame';

export interface Bur {
  id: BurId;
  label: string;
  note: string;
  /** radius at the tip end of the head, mm */
  r: number;
  /** head length, mm */
  head: number;
  /** side angle of the head in degrees: + narrows toward the shank (pear), 0 for a sphere */
  taperDeg: number;
  shape: 'pear' | 'sphere' | 'flame';
  speed: 'high' | 'low';
  /** what the bur is allowed to cut */
  cuts: 'all' | 'caries' | 'enamel';
  src: SourceId;
}

export const BURS: Bur[] = [
  {
    id: 'b330', label: 'No. 330 carbide (pear)', shape: 'pear', speed: 'high', cuts: 'all',
    r: CAVITY.bur330.v.diameter / 2, head: CAVITY.bur330.v.length, taperDeg: CAVITY.pearBurTaperDeg.v,
    note: 'Small pear, 0.8 × 1.5 mm. Conservative amalgam and composite outlines; walls converge occlusally.', src: 'STURDEVANT',
  },
  {
    id: 'b245', label: 'No. 245 carbide (pear)', shape: 'pear', speed: 'high', cuts: 'all',
    r: CAVITY.bur245.v.diameter / 2, head: CAVITY.bur245.v.length, taperDeg: CAVITY.pearBurTaperDeg.v,
    note: 'Classic amalgam bur, 0.8 × 3 mm. Half to two-thirds of the head sets the initial 1.5-2 mm depth.', src: 'STURDEVANT',
  },
  {
    id: 'round', label: 'Round diamond (1 mm)', shape: 'sphere', speed: 'high', cuts: 'all',
    r: CAVITY.burRound2.v / 2, head: CAVITY.burRound2.v, taperDeg: 0,
    note: 'Caries-driven openings for composite: Class III, V and small pits.', src: 'STURDEVANT',
  },
  {
    id: 'round4', label: 'No. 4 round, low speed', shape: 'sphere', speed: 'low', cuts: 'caries',
    r: CAVITY.burRound4.v / 2, head: CAVITY.burRound4.v, taperDeg: 0,
    note: 'Excavates soft carious dentin only; it skids on sound dentin, so it cannot over-cut.', src: 'STURDEVANT',
  },
  {
    id: 'flame', label: 'Flame diamond (bevel)', shape: 'flame', speed: 'high', cuts: 'enamel',
    r: 0.35, head: 3, taperDeg: -6,
    note: 'Bevels the enamel margin of anterior composites and Class V. Never on amalgam margins.', src: 'STURDEVANT',
  },
];

export const getBur = (id: string): Bur => BURS.find((b) => b.id === id) ?? BURS[0];

/**
 * The head as a stack of capsules from the tip up the shank, for a bur whose tip is at `tip`
 * and which points along `d` (unit, into the tooth). Pear heads narrow toward the shank, so walls
 * cut with the side of the head converge toward the surface.
 */
export function burCapsules(b: Bur, tip: V3, d: V3, from?: V3): { a: V3; b: V3; r: number }[] {
  const at = (s: number): V3 => [tip[0] - d[0] * s, tip[1] - d[1] * s, tip[2] - d[2] * s];
  if (b.shape === 'sphere') {
    const c = at(b.r);
    const c0: V3 = from ? [from[0] - d[0] * b.r, from[1] - d[1] * b.r, from[2] - d[2] * b.r] : c;
    return [{ a: c0, b: c, r: b.r }];
  }
  const N = 6;
  const out: { a: V3; b: V3; r: number }[] = [];
  const tan = Math.tan((b.taperDeg * Math.PI) / 180);
  for (let i = 0; i < N; i++) {
    const s0 = (b.head * i) / N, s1 = (b.head * (i + 1)) / N;
    // radius at the middle of this slice; the capsule end caps overlap the next slice
    const r = Math.max(0.12, b.r - ((s0 + s1) / 2) * tan);
    out.push({ a: at(Math.max(s0, r)), b: at(Math.max(s1, r)), r });
  }
  return out;
}
