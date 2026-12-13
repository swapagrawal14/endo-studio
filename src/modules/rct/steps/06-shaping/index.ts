import type { StepDef } from '../../../../core/types';
import { Panel } from './Panel';
import { Scene } from './Scene';

export const step: StepDef = {
  id: 'shaping',
  title: 'Shaping',
  goal: 'Shape every canal: hand step-back, crown-down or rotary',
  icon: 'build',
  weight: 14,
  focus: { enamel: 'ghost', pulp: 'hidden', canals: 'highlight', gingiva: 'hidden', bone: 'hidden', dam: 'hidden', camera: 'cutaway', instrument: 'kfile' },
  Panel,
  Scene,
  note: {
    en: 'Enlarge in sequence without skipping sizes, recapitulate, and irrigate between every file.',
    hi: 'Size skip mat karo. Har file ke baad recapitulation aur irrigation.',
    src: 'GROSSMAN',
  },
};
