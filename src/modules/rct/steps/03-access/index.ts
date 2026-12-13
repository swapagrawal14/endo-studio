import type { StepDef } from '../../../../core/types';
import { Panel } from './Panel';

export const step: StepDef = {
  id: 'access',
  title: 'Access',
  goal: 'Drill the access cavity with the airotor',
  icon: 'construction',
  weight: 16,
  focus: { enamel: 'solid', pulp: 'solid', canals: 'hidden', gingiva: 'ghost', bone: 'hidden', dam: 'hidden', camera: 'occlusal', guide: true },
  Panel,
  note: {
    en: 'Remove the whole roof of the chamber and get straight-line access to every canal, without touching the floor.',
    hi: 'Poori chhat hatao, floor ko mat chhedo. Har canal tak seedha raasta chahiye.',
    src: 'GROSSMAN',
  },
};
