import type { StepDef } from '../../../../core/types';
import { Panel } from './Panel';
import { Scene } from './Scene';

export const step: StepDef = {
  id: 'conefit',
  title: 'Cone fit',
  goal: 'Dry with paper points, fit the master cone with tug-back',
  icon: 'check_circle',
  weight: 7,
  // selective realism: the canal being dried / fitted glows, the rest of the tooth is glass
  focus: { enamel: 'ghost', pulp: 'hidden', canals: 'solid', gingiva: 'hidden', bone: 'ghost', dam: 'hidden', camera: 'cutaway' },
  Panel,
  Scene,
  note: {
    en: 'Dry the canal with paper points, then fit a master cone to WL with tug-back and confirm on a radiograph.',
    hi: 'Paper point sukha aaye tab tak sukhao. Master cone WL tak jaaye aur tug-back mile.',
    src: 'GROSSMAN',
  },
};
