import type { StepDef } from '../../../../core/types';
import { Panel } from './Panel';
import { Scene } from './Scene';

export const step: StepDef = {
  id: 'obturation',
  title: 'Obturation',
  goal: 'Seal the canals: lateral condensation or warm vertical',
  icon: 'local_fire_department',
  weight: 10,
  // selective realism: the filled canals glow, enamel and bone are glass
  focus: { enamel: 'ghost', pulp: 'hidden', canals: 'highlight', gingiva: 'hidden', bone: 'ghost', dam: 'hidden', camera: 'cutaway' },
  Panel,
  Scene,
  note: {
    en: 'Coat the walls with sealer and compact gutta-percha to a dense fill 0-2 mm short of the radiographic apex, with no voids.',
    hi: 'Voids nahi chahiye. Apex ke bahar GP gaya to overfill, 2 mm se zyada chhota to underfill.',
    src: 'GROSSMAN',
  },
};
