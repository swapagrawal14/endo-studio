import type { Feedback, StepResult } from '../../../../core/types';
import { band, fb, weighted } from '../../../../core/scoring';
import { PT } from '../../../../data/pulpTherapy';
import type { PulpCase, ProcKind } from '../../../../data/pulpCases';
import { INSTRUMENT_LABELS, IRRIGANT_LABELS, instrumentScore, irrigantScore } from '../../procedures';
import type { PrepAnswers } from '../../state';

const fmt = (n: number) => `${n.toFixed(1)} mm`;

export function gradePrep(proc: ProcKind, c: PulpCase, a: PrepAnswers): StepResult {
  const f: Feedback[] = [];
  const parts: { w: number; v: number }[] = [];
  const instr = (w = 20) => {
    const v = a.instrument ? instrumentScore(proc, a.instrument) : 0;
    parts.push({ w, v });
    if (!a.instrument) f.push(fb('error', 'Choose the instrument for pulp removal.'));
    else if (v === 1) f.push(fb('good', `${INSTRUMENT_LABELS[a.instrument]}: right choice.`, proc === 'pulpotomyPrimary' ? 'MCDONALD' : 'CVEK'));
    else f.push(fb(v === 0 ? 'error' : 'warn', proc === 'pulpotomyPrimary' ? PT.amputationLevel.v : PT.cvekBur.v, proc === 'pulpotomyPrimary' ? 'MCDONALD' : 'CVEK'));
  };

  switch (proc) {
    case 'ipc': {
      const v = { selectiveSoft: 1, selectiveFirm: 1, stepwise: 0.8, nonselective: 0.1 }[a.removal ?? 'nonselective'];
      parts.push({ w: 60, v: a.removal ? v : 0 }, { w: 40, v: a.periphery ? 1 : 0 });
      if (a.removal === 'nonselective') f.push(fb('error', 'Non-selective removal to hard dentin over a deep lesion risks a pulp exposure. Leave the deepest caries over the pulp.', 'AAPD', 'Indirect pulp treatment'));
      else if (a.removal === 'stepwise') f.push(fb('warn', PT.ipcReentry.v, 'AAPD', 'Indirect pulp treatment'));
      else if (a.removal) f.push(fb('good', 'Selective caries removal: the caries closest to the pulp is left in place to avoid an exposure.', 'AAPD', 'Indirect pulp treatment'));
      else f.push(fb('error', 'Choose a caries removal strategy.'));
      f.push(a.periphery ? fb('good', 'Periphery (DEJ and lateral walls) cleaned to hard dentin for a sealed restoration.', 'AAPD') : fb('error', PT.ipcPeriphery.v, 'AAPD', 'Indirect pulp treatment'));
      break;
    }
    case 'dpc': {
      const okJudge = a.dpcJudge === (c.exposureMm <= PT.dpcMaxExposureMm.v ? 'suitable' : 'unsuitable');
      parts.push({ w: 50, v: okJudge ? 1 : 0 }, { w: 50, v: a.dpcAction === 'rinse' ? 1 : a.dpcAction === 'enlarge' ? 0.2 : 0 });
      f.push(okJudge
        ? fb('good', `Exposure ≈ ${c.exposureMm} mm, mechanical, in a clean field: suitable for a direct pulp cap.`, 'GROSSMAN', 'Pulp capping')
        : fb('error', `A pinpoint (< ${PT.dpcMaxExposureMm.v} mm) mechanical exposure of a healthy pulp in a clean field is the indication for a direct cap; this one is ≈ ${c.exposureMm} mm.`, 'GROSSMAN', 'Pulp capping'));
      f.push(a.dpcAction === 'rinse'
        ? fb('good', 'Exposure left as it is and rinsed; nothing pushed into the pulp.', 'AAE_VPT')
        : fb('error', 'Do not enlarge or probe a pinpoint exposure: rinse it gently and control the bleeding.', 'AAE_VPT'));
      break;
    }
    case 'pulpotomyPrimary':
    case 'pulpotomyFull': {
      const [lo, hi] = PT.amputationToleranceMm.v;
      const lv = band(a.levelMm, lo, hi, 1.5);
      parts.push({ w: 40, v: a.roofRemoved ? 1 : 0 }, { w: 40, v: lv });
      f.push(a.roofRemoved ? fb('good', 'Entire chamber roof removed: no pulp horn tissue left behind.', 'MCDONALD', PT.roofRemoval.loc) : fb('error', PT.roofRemoval.v, 'MCDONALD', PT.roofRemoval.loc));
      if (lv === 1) f.push(fb('good', `Coronal pulp amputated to the canal orifices (${a.levelMm >= 0 ? '+' : ''}${fmt(a.levelMm)}).`, 'MCDONALD', PT.amputationLevel.loc));
      else if (a.levelMm > hi) f.push(fb('error', `Pulp left ${fmt(a.levelMm)} above the orifices: inflamed coronal tissue remains and keeps bleeding. Amputate to the orifices.`, 'MCDONALD', PT.amputationLevel.loc));
      else f.push(fb('error', `Cut ${fmt(-a.levelMm)} into the canals: that is beyond a pulpotomy and damages the radicular pulp. Stop at the orifices.`, 'MCDONALD', PT.amputationLevel.loc));
      instr();
      break;
    }
    case 'pulpotomyCvek': {
      const [lo, hi] = PT.cvekDepthMm.v;
      const dv = band(a.depthMm, lo, hi, 1.5);
      parts.push({ w: 60, v: dv });
      f.push(dv === 1
        ? fb('good', `Pulp removed ${fmt(a.depthMm)} below the exposure, into healthy tissue.`, 'AAPD', PT.cvekDepthMm.loc)
        : fb('error', `${a.depthMm < lo ? 'Too shallow' : 'Deeper than needed'} (${fmt(a.depthMm)}). ${PT.cvekDepthMm.note}`, 'AAPD', PT.cvekDepthMm.loc));
      instr(40);
      break;
    }
    case 'pulpectomyPrimary':
    case 'apexification': {
      const wlBand = proc === 'apexification' ? PT.apexWLShortMm : PT.pulpectomyWLShortMm;
      const wv = band(a.wlShortMm, wlBand.v[0], wlBand.v[1], 1);
      const iv = a.irrigant ? irrigantScore(proc, a.irrigant) : 0;
      parts.push({ w: 40, v: wv }, { w: 30, v: iv });
      f.push(wv === 1
        ? fb('good', `Working length ${fmt(a.wlShortMm)} short of the radiographic apex.`, wlBand.src, wlBand.loc)
        : fb('error', `Working length ${fmt(a.wlShortMm)} short; aim for ${wlBand.v[0]}-${wlBand.v[1]} mm short. ${wlBand.note ?? ''}`, wlBand.src, wlBand.loc));
      f.push(!a.irrigant ? fb('error', 'Choose an irrigant.') : iv === 1 ? fb('good', `${IRRIGANT_LABELS[a.irrigant]}, delivered gently.`, proc === 'apexification' ? 'COHEN' : 'MCDONALD') : fb('warn', PT.pulpectomyIrrigant.v, 'MCDONALD', PT.pulpectomyIrrigant.loc));
      if (proc === 'pulpectomyPrimary') {
        const fv = a.fileMax <= PT.pulpectomyFileMax.v ? 1 : band(a.fileMax, 0, PT.pulpectomyFileMax.v, 20);
        parts.push({ w: 30, v: fv });
        f.push(fv === 1 ? fb('good', `Hand files to #${a.fileMax}: debridement without thinning the ribbon-shaped roots.`, 'MCDONALD', PT.pulpectomyFileMax.loc) : fb('warn', `#${a.fileMax} over-enlarges thin primary roots. ${PT.pulpectomyFileMax.note}`, 'MCDONALD', PT.pulpectomyFileMax.loc));
      } else {
        parts.push({ w: 30, v: a.minimalInstrumentation ? 1 : 0.3 });
        f.push(a.minimalInstrumentation ? fb('good', PT.thinWalls.v, 'COHEN', PT.thinWalls.loc) : fb('warn', `Full shaping thins already weak walls. ${PT.thinWalls.v}`, 'COHEN', PT.thinWalls.loc));
      }
      break;
    }
    default:
      parts.push({ w: 1, v: 0 });
      f.push(fb('info', 'This procedure belongs to the MTA module.'));
  }
  return { score: weighted(parts), feedback: f, metrics: { levelMm: a.levelMm, depthMm: a.depthMm, wlShortMm: a.wlShortMm } };
}
