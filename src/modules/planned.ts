/**
 * Modules on the roadmap. Each becomes a folder like src/modules/rct with its own steps/.
 * The home screen lists them as "planned"; nothing here is interactive yet.
 */
import type { ProcedureModule } from '../core/types';

const planned = (id: string, title: string, subtitle: string, icon: string, roadmap: string[]): ProcedureModule => ({ id, title, subtitle, icon, status: 'planned', steps: [], roadmap });

export const cavityPrep = planned('cavity-prep', 'Cavity preparation', "Black's Class I-V with the airotor", 'construction', [
  'Class I-V outline, resistance and retention form per Sturdevant',
  'Same voxel carving engine as the access cavity, with depth and wall-angle grading',
  'Amalgam vs composite preparation design',
]);
export const composite = planned('composite', 'Composite restoration', 'Etch, bond, layer, cure, finish', 'brush', [
  'Total-etch and self-etch protocols with timing',
  'Incremental layering (≤ 2 mm) and C-factor feedback',
  'Matrix, wedge and contact; finishing and polishing',
]);
export const pulpTherapy = planned('pulp-therapy', 'Pulpotomy & pulpectomy', 'Vital pulp therapy, primary teeth', 'child_care', [
  'Pulpotomy on primary molars (MTA / biodentine / formocresol comparison)',
  'Pulpectomy with resorbable pastes on primary teeth',
  'Permanent-tooth partial (Cvek) and full pulpotomy',
]);
export const mta = planned('mta', 'MTA procedures', 'Apexification, perforation repair, capping', 'healing', [
  'Apexification with an apical MTA plug',
  'Furcation and lateral perforation repair',
  'Direct pulp capping',
]);
export const bleaching = planned('bleaching', 'Bleaching', 'Vital and non-vital', 'light_mode', [
  'In-office and at-home vital bleaching',
  'Walking bleach with a cervical barrier for a root-filled tooth',
]);
