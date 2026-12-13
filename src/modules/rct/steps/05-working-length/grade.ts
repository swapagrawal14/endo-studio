import type { CanalsSlice, StepResult } from '../../../../core/types';
import type { CanalModel } from '../../../../anatomy/toothModel';
import { band, fb, weighted } from '../../../../core/scoring';
import { CLINICAL } from '../../../../data/clinical';

/** mm by which a working length stops short of the radiographic apex (negative = beyond) */
export function shortOfApex(c: CanalModel, wl: number) {
  return +(c.apexLen - wl).toFixed(2);
}

/** Apex-locator reading: distance from the file tip to the major foramen (canal terminus). */
export function locatorReading(c: CanalModel, depth: number) {
  return +(c.canalLen - depth).toFixed(2);
}

/** textbook working length for a canal: the middle of the 0.5-1 mm band */
export function idealWL(c: CanalModel) {
  const [lo, hi] = CLINICAL.wlShortOfRadiographicApex.v;
  return +(c.apexLen - (lo + hi) / 2).toFixed(1);
}

export function gradeWL(s: CanalsSlice, canals: CanalModel[]): StepResult {
  const [lo, hi] = CLINICAL.wlShortOfRadiographicApex.v;
  const feedback = [];
  let sum = 0, n = 0;
  for (const c of canals) {
    const p = s.canals[c.spec.id];
    if (!p?.found) continue;
    n++;
    if (p.wl === undefined) { feedback.push(fb('error', `${c.spec.label}: no working length set.`)); continue; }
    const d = shortOfApex(c, p.wl);
    const v = band(d, lo, hi, 1.0);
    sum += d < 0 ? 0 : v;
    if (d < 0) feedback.push(fb('error', `${c.spec.label}: WL ${p.wl} mm is ${Math.abs(d)} mm BEYOND the radiographic apex. Over-instrumentation destroys the apical constriction and pushes debris and filling out.`, CLINICAL.wlShortOfRadiographicApex.src, CLINICAL.wlShortOfRadiographicApex.loc));
    else if (v === 1) feedback.push(fb('good', `${c.spec.label}: WL ${p.wl} mm, ${d} mm short of the radiographic apex.`, CLINICAL.wlShortOfRadiographicApex.src, CLINICAL.wlShortOfRadiographicApex.loc));
    else if (d > hi) feedback.push(fb('warn', `${c.spec.label}: WL ${p.wl} mm is ${d} mm short of the apex (target ${lo}-${hi} mm). Too short leaves infected tissue apically.`, CLINICAL.wlShortOfRadiographicApex.src));
    else feedback.push(fb('warn', `${c.spec.label}: WL ${p.wl} mm is only ${d} mm short of the apex (target ${lo}-${hi} mm).`, CLINICAL.wlShortOfRadiographicApex.src));
  }
  const radiograph = (s.wlExposures ?? 0) > 0;
  feedback.push(radiograph ? fb('good', 'WL confirmed with a radiograph, files in place.', 'GROSSMAN') : fb('warn', 'Confirm the working length with a radiograph with the files in place.', 'GROSSMAN'));
  feedback.push(s.locatorUsed ? fb('good', 'Electronic apex locator used to find the constriction.', 'COHEN', 'Electronic apex locators') : fb('warn', 'Use the apex locator: advance to the 0.5 / APEX mark before taking the radiograph.', 'COHEN'));
  if ((s.wlExposures ?? 0) > 3) feedback.push(fb('info', `${s.wlExposures} exposures taken: keep radiation as low as reasonably achievable.`, 'COHEN'));
  const score = weighted([{ w: 70, v: n ? sum / n : 0 }, { w: 15, v: radiograph ? 1 : 0 }, { w: 15, v: s.locatorUsed ? 1 : 0 }]) - ((s.wlExposures ?? 0) > 3 ? 5 : 0);
  return { score: Math.max(0, score), feedback };
}
