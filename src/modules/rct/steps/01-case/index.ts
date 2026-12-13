import type { StepDef } from '../../../../core/types';
import { Panel } from './Panel';

export const step: StepDef = {
  id: 'case',
  title: 'Case',
  goal: 'Diagnose the tooth and read the pre-op IOPA',
  icon: 'lab_profile',
  weight: 10,
  focus: { enamel: 'solid', pulp: 'hidden', canals: 'hidden', gingiva: 'solid', bone: 'ghost', dam: 'hidden', camera: 'hero' },
  Panel,
  note: {
    en: 'Diagnose before you treat: a pulpal and a periapical diagnosis from the history, the clinical tests and the IOPA.',
    hi: 'Pehle diagnosis, phir treatment. History, cold test, percussion aur IOPA, teeno dekho.',
    src: 'AAE',
  },
};
