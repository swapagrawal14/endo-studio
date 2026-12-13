import type { StepResult } from '../../../../core/types';
import { fb, weighted } from '../../../../core/scoring';
import { PT } from '../../../../data/pulpTherapy';
import type { IsoAnswers } from '../../state';

export function gradeIsolation(a: IsoAnswers): StepResult {
  return {
    score: weighted([{ w: 60, v: a.dam ? 1 : 0 }, { w: 20, v: a.la ? 1 : 0 }, { w: 20, v: a.disinfect ? 1 : 0 }]),
    feedback: [
      a.dam ? fb('good', 'Rubber dam placed before entering the pulp.', 'AAPD', PT.isolationRubberDam.loc) : fb('error', PT.isolationRubberDam.v, 'AAPD', PT.isolationRubberDam.loc),
      a.la ? fb('good', 'Local anaesthesia given.') : fb('warn', 'Give local anaesthesia before caries removal and pulp access.', 'MCDONALD'),
      a.disinfect ? fb('good', 'Tooth and dam disinfected before the pulp is entered.', 'AAE_VPT') : fb('warn', PT.fieldDisinfection.v, 'AAE_VPT'),
    ],
  };
}
