import type { CaseSlice, StepResult } from '../../../../core/types';
import { fb, weighted } from '../../../../core/scoring';
import { APICAL_LABELS, PULP_LABELS, getScenario } from '../../../../data/scenarios';

export function gradeCase(c: CaseSlice): StepResult {
  const sc = getScenario(c.scenarioId);
  const pulpOk = c.pulpChoice === sc.answer.pulp;
  const apOk = c.apicalChoice === sc.answer.apical;
  const feedback = [
    pulpOk
      ? fb('good', `Pulpal diagnosis: ${PULP_LABELS[sc.answer.pulp]}.`, 'AAE')
      : fb('error', `Pulpal diagnosis should be ${PULP_LABELS[sc.answer.pulp]} (you chose ${c.pulpChoice ? PULP_LABELS[c.pulpChoice] : 'nothing'}).`, 'AAE'),
    apOk
      ? fb('good', `Apical diagnosis: ${APICAL_LABELS[sc.answer.apical]}.`, 'AAE')
      : fb('error', `Apical diagnosis should be ${APICAL_LABELS[sc.answer.apical]} (you chose ${c.apicalChoice ? APICAL_LABELS[c.apicalChoice] : 'nothing'}).`, 'AAE'),
    c.viewedIopa ? fb('good', 'You read the pre-operative IOPA before deciding.') : fb('warn', 'Always read the pre-operative radiograph before diagnosing.', 'GROSSMAN'),
    fb('info', sc.teaching, sc.src),
  ];
  return { score: weighted([{ w: 50, v: pulpOk ? 1 : 0 }, { w: 35, v: apOk ? 1 : 0 }, { w: 15, v: c.viewedIopa ? 1 : 0 }]), feedback };
}
