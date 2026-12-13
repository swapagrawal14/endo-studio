import type { StepDef } from '../../../../core/types';
import { Panel } from './Panel';

export const step: StepDef = {
  id: 'restoration',
  title: 'Restore',
  goal: 'Seal the orifices and the access, plan cuspal coverage, take the final IOPA',
  icon: 'healing',
  weight: 8,
  focus: { enamel: 'solid', pulp: 'hidden', canals: 'highlight', gingiva: 'solid', bone: 'ghost', dam: 'hidden', camera: 'hero' },
  Panel,
  note: {
    en: 'A good coronal seal matters as much as the root filling. Remove GP to or just below the orifices, place a barrier and a core, and plan a crown or onlay for posterior teeth.',
    hi: 'Coronal seal bhi utna hi zaroori hai. GP orifice tak hatao, barrier aur core lagao, molar pe crown ya onlay plan karo.',
    src: 'COHEN',
  },
};
