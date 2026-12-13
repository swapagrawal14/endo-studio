import type { StepDef } from '../../../../core/types';
import { Panel } from './Panel';

export const step: StepDef = {
  id: 'conefit',
  title: 'Cone fit',
  goal: 'Dry with paper points, fit the master cone with tug-back',
  icon: 'check_circle',
  weight: 7,
  focus: { enamel: 'ghost', pulp: 'hidden', canals: 'highlight', gingiva: 'hidden', bone: 'ghost', dam: 'hidden', camera: 'cutaway' },
  Panel,
  note: {
    en: 'Dry the canal with paper points, then fit a master cone to WL with tug-back and confirm on a radiograph.',
    hi: 'Paper point sukha aaye tab tak sukhao. Master cone WL tak jaaye aur tug-back mile.',
    src: 'GROSSMAN',
  },
};
