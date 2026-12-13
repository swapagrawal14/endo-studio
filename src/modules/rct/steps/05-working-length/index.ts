import type { StepDef } from '../../../../core/types';
import { Panel } from './Panel';
import { Scene } from './Scene';

export const step: StepDef = {
  id: 'wl',
  title: 'Length',
  goal: 'Set the working length with the apex locator and an IOPA',
  icon: 'straighten',
  weight: 12,
  focus: { enamel: 'ghost', pulp: 'hidden', canals: 'highlight', gingiva: 'hidden', bone: 'ghost', dam: 'hidden', camera: 'cutaway', cutaway: false },
  Panel,
  Scene,
  note: {
    en: 'Working length ends 0.5-1 mm short of the radiographic apex. Confirm with the apex locator and a radiograph.',
    hi: 'Apex se 0.5-1 mm pehle rukna hai. Apex locator aur IOPA dono se confirm karo.',
    src: 'GROSSMAN',
  },
};
