import type { StepDef } from '../../../../core/types';
import { Panel } from './Panel';
import { Scene } from './Scene';

export const step: StepDef = {
  id: 'irrigation',
  title: 'Irrigation',
  goal: 'Irrigate in the right order, volume and depth',
  icon: 'water_drop',
  weight: 10,
  focus: { enamel: 'ghost', pulp: 'hidden', canals: 'highlight', gingiva: 'hidden', bone: 'hidden', dam: 'hidden', camera: 'cutaway', instrument: 'syringe' },
  Panel,
  Scene,
  note: {
    en: 'NaOCl throughout, 17% EDTA for about a minute, then saline and an optional 2% CHX rinse. Needle 1-2 mm short of WL, never bound.',
    hi: 'NaOCl aur CHX ko seedha mat milao, beech mein saline. Needle canal mein phansni nahi chahiye.',
    src: 'COHEN',
  },
};
