import type { StepResult } from '../../../../core/types';
import { fb, weighted } from '../../../../core/scoring';
import { DX_LABELS, PROC_LABELS, type PulpCase } from '../../../../data/pulpCases';
import type { CaseAnswers } from '../../state';

export function gradeCase(c: PulpCase, a: CaseAnswers): StepResult {
  const procV = a.procChoice === c.answer ? 1 : a.procChoice ? c.partial?.[a.procChoice] ?? 0 : 0;
  const dxV = a.dxChoice === c.dx ? 1 : a.dxChoice ? c.dxPartial?.[a.dxChoice] ?? 0 : 0;
  const feedback = [
    dxV === 1
      ? fb('good', `Pulpal diagnosis: ${DX_LABELS[c.dx]}.`, 'AAPD', 'Pulp therapy: diagnosis')
      : fb(dxV > 0 ? 'warn' : 'error', `Pulpal diagnosis should be ${DX_LABELS[c.dx]} (you chose ${a.dxChoice ? DX_LABELS[a.dxChoice] : 'nothing'}).`, 'AAPD', 'Pulp therapy: diagnosis'),
    procV === 1
      ? fb('good', `Treatment: ${PROC_LABELS[c.answer]}.`, c.src)
      : fb(procV > 0 ? 'warn' : 'error', `Treatment should be ${PROC_LABELS[c.answer]}${a.procChoice ? ` (you chose ${PROC_LABELS[a.procChoice]}${procV > 0 ? ', defensible but not first choice' : ''})` : ''}.`, c.src),
    a.viewedXray ? fb('good', 'You read the pre-operative radiograph before deciding.') : fb('warn', 'Read the pre-operative radiograph (root resorption, furcation, successor, apex) before choosing pulp therapy.', 'AAPD'),
    fb('info', c.teaching, c.src),
  ];
  return { score: weighted([{ w: 60, v: procV }, { w: 25, v: dxV }, { w: 15, v: a.viewedXray ? 1 : 0 }]), feedback, metrics: { procedure: a.procChoice ?? '', diagnosis: a.dxChoice ?? '' } };
}
