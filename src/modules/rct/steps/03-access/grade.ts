import type { AccessMetrics, StepResult } from '../../../../core/types';
import { band, fb, weighted } from '../../../../core/scoring';
import { CLINICAL } from '../../../../data/clinical';

export function gradeAccess(m: AccessMetrics, shapeName: string): StepResult {
  const outline = band(m.outlineIoU, 0.55, 1, 0.45) * (1 - Math.max(0, m.overExtension - 0.3));
  const roof = band(m.unroofed, 0.9, 1, 0.6);
  const floor = m.gouge <= CLINICAL.floorGougeLimitMm.v ? 1 : band(m.gouge, 0, CLINICAL.floorGougeLimitMm.v, 1);
  let score = weighted([{ w: 25, v: outline }, { w: 30, v: roof }, { w: 25, v: m.straightLine }, { w: 20, v: floor }]);
  const feedback = [];
  if (m.perforation) {
    score = Math.min(score, 35);
    feedback.push(fb('error', `Perforation (${m.perforationSite ?? 'root'}): the bur broke through to the periodontium. This needs MTA repair and lowers the prognosis.`, 'COHEN', 'Access cavity errors'));
  }
  feedback.push(
    m.unroofed >= 0.9
      ? fb('good', `Roof removed (${Math.round(m.unroofed * 100)}% of the chamber opened), so no pulp horns are left to harbour tissue.`, 'GROSSMAN')
      : fb('error', `Only ${Math.round(m.unroofed * 100)}% of the chamber roof removed. Leftover roof hides orifices and leaves pulp horn tissue that can discolour the crown.`, 'GROSSMAN'),
    m.straightLine >= 0.99
      ? fb('good', 'Straight-line access to every canal: files reach the apical third without bending on the walls.', 'COHEN')
      : fb('warn', `Straight-line access to ${Math.round(m.straightLine * 100)}% of canals. Flare the wall over the rest (e.g. remove the dentin shoulder) or files will ledge.`, 'COHEN'),
    m.outlineIoU >= 0.55
      ? fb('good', `Outline matches the textbook ${shapeName} form (${Math.round(m.outlineIoU * 100)}% overlap).`, 'GROSSMAN')
      : fb('warn', `Outline overlap with the textbook ${shapeName} form is ${Math.round(m.outlineIoU * 100)}%. Follow the ghost target.`, 'GROSSMAN'),
  );
  if (m.overExtension > 0.3) feedback.push(fb('warn', `${Math.round(m.overExtension * 100)}% of the removed dentin lies outside the outline: over-extension weakens the tooth. Preserve pericervical dentin.`, 'COHEN'));
  if (m.gouge > CLINICAL.floorGougeLimitMm.v) feedback.push(fb('error', `Floor gouged ${m.gouge.toFixed(1)} mm: the floor map that guides you to the orifices is destroyed and the furcation is weakened.`, 'KRASNER'));
  else feedback.push(fb('good', 'Pulp chamber floor preserved.', 'KRASNER'));
  return { score, feedback, metrics: { ...m } as any };
}
