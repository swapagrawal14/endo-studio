/** Grade the treatment design: G.V. Black class and material for the case. Pure. */
import type { Feedback, StepResult } from '../../../../core/types';
import { fb, weighted } from '../../../../core/scoring';
import { BLACK_SRC, CAVITY, CLASS_INFO, type CavityClass, type Material } from '../../../../data/cavityPrep';
import type { CavityCase } from '../../../../data/cavityCases';

/** MODELLED weights */
export const DESIGN_WEIGHTS = { cls: 55, material: 45 } as const;

export function gradeDesign(c: CavityCase, cls: CavityClass | null, material: Material | null): StepResult {
  const f: Feedback[] = [];
  const right = CLASS_INFO[c.cls];
  const vCls = cls === c.cls ? 1 : 0;
  if (cls === null) f.push(fb('error', `No class chosen. This is ${right.title}: ${right.where}`, BLACK_SRC.src, BLACK_SRC.loc));
  else if (vCls) f.push(fb('good', `${right.title}: ${right.where}`, BLACK_SRC.src, BLACK_SRC.loc));
  else f.push(fb('error', `Not ${CLASS_INFO[cls].title}. A lesion on the ${c.surface.toLowerCase()} of ${c.fdi} is ${right.title}: ${right.where}`, BLACK_SRC.src, BLACK_SRC.loc));

  let vMat = 0;
  if (material === null) f.push(fb('error', 'No restorative material chosen: the preparation design depends on it.', 'STURDEVANT'));
  else {
    const m = c.materials[material];
    const other = c.materials[material === 'amalgam' ? 'composite' : 'amalgam'];
    if (!m.allowed) { vMat = 0; f.push(fb('error', `${material === 'amalgam' ? 'Amalgam' : 'Composite'} is not indicated here. ${m.why}`, 'STURDEVANT')); }
    else if (m.ok) { vMat = 1; f.push(fb('good', m.why, 'STURDEVANT')); }
    else { vMat = 0.4; f.push(fb('warn', `${m.why} ${other.ok ? other.why : ''}`.trim(), 'STURDEVANT')); }
    if (material === 'amalgam' && m.allowed) f.push(fb('info', 'Amalgam design: extend into the connected defective fissures, flat floor just inside the DEJ, walls converging occlusally, 90° cavosurface margins, no bevel.', 'STURDEVANT', CAVITY.cavosurfaceAmalgamDeg.loc));
    if (material === 'composite' && m.allowed) f.push(fb('info', `Composite design: ${CAVITY.compositeConservative.v.toLowerCase()}. Bevel enamel margins on anterior and Class V preparations, not on posterior occlusal margins.`, 'STURDEVANT', CAVITY.compositeConservative.loc));
  }
  const score = weighted([{ w: DESIGN_WEIGHTS.cls, v: vCls }, { w: DESIGN_WEIGHTS.material, v: vMat }]);
  return { score, feedback: f, metrics: { class: cls ?? 'none', material: material ?? 'none' } };
}

/** the material the preparation is then cut for: the pick if indicated, else the indicated one */
export function materialForPrep(c: CavityCase, pick: Material | null): Material {
  if (pick && c.materials[pick].allowed) return pick;
  return c.materials.composite.ok ? 'composite' : 'amalgam';
}
