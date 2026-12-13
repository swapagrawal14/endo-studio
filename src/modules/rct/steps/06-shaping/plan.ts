/**
 * Builds grading inputs from the procedure state and the textbook ("show me") file sequences.
 * Pure apart from reading the tooth model passed in.
 */
import type { CanalProgress, ProcedureState, ShapingFileUse } from '../../../../core/types';
import type { CanalModel } from '../../../../anatomy/toothModel';
import { CLINICAL } from '../../../../data/clinical';
import { ROTARY_SET, SHAPING, expectedFirstBinding, isoStep } from '../../../../data/shaping';
import type { CanalInput, Technique } from './grade';

const half = (x: number) => Math.round(x * 2) / 2;

/** WL from the working-length step, or an estimate (mid of the textbook band short of the apex) when it was skipped */
export function wlFor(c: CanalModel, p?: CanalProgress): { wl: number; estimated: boolean } {
  if (p?.wl !== undefined) return { wl: p.wl, estimated: false };
  const [a, b] = CLINICAL.wlShortOfRadiographicApex.v;
  return { wl: half(Math.min(c.canalLen, c.apexLen - (a + b) / 2)), estimated: true };
}

export function canalInputs(models: CanalModel[], proc: ProcedureState): CanalInput[] {
  return models.map((c) => {
    const { wl } = wlFor(c, proc.canals.canals[c.spec.id]);
    return {
      id: c.spec.id,
      label: c.spec.id,
      wl,
      foramenLen: c.canalLen,
      curvatureDeg: c.spec.curvatureDeg,
      mafRange: c.spec.mafRange,
      iafTrue: expectedFirstBinding(c.spec.mafRange),
      iafChosen: proc.shaping.iaf?.[c.spec.id],
      files: proc.shaping.sequence.filter((f) => f.canalId === c.spec.id),
    };
  });
}

function use(c: CanalInput, size: number, toLength: number, extra: Partial<ShapingFileUse> = {}): ShapingFileUse {
  const curved = c.curvatureDeg >= SHAPING.moderateCurveDeg.v;
  return {
    fileId: `K${size}`, size, taper: 0.02, toLength, recap: true, irrigated: true, canalId: c.id, kind: 'K',
    motion: curved ? 'balancedForce' : 'watchWinding', force: false, precurved: curved && size >= 15, ...extra,
  };
}

/** the textbook sequence for one canal */
export function idealSequence(c: CanalInput, technique: Technique): ShapingFileUse[] {
  const iaf = c.iafTrue;
  const maf = isoStep(iaf, SHAPING.mafAboveFirstBinding.v);
  const seq: ShapingFileUse[] = [];
  if (technique === 'stepBack') {
    for (let s = iaf; s <= maf; s = isoStep(s, 1)) { seq.push(use(c, s, c.wl)); if (s === maf) break; }
    const curved = c.curvatureDeg >= SHAPING.moderateCurveDeg.v;
    const inc = curved ? SHAPING.stepBackIncrementCurvedMm.v : SHAPING.stepBackIncrementMm.v;
    for (let k = 1; k <= SHAPING.stepBackFiles.v; k++) seq.push(use(c, isoStep(maf, k), c.wl - k * inc));
  } else if (technique === 'crownDown') {
    const start = Math.max(SHAPING.crownDownStartSize.v, isoStep(iaf, 2));
    const sizes: number[] = [];
    for (let s = start; s >= iaf; s = isoStep(s, -1)) { sizes.push(s); if (s === iaf) break; }
    const d0 = half(c.wl * 0.5);
    sizes.forEach((s, i) => {
      const len = i === sizes.length - 1 ? c.wl : half(d0 + ((c.wl - 1 - d0) * i) / Math.max(1, sizes.length - 2));
      seq.push(use(c, s, Math.min(len, c.wl)));
    });
    for (let s = isoStep(iaf, 1); ; s = isoStep(s, 1)) { seq.push(use(c, s, c.wl)); if (s >= maf) break; }
  } else {
    for (const s of [10, 15]) seq.push(use(c, s, c.wl, { precurved: c.curvatureDeg >= SHAPING.moderateCurveDeg.v }));
    const set = ROTARY_SET.v;
    const want = Math.min(30, Math.max(20, c.mafRange[0]));
    const finishId = set.filter((f) => f.role === 'finishing' && f.tip <= want).pop()?.id ?? 'F1';
    const rot = (id: string, toLength: number): ShapingFileUse => {
      const f = set.find((x) => x.id === id)!;
      return { fileId: id, size: f.tip, taper: f.taper, toLength, recap: true, irrigated: true, canalId: c.id, kind: 'rotary', motion: 'rotary', force: false };
    };
    seq.push(rot('SX', half(Math.min(c.wl * 0.4, c.wl - SHAPING.taperSampleShortMm.v - 1))));
    for (const id of ['S1', 'S2', 'F1', 'F2', 'F3']) { seq.push(rot(id, c.wl)); if (id === finishId) break; }
    // wide canals: carry the apical preparation on with hand files after F3
    const exp = Math.max(c.mafRange[0], 30);
    if (finishId === 'F3' && exp > 30) for (let s = 35; s <= exp; s = isoStep(s, 1)) { seq.push(use(c, s, c.wl)); if (s === exp) break; }
  }
  seq[0] = { ...seq[0], recap: false };
  return seq;
}
