import type { CanalsSlice, StepResult } from '../../../../core/types';
import type { CanalModel } from '../../../../anatomy/toothModel';
import { band, fb, weighted } from '../../../../core/scoring';
import { CLINICAL } from '../../../../data/clinical';

/** canals with a Schneider angle at or above this should be negotiated with a precurved file */
export const PRECURVE_DEG = 15;

/** within this distance (mm, in the floor plane) of an orifice the explorer "catches" */
export function catchRadius(c: CanalModel) {
  return c.spec.rOrifice + (c.spec.hidden ? 0.45 : 0.6);
}

export function negotiationOk(c: CanalModel, n: NonNullable<CanalsSlice['canals'][string]['negotiation']>) {
  const sizeOk = CLINICAL.scoutFileSizes.v.includes(n.size);
  const motionOk = n.motion === 'watchWinding' || n.motion === 'balancedForce';
  const curveOk = c.spec.curvatureDeg < PRECURVE_DEG || n.precurved;
  return { sizeOk, motionOk, curveOk, forcedOk: !n.forced };
}

export function gradeCanals(s: CanalsSlice, canals: CanalModel[]): StepResult {
  const feedback = [];
  let found = 0, foundW = 0, totalW = 0, negSum = 0;
  for (const c of canals) {
    const p = s.canals[c.spec.id];
    const w = c.spec.hidden ? 2 : 1;
    totalW += w;
    if (p?.found) { found++; foundW += w; }
    else feedback.push(fb('error', `${c.spec.label} canal not located${c.spec.hidden ? ': this is the one most often missed, and a missed canal is a leading cause of failure' : ''}.`, 'COHEN'));
    if (p?.negotiation) {
      const o = negotiationOk(c, p.negotiation);
      const v = (Number(o.sizeOk) + Number(o.motionOk) + Number(o.curveOk) + Number(o.forcedOk)) / 4;
      negSum += v;
      if (!o.sizeOk) feedback.push(fb('warn', `${c.spec.label}: scout with a #08-#10 K-file (then #15), not #${p.negotiation.size}. Large files create ledges before the canal is patent.`, CLINICAL.scoutFileSizes.src));
      if (!o.motionOk) feedback.push(fb('warn', `${c.spec.label}: use a watch-winding (or balanced-force) motion when scouting; push-pull filing packs debris apically.`, 'GROSSMAN'));
      if (!o.curveOk) feedback.push(fb('warn', `${c.spec.label} curves about ${c.spec.curvatureDeg}°: precurve the tip of the scout file to follow it.`, 'COHEN'));
      if (!o.forcedOk) feedback.push(fb('error', `${c.spec.label}: the file was forced when it bound. That is how ledges, blocks and separations start.`, 'COHEN'));
      if (v === 1) feedback.push(fb('good', `${c.spec.label}: negotiated to length with a precise scouting technique.`, 'GROSSMAN'));
    } else if (p?.found) {
      feedback.push(fb('warn', `${c.spec.label}: found but not negotiated with a scout file.`));
    }
  }
  if (found === canals.length) feedback.unshift(fb('good', `All ${canals.length} orifices located${canals.some((c) => c.spec.hidden) ? ', including the hidden one' : ''}.`, 'KRASNER'));
  if (s.extirpated) feedback.push(fb('good', 'Coronal pulp removed and chamber irrigated before searching the floor.', 'GROSSMAN'));
  else feedback.push(fb('warn', 'Remove the coronal pulp and irrigate first, so the floor map is visible.', 'GROSSMAN'));
  if (s.missedTaps > 4) feedback.push(fb('info', `${s.missedTaps} explorer probes missed. Follow the dark developmental lines on the floor to the corners: orifices sit where the floor meets the walls.`, 'KRASNER'));
  const score = weighted([
    { w: 45, v: totalW ? foundW / totalW : 0 },
    { w: 40, v: canals.length ? negSum / canals.length : 0 },
    { w: 8, v: band(s.missedTaps, 0, 4, 10) },
    { w: 7, v: s.extirpated ? 1 : 0 },
  ]);
  return { score, feedback };
}
