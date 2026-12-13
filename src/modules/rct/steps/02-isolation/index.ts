import type { StepDef } from '../../../../core/types';
import { Panel } from './Panel';
import { Scene } from './Scene';

export const step: StepDef = {
  id: 'isolation',
  title: 'Isolation',
  goal: 'Place the rubber dam with the right clamp',
  icon: 'shield',
  weight: 6,
  focus: { enamel: 'solid', pulp: 'hidden', canals: 'hidden', gingiva: 'solid', bone: 'hidden', dam: 'hidden', camera: 'dam' },
  Panel,
  Scene,
  note: {
    en: 'Rubber dam isolation is mandatory in endodontics: asepsis, a dry field and a protected airway. Tie floss to the clamp.',
    hi: 'Rubber dam ke bina RCT nahi. Clamp pe floss zaroor baandho, taaki gale mein na jaaye.',
    src: 'RUBBERDAM',
  },
};
