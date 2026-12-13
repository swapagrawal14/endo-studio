/**
 * Grade a cavity preparation from its measured metrics. Pure: plain data in, StepResult out.
 * Textbook values come from data/cavityPrep.ts; every weight and band marked MODELLED in
 * REVIEW.md is our grading choice, not a textbook figure.
 */
import type { Feedback, StepResult } from '../../../../core/types';
import { band, clamp01, fb, weighted } from '../../../../core/scoring';
import { CAVITY, CLASS_INFO, type CavityClass, type Material } from '../../../../data/cavityPrep';
import type { CaseKind } from '../../../../data/cavityCases';
import type { CavityMetrics } from '../../metrics';
import type { BurId } from '../../burs';

export interface PrepContext {
  cls: CavityClass;
  kind: CaseKind;
  material: Material;
  /** RDT the ideal preparation itself leaves (deep caries leaves less) */
  idealRdt: number;
  isthmus: null | { ideal: number; limit: number };
  ridgeMin: number;
  /** gingival clearance of the ideal box below the contact (deeper when caries extends lower) */
  idealGingival: number | null;
  bevel: null | [number, number];
  bursUsed: BurId[];
  neighbourMm3: number;
}

/** MODELLED weights (sum normalised by weighted()) */
export const PREP_WEIGHTS = { caries: 20, depth: 20, outline: 20, form: 15, walls: 10, pulp: 15, bevel: 10, noBevel: 5, enamel: 5 } as const;

const mm = (x: number) => `${x.toFixed(2)} mm`;

