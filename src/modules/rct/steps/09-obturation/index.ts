import type { StepDef } from '../../../../core/types';
import { Panel } from './Panel';

export const step: StepDef = {
  id: 'obturation',
  title: 'Obturation',
  goal: 'Seal the canals: lateral condensation or warm vertical',
  icon: 'local_fire_department',
  weight: 10,
  focus: { enamel: 'ghost', pulp: 'hidden', canals: 'highlight', gingiva: 'hidden', bone: 'ghost', dam: 'hidden', camera: 'cutaway' },
  Panel,
  note: {
    en: 'Coat the walls with sealer and compact gutta-percha to a dense fill 0-2 mm short of the radiographic apex, with no voids.',
    hi: 'Voids nahi chahiye. Apex ke bahar GP gaya to overfill, 2 mm se zyada chhota to underfill.',
    src: 'GROSSMAN',
  },
};
