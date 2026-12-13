import type { Feedback, StepResult } from '../../../../core/types';
import { band, fb, weighted } from '../../../../core/scoring';
import { MATERIALS, PT } from '../../../../data/pulpTherapy';
import { PROC_LABELS, type ProcKind } from '../../../../data/pulpCases';
import { MATERIAL_SCORE, baseRule, contactBand, family, layerBand } from '../../procedures';
import type { MatAnswers } from '../../state';

const label = (m: string) => (m === 'none' ? 'No liner' : MATERIALS[m as keyof typeof MATERIALS]?.label ?? m);

/** Why a material is wrong (or right) for this procedure, with its source. */
function materialNote(proc: ProcKind, m: string): Feedback {
  if (proc === 'pulpectomyPrimary') {
    if (m === 'gp' || m === 'mta' || m === 'biodentine') return fb('error', `${label(m)} does not resorb with the root and would obstruct the successor. ${PT.pulpectomyMaterials.note}`, 'AAPD', PT.pulpectomyMaterials.loc);
    return fb('warn', PT.pulpectomyMaterials.note!, 'AAPD', PT.pulpectomyMaterials.loc);
  }
  if (proc === 'apexification') {
    if (m === 'caoh') return fb('warn', `Long-term Ca(OH)2 apexification works but takes ${PT.caohApexMonths.v[0]}-${PT.caohApexMonths.v[1]} months. ${PT.caohFracture.v}`, 'COHEN', PT.caohFracture.loc);
    return fb('error', `There is no apical stop: ${label(m)} cannot be condensed against an open apex. Place an apical MTA barrier.`, 'COHEN', PT.mtaPlugMm.loc);
  }
  if (proc === 'pulpotomyPrimary') {
    if (m === 'formocresol') return fb('warn', `${PT.formocresolSafety.v}`, 'IARC');
    if (m === 'ferricSulfate') return fb('good', `Ferric sulfate ${PT.ferricSulfateConc.v}% is an AAPD-listed primary pulpotomy agent (haemostatic, not fixative).`, 'AAPD', PT.ferricSulfateConc.loc);
    return fb('warn', PT.pulpotomyMedicamentAapd.v, 'AAPD', PT.pulpotomyMedicamentAapd.loc);
  }
  if (proc === 'ipc') return fb('warn', PT.ipcLiners.note!, 'AAPD', PT.ipcLiners.loc);
  if (m === 'caoh') return fb('warn', PT.caohDrawbacks.v, 'COHEN', PT.caohDrawbacks.loc);
  if (m === 'ferricSulfate' || m === 'formocresol') return fb('error', PT.permanentPulpotomyMaterials.v, 'AAPD', PT.permanentPulpotomyMaterials.loc);
  return fb('error', `${label(m)} is not a pulp-capping material. ${PT.mtaPreferred.v}.`, 'AAE_VPT');
}

export function gradeMaterial(proc: ProcKind, a: MatAnswers): StepResult {
  const f: Feedback[] = [];
  const m = a.material;
  if (!m) return { score: 0, feedback: [fb('error', 'Choose a material.')] };
  const mv = MATERIAL_SCORE[proc][m] ?? 0;
  f.push(mv === 1 ? fb('good', `${label(m)}: first-choice material for ${PROC_LABELS[proc].toLowerCase()}.`, proc === 'apexification' ? 'COHEN' : 'AAPD') : materialNote(proc, m));
  const parts = [{ w: 55, v: mv }];
  const fam = family(proc);

  if (proc === 'pulpectomyPrimary') {
    const fv = a.fillMm > PT.pulpectomyOverfillLimitMm.v ? (m === 'caohIodoform' ? 0.6 : 0.2) : band(a.fillMm, -1, 0, 2);
    parts.push({ w: 30, v: fv });
    if (a.fillMm > 0) f.push(fb(m === 'caohIodoform' ? 'warn' : 'error', `Paste extruded ${a.fillMm.toFixed(1)} mm past the working length. ${m === 'caohIodoform' ? PT.iodoformResorb.v : PT.zoeOverfill.v}`, m === 'caohIodoform' ? 'AAPD' : 'MCDONALD'));
    else if (fv === 1) f.push(fb('good', 'Canals filled to the working length.', 'MCDONALD', PT.pulpectomyOverfillLimitMm.loc));
    else f.push(fb('warn', `Fill ends ${(-a.fillMm).toFixed(1)} mm short of the working length: unfilled canal left to reinfect.`, 'MCDONALD'));
    const cv = a.carrier === 'lentulo' || a.carrier === 'syringe' ? 1 : a.carrier === 'plugger' ? 0.8 : a.carrier ? 0.5 : 0;
    parts.push({ w: 15, v: cv });
    f.push(cv === 1 ? fb('good', 'Paste carried to length with a lentulo spiral / pressure syringe.', 'MCDONALD', PT.pasteCarrier.loc) : fb('warn', PT.pasteCarrier.v, 'MCDONALD', PT.pasteCarrier.loc));
  } else {
    const lb = layerBand(proc, m);
    if (lb) {
      const lv = band(a.layerMm, lb.band[0], lb.band[1], 1.5);
      parts.push({ w: 25, v: lv });
      f.push(lv === 1 ? fb('good', `${lb.label} ${a.layerMm.toFixed(1)} mm.`, lb.src) : fb('warn', `${lb.label} ${a.layerMm.toFixed(1)} mm; aim for ${lb.band[0]}-${lb.band[1]} mm.`, lb.src));
    }
    const cb = proc === 'pulpotomyPrimary' ? contactBand(m) : null;
    if (cb) {
      const cv = band(a.contact, cb.band[0], cb.band[1], cb.unit === 's' ? 15 : 3);
      parts.push({ w: 25, v: cv });
      f.push(cv === 1 ? fb('good', `Contact time ${a.contact} ${cb.unit}.`, cb.src) : fb('warn', `Contact time ${a.contact} ${cb.unit}; ${m === 'ferricSulfate' ? `about ${PT.ferricSulfateSeconds.v} s` : `${PT.formocresolMinutes.v} min with a pellet blotted almost dry`}.`, cb.src));
    }
    const br = fam === 'wound' ? baseRule(proc, m) : null;
    if (br) {
      const bv = a.base && br.ok.includes(a.base) ? 1 : 0;
      parts.push({ w: 20, v: bv });
      f.push(bv ? fb('good', br.note, 'AAPD', 'Pulpotomy') : fb('warn', br.note, 'AAPD', 'Pulpotomy'));
    }
  }
  return { score: weighted(parts), feedback: f, metrics: { material: m, layerMm: a.layerMm, fillMm: a.fillMm } };
}