export function gradePrep(m: CavityMetrics, c: PrepContext): StepResult {
  const f: Feedback[] = [];
  const parts: { w: number; v: number }[] = [];
  const W = PREP_WEIGHTS;
  const amalgam = c.material === 'amalgam';
  const roman = CLASS_INFO[c.cls].roman;

  if (m.removedMm3 < 0.5) {
    return { score: 0, feedback: [fb('error', 'Nothing has been prepared yet. Choose a bur and drill on the lesion.')], metrics: { removedMm3: m.removedMm3 } };
  }

  /* ---- caries ---- */
  const tol = CAVITY.cariesLeftToleranceMm3.v;
  const left = Math.max(0, m.cariesLeftMm3 - tol);
  const vCaries = m.cariesTotalMm3 > 0 ? clamp01(1 - left / (0.5 * m.cariesTotalMm3)) : 1;
  parts.push({ w: W.caries, v: vCaries });
  if (m.cariesLeftMm3 <= tol) f.push(fb('good', 'All soft carious dentin removed.', 'STURDEVANT', CAVITY.cariesCompleteRemoval.loc));
  else if (m.cariesAtDEJLeftMm3 > tol) f.push(fb('error', `Caries left at the DEJ (${m.cariesAtDEJLeftMm3.toFixed(2)} mm³). The DEJ must be caries-free, or the lesion spreads under the restoration.`, 'STURDEVANT', CAVITY.cariesCompleteRemoval.loc));
  else f.push(fb('warn', `${m.cariesLeftMm3.toFixed(2)} mm³ of soft carious dentin left on the walls or floor. A No. 4 round bur at low speed removes it without cutting sound dentin.`, 'STURDEVANT', CAVITY.cariesCompleteRemoval.loc));

  /* ---- depth ---- */
  if (m.floors.length) {
    let v = 0;
    for (const fl of m.floors) {
      const cov = clamp01(fl.coverage / 0.8);
      const vb = band(fl.depth, fl.target[0], fl.target[1], 0.5);
      v += vb * cov;
      const loc = fl.id === 'pulpal' ? CAVITY.amalgamPulpalIntoDentinMm.loc : CAVITY.amalgamAxialIntoDentinMm.loc;
      if (fl.coverage < 0.5) f.push(fb('warn', `${fl.label}: only ${Math.round(fl.coverage * 100)}% of it reaches dentin. Carry the floor to a uniform depth just inside the DEJ.`, 'STURDEVANT', loc));
      if (fl.depth < fl.target[0]) f.push(fb(fl.depth < 0 ? 'error' : 'warn', `${fl.label} ${fl.depth < 0 ? `still ${mm(-fl.depth)} in enamel` : `only ${mm(fl.depth)} into dentin`}. Amalgam needs its floor just inside the DEJ (about ${fl.ideal} mm) for bulk and retention.`, 'STURDEVANT', loc));
      else if (fl.depth > fl.target[1]) f.push(fb('warn', `${fl.label} ${mm(fl.depth)} into dentin: deeper than needed (ideal about ${fl.ideal} mm). It weakens the tooth and brings the pulp closer.`, 'STURDEVANT', loc));
      else f.push(fb('good', `${fl.label} ${mm(fl.depth)} into dentin (target about ${fl.ideal} mm).`, 'STURDEVANT', loc));
    }
    parts.push({ w: W.depth, v: v / m.floors.length });
  }

  /* ---- outline ---- */
  const vCov = band(m.outlineCoverage, 0.9, 1, 0.5);
  const vOver = band(m.overExtMm, 0, 0, 1.0) * band(m.overVolFrac, 0, 0.15, 0.35);
  parts.push({ w: W.outline, v: 0.5 * vCov + 0.5 * vOver });
  if (m.outlineCoverage < 0.9) f.push(fb('warn', `Outline under-extended: ${Math.round(m.outlineCoverage * 100)}% of the ideal outline opened. ${amalgam && (c.kind === 'occlusal' || c.kind === 'proximalPost') ? 'For amalgam the outline takes in the connected, defective fissures.' : 'Open far enough to reach and remove all the caries.'}`, 'STURDEVANT', amalgam ? 'Class I amalgam: outline form' : 'Composite: tooth preparation'));
  if (m.overExtMm > 0) f.push(fb(m.overExtMm > 0.6 ? 'error' : 'warn', `Over-extended ${mm(m.overExtMm)} past the ideal outline. Sound tooth is lost for nothing${amalgam ? '' : '; a composite outline is set by the caries alone'}.`, 'STURDEVANT', amalgam ? 'Class I amalgam: outline form' : CAVITY.compositeConservative.loc));
  if (m.outlineCoverage >= 0.9 && m.overExtMm === 0) f.push(fb('good', 'Outline matches the ideal.', 'STURDEVANT'));

  /* ---- outline form: isthmus, marginal ridges, proximal box ---- */
  const form: number[] = [];
  if (c.isthmus && m.isthmus) {
    const { ideal, limit } = c.isthmus;
    form.push(band(m.isthmus.mean, 0, ideal + 0.25, Math.max(0.2, limit - ideal)) * (m.isthmus.max > limit + 0.1 ? 0.3 : 1));
    if (m.isthmus.max > limit + 0.1) f.push(fb('error', `Isthmus ${mm(m.isthmus.max)} wide = ${Math.round(m.isthmus.frac * 100)}% of the intercuspal distance (${mm(m.isthmus.icd)}). Wider than one-third weakens the cusps.`, 'MARZOUK', CAVITY.isthmusLimitFractionICD.loc));
    else if (m.isthmus.mean > ideal + 0.25) f.push(fb('warn', `Isthmus ${mm(m.isthmus.mean)}: keep it as narrow as possible, ideally a quarter of the intercuspal distance (${mm(ideal)}).`, 'STURDEVANT', CAVITY.isthmusIdealFractionICD.loc));
    else f.push(fb('good', `Isthmus ${mm(m.isthmus.mean)} (ideal ≤ ${mm(ideal)}, a quarter of the intercuspal distance).`, 'STURDEVANT', CAVITY.isthmusIdealFractionICD.loc));
  }
  for (const r of m.ridges) {
    form.push(band(r.mm, c.ridgeMin - 0.15, 99, 0.8));
    const side = r.side === 1 ? 'Mesial' : 'Distal';
    if (r.mm < c.ridgeMin - 0.15) f.push(fb(r.mm < c.ridgeMin - 0.6 ? 'error' : 'warn', `${side} marginal ridge left ${mm(r.mm)} thick (keep about ${c.ridgeMin} mm). A thin ridge fractures.`, 'STURDEVANT', CAVITY.marginalRidgeMolarMm.loc));
    else f.push(fb('good', `${side} marginal ridge preserved (${mm(r.mm)}).`, 'STURDEVANT', CAVITY.marginalRidgeMolarMm.loc));
  }
  if (c.idealGingival !== null) {
    if (!m.box) {
      form.push(0);
      f.push(fb('error', 'The proximal box has not been opened: the lesion lies below the contact, so the box must clear it.', 'STURDEVANT', CAVITY.proximalClearanceMm.loc));
    } else {
      const [lo, hi] = CAVITY.proximalClearanceMm.v;
      const over = CAVITY.clearanceOverMm.v;
      const wall = (x: number) => (x >= lo && x <= hi ? 1 : x > hi && x <= over ? 0.8 : x > over ? band(x, 0, over, 0.6) * 0.8 : band(x, lo, hi, lo + 0.2));
      const vb = wall(m.box.facial), vl = wall(m.box.lingual);
      const g = m.box.gingival;
      const vg = g < 0 ? 0 : band(g, CAVITY.gingivalClearanceMm.v - 0.1, c.idealGingival + 0.6, 0.5);
      form.push((vb + vl + vg) / 3);
      for (const [name, x] of [['Facial', m.box.facial], ['Lingual', m.box.lingual]] as const) {
        if (x < 0) f.push(fb('error', `${name} proximal wall does not clear the contact: the margin stays in contact with the neighbour and cannot be cleaned or finished.`, 'STURDEVANT', CAVITY.proximalClearanceMm.loc));
        else if (x < lo) f.push(fb('warn', `${name} proximal wall clears the contact by only ${mm(x)} (aim for ${lo}-${hi} mm).`, 'STURDEVANT', CAVITY.proximalClearanceMm.loc));
        else if (x > over) f.push(fb('warn', `${name} proximal wall ${mm(x)} past the contact: over-extended (aim for ${lo}-${hi} mm).`, 'STURDEVANT', CAVITY.proximalClearanceMm.loc));
      }
      if (g < 0) f.push(fb('error', 'Gingival floor is still above the contact. Drop the box until the gingival seat clears the contact.', 'STURDEVANT', CAVITY.gingivalClearanceMm.loc));
      else if (g < CAVITY.gingivalClearanceMm.v - 0.1) f.push(fb('warn', `Gingival floor only ${mm(g)} below the contact (aim for about ${CAVITY.gingivalClearanceMm.v} mm).`, 'STURDEVANT', CAVITY.gingivalClearanceMm.loc));
      if (vb === 1 && vl === 1 && vg === 1) f.push(fb('good', `Proximal box clears the contact: facial ${mm(m.box.facial)}, lingual ${mm(m.box.lingual)}, gingival ${mm(g)}.`, 'STURDEVANT', CAVITY.proximalClearanceMm.loc));
    }
  }
  if (form.length) parts.push({ w: W.form, v: form.reduce((s, x) => s + x, 0) / form.length });

  /* ---- walls ---- */
  const occl = c.kind === 'occlusal' || c.kind === 'proximalPost';
  if (amalgam && m.walls.length && c.kind !== 'proximalAnt') {
    const [lo, hi] = occl ? CAVITY.amalgamWallConvergenceDeg.v : CAVITY.amalgamPerpWallDeg.v;
    const soft = occl ? 4 : 5;
    const vs = m.walls.map((w) => band(w.deg, lo, hi, soft));
    parts.push({ w: W.walls, v: vs.reduce((s, x) => s + x, 0) / vs.length });
    const bad = m.walls.filter((w) => w.deg < lo - 0.5);
    const wide = m.walls.filter((w) => w.deg > hi + 0.5);
    if (bad.length) f.push(fb('warn', `${bad.map((w) => `${w.name} ${w.deg > 0 ? '+' : ''}${w.deg}°`).join(', ')}: ${occl ? 'diverges toward the surface, so the amalgam loses retention. Hold the pear bur parallel to the long axis.' : 'flares outward; keep pit and Class V walls perpendicular to the surface.'}`, 'STURDEVANT', CAVITY.amalgamWallConvergence.loc));
    if (wide.length) f.push(fb('warn', `${wide.map((w) => `${w.name} +${w.deg}°`).join(', ')}: undercut more than needed, which leaves unsupported enamel at the margin.`, 'STURDEVANT', CAVITY.unsupportedEnamelAmalgam.loc));
    if (!bad.length && !wide.length) f.push(fb('good', occl ? 'Facial and lingual walls converge occlusally: retention form for amalgam.' : 'Walls perpendicular to the surface.', 'STURDEVANT', CAVITY.amalgamWallConvergence.loc));
  } else if (!amalgam && m.walls.length) {
    f.push(fb('info', 'Wall angles are not graded for composite: the bond provides retention.', 'STURDEVANT', CAVITY.compositeWallsNotGraded.loc));
  }

  /* ---- pulp ---- */
  const safe = Math.min(CAVITY.rdtSafeMm.v, c.idealRdt);
  if (m.exposure) {
    parts.push({ w: W.pulp, v: 0 });
    f.push(fb('error', 'Pulp exposed. A carious exposure needs pulp therapy (capping or more); this preparation went beyond the lesion into the pulp.', 'MURRAY'));
  } else if (m.rdtMm < safe - 0.1) {
    parts.push({ w: W.pulp, v: clamp01(m.rdtMm / Math.max(0.1, safe)) * 0.6 });
    f.push(fb('error', `Only ${mm(m.rdtMm)} of dentin left over the pulp, deeper than the lesion required. Below about ${CAVITY.rdtSafeMm.v} mm pulp injury rises sharply.`, 'MURRAY'));
  } else {
    parts.push({ w: W.pulp, v: 1 });
    if (m.rdtMm < CAVITY.rdtSafeMm.v) f.push(fb('warn', `Deep lesion: ${mm(m.rdtMm)} of dentin left over the pulp. Place a liner before restoring.`, 'MURRAY'));
    else if (m.rdtMm < CAVITY.rdtNoLinerMm.v) f.push(fb('info', `${mm(m.rdtMm)} of dentin left over the pulp (about ${CAVITY.rdtNoLinerMm.v} mm protects it without a liner or base).`, 'STURDEVANT', CAVITY.rdtNoLinerMm.loc));
    else f.push(fb('good', `${mm(m.rdtMm)} of dentin protects the pulp.`, 'STURDEVANT', CAVITY.rdtNoLinerMm.loc));
  }

  /* ---- bevel ---- */
  if (c.bevel) {
    const [lo, hi] = c.bevel;
    const w = m.bevel?.widthMm ?? 0, cov = m.bevel?.coverage ?? 0;
    parts.push({ w: W.bevel, v: 0.5 * band(w, lo, hi, 0.5) + 0.5 * clamp01(cov / 0.7) });
    const loc = c.cls === 3 ? CAVITY.compositeBevelClassIIIMm.loc : c.cls === 4 ? CAVITY.compositeBevelClassIVMm.loc : CAVITY.compositeBevelClassVMm.loc;
    if (w < 0.1) f.push(fb('warn', `No enamel bevel. A Class ${roman} composite gets a ${lo}-${hi} mm bevel on the enamel margin for bonding area and a blended margin.`, 'STURDEVANT', loc));
    else if (w < lo || w > hi + 0.2) f.push(fb('warn', `Bevel ${mm(w)} wide (aim for ${lo}-${hi} mm).`, 'STURDEVANT', loc));
    else f.push(fb('good', `Enamel bevel ${mm(w)} wide, ${Math.round(cov * 100)}% of the margin.`, 'STURDEVANT', loc));
  } else if (m.unwantedBevelMm2 > 0.3) {
    parts.push({ w: W.noBevel, v: 0 });
    f.push(fb('error', amalgam ? 'Bevelled amalgam margin: amalgam is brittle in thin section, so its cavosurface margin is a 90° butt joint.' : 'Bevel on a posterior occlusal composite margin: thin composite there chips under load.', 'STURDEVANT', amalgam ? CAVITY.cavosurfaceAmalgamDeg.loc : CAVITY.posteriorCompositeNoOcclusalBevel.loc));
  }

  /* ---- unsupported enamel (amalgam) ---- */
  if (amalgam) {
    const t = CAVITY.unsupportedEnamelMm2.v;
    parts.push({ w: W.enamel, v: band(m.unsupportedMm2, 0, t, t * 2) });
    if (m.unsupportedMm2 > t) f.push(fb('warn', `${m.unsupportedMm2.toFixed(2)} mm² of enamel left without dentin support. Under an amalgam it fractures and ditches the margin.`, 'STURDEVANT', CAVITY.unsupportedEnamelAmalgam.loc));
  }

  /* ---- burs ---- */
  const used = new Set(c.bursUsed);
  if (amalgam && !used.has('b245') && !used.has('b330')) f.push(fb('info', 'Amalgam preparations are cut with a pear bur (No. 245 or 330): its shape gives the flat floor, rounded line angles and convergent walls.', 'STURDEVANT', CAVITY.bur245.loc));
  if (!amalgam && used.has('b245') && c.kind !== 'proximalPost') f.push(fb('info', 'A No. 245 makes a larger opening than this composite needs; a round diamond or a 330 keeps it small.', 'STURDEVANT', CAVITY.compositeConservative.loc));
  if (used.has('round4') && vCaries === 1) f.push(fb('good', 'Low-speed round bur used for the soft caries: sound dentin spared.', 'STURDEVANT', CAVITY.burRound4.loc));

  let score = weighted(parts);
  /* ---- the adjacent tooth ---- */
  if (c.neighbourMm3 > CAVITY.neighbourDamageMm3.v) {
    score = Math.max(0, score - 15);
    f.push(fb('error', `The adjacent tooth was nicked (${c.neighbourMm3.toFixed(2)} mm³). Protect it with a wedge and a matrix band, and leave a thin shell of enamel against it until the box is cut.`, 'STURDEVANT', CAVITY.neighbourDamageMm3.loc));
  }
  if (m.exposure) score = Math.min(score, 40);

  return {
    score,
    feedback: f,
    metrics: {
      removedMm3: m.removedMm3,
      outlineCoverage: m.outlineCoverage,
      overExtMm: m.overExtMm,
      rdtMm: m.rdtMm,
      exposure: m.exposure,
      cariesLeftMm3: m.cariesLeftMm3,
      ...(m.floors[0] ? { [`${m.floors[0].id}DepthMm`]: m.floors[0].depth } : {}),
      ...(m.floors[1] ? { [`${m.floors[1].id}DepthMm`]: m.floors[1].depth } : {}),
      ...(m.isthmus ? { isthmusMm: m.isthmus.mean } : {}),
    },
  };
}
