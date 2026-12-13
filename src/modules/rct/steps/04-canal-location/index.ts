import type { StepDef } from '../../../../core/types';
import { Panel } from './Panel';
import { Scene } from './Scene';

export const step: StepDef = {
  id: 'canals',
  title: 'Canals',
  goal: 'Find every orifice with the DG 16, then scout with a #10 K-file',
  icon: 'search',
  weight: 12,
  focus: { enamel: 'solid', pulp: 'solid', canals: 'hidden', gingiva: 'hidden', bone: 'hidden', dam: 'solid', camera: 'occlusal' },
  Panel,
  Scene,
  note: {
    en: 'Orifices lie at the junction of the floor and the walls, at the ends of the dark developmental fusion lines (Krasner & Rankow).',
    hi: 'Floor ka dark map follow karo. Orifices hamesha floor aur wall ke junction pe milte hain.',
    src: 'KRASNER',
  },
};
