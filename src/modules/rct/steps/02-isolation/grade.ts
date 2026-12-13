import type { IsolationSlice, StepResult, ToothClass } from '../../../../core/types';
import { fb, weighted } from '../../../../core/scoring';
import { CLAMPS } from '../../../../data/clinical';

export function clampFits(clampId: string | undefined, cls: ToothClass): boolean {
  const c = CLAMPS.find((k) => k.id === clampId);
  return !!c && (c.fits as readonly string[]).includes(cls);
}

export function gradeIsolation(s: IsolationSlice, cls: ToothClass): StepResult {
  const fits = clampFits(s.clampId, cls);
  const right = CLAMPS.filter((c) => (c.fits as readonly string[]).includes(cls)).map((c) => c.label).join(' or ');
  const feedback = [
    fits ? fb('good', `Clamp ${s.clampId} suits this tooth.`, 'RUBBERDAM') : fb('error', `That clamp does not fit this tooth. Use ${right}.`, 'RUBBERDAM'),
    s.ligature ? fb('good', 'Floss ligature tied to the clamp bow: it can be retrieved if it breaks or is swallowed.', 'RUBBERDAM') : fb('error', 'Always tie floss to the clamp before placing it (airway safety).', 'RUBBERDAM'),
    s.damPlaced ? fb('good', 'Dam placed and only the tooth being treated is exposed.') : fb('error', 'Rubber dam not placed: no endodontic treatment without it.', 'GROSSMAN'),
    s.sealed ? fb('good', 'Dam edges inverted and the margin caulked: no saliva leak.', 'COHEN') : fb('warn', 'Invert the dam edges or caulk around the clamp so saliva cannot seep in.', 'COHEN'),
  ];
  return { score: weighted([{ w: 35, v: fits ? 1 : 0 }, { w: 25, v: s.ligature ? 1 : 0 }, { w: 25, v: s.damPlaced ? 1 : 0 }, { w: 15, v: s.sealed ? 1 : 0 }]), feedback };
}
