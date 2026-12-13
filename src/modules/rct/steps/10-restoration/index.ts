import type { StepDef } from '../../../../core/types';
import { Panel } from './Panel';

export const step: StepDef = {
  id: 'restoration',
  title: 'Restore',
  goal: 'Seal the access, plan the final restoration, take the post-op',
  icon: 'healing',
  weight: 8,
  focus: { enamel: 'solid', pulp: 'hidden', canals: 'highlight', gingiva: 'solid', bone: 'ghost', dam: 'hidden', camera: 'hero' },
  Panel,
  note: {
    en: 'A good coronal seal matters as much as the root filling. Posterior teeth need cuspal coverage.',
    hi: 'Coronal seal bhi utna hi zaroori hai. Molar pe crown ya onlay plan karo.',
    src: 'COHEN',
  },
};
