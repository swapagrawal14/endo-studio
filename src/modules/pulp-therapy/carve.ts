/** Cuts the voxel tooth to show what the prep step did (visual only; grading uses the answers). */
import type { V3 } from '../../core/types';
import { carveStrokes, resetCarve, type Session } from '../../anatomy/session';
import type { ProcKind } from '../../data/pulpCases';
import { idealAccessStrokes } from '../rct/steps/03-access/metrics';
import type { PrepAnswers } from './state';

export function carvePrep(s: Session, proc: ProcKind, a: PrepAnswers) {
  resetCarve(s);
  const m = s.model, spec = m.spec, ch = spec.chamber.v, L = spec.crown.v.length;
  const strokes: { a: V3; b: V3; r: number; opts?: { noCutBelowZ?: number } }[] = [];
  const disc = (cx: number, cy: number, rad: number, bottom: number) => {
    for (let x = -rad; x <= rad; x += 0.45) for (let y = -rad; y <= rad; y += 0.45) {
      if (x * x + y * y > rad * rad) continue;
      strokes.push({ a: [cx + x, cy + y, L + 1.5], b: [cx + x, cy + y, bottom + 0.5], r: 0.5, opts: { noCutBelowZ: bottom } });
    }
  };
  const orificeZ = m.canals.length ? m.canals[0].spec.orifice[2] : ch.floorZ;
  if (spec.isAnterior) {
    // crown fracture across the incisal third, then the pulp removed below the exposure
    for (let x = -4; x <= 4; x += 0.5) strokes.push({ a: [x, -4, L + 1], b: [x, 4, L * 0.72], r: 0.9 });
    if (proc === 'pulpotomyCvek') strokes.push({ a: [0, 0, ch.roofZ + 1], b: [0, 0, ch.roofZ - a.depthMm], r: 0.9 });
    if (proc === 'pulpotomyFull' || proc === 'apexification') strokes.push({ a: [0, 0, L], b: [0, 0, 0], r: 1.2 });
  } else if (proc === 'ipc' || proc === 'dpc') {
    disc(ch.halfMD * 0.4, 0, Math.min(2.4, ch.halfMD), ch.roofZ + (proc === 'ipc' ? 0.7 : 0.15));
  } else {
    strokes.push(...idealAccessStrokes(s.grid, m).filter((st) => (proc !== 'pulpotomyPrimary' && proc !== 'pulpotomyFull') || st.a[2] > orificeZ + 2));
    if (proc === 'pulpotomyPrimary' || proc === 'pulpotomyFull') {
      const bottom = orificeZ + Math.max(-1, a.levelMm);
      if (a.roofRemoved) disc(0, 0, Math.max(ch.halfMD, ch.halfBL) * 0.9, bottom);
      else disc(0, 0, Math.min(ch.halfMD, ch.halfBL) * 0.5, bottom);
    }
  }
  carveStrokes(s, strokes);
}
