import { describe, expect, it } from 'vitest';
import { casesFor } from '../../data/pulpCases';
import { getTooth } from '../../data/teeth';
import '../../data/pulpTeeth';
import { effectiveProc } from './state';
import { idealCase, idealHemo, idealIso, idealMat, idealPrep, idealRest } from './ideal';
import { gradeCase } from './steps/01-case/grade';
import { gradeIsolation } from './steps/02-isolation/grade';
import { gradePrep } from './steps/03-prep/grade';
import { gradeHemostasis } from './steps/04-hemostasis/grade';
import { gradeMaterial } from './steps/05-material/grade';
import { gradeRestore } from './steps/06-restore/grade';

describe('pulp therapy module, textbook run of every case', () => {
  it.each(casesFor('pulp-therapy').map((c) => [c.id, c] as const))('%s scores 100 on every step', (_id, c) => {
    const p0 = c.answer;
    const h = idealHemo(p0, c);
    const p = effectiveProc(c, h.decision === 'escalate');
    const t = getTooth(c.tooth);
    const scores = [
      gradeCase(c, idealCase(c)).score,
      gradeIsolation(idealIso()).score,
      gradePrep(p0, c, idealPrep(p0)).score,
      gradeHemostasis(p0, c, h).score,
      gradeMaterial(p, idealMat(p)).score,
      gradeRestore(p, { anterior: t.isAnterior, needsPost: !!c.needsPost, primaryTooth: !!t.primary }, idealRest(p, c)).score,
    ];
    expect(scores).toEqual([100, 100, 100, 100, 100, 100]);
  });
});
