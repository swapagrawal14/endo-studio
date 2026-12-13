import type { StepDef } from '../../../../core/types';
import { PulpScene } from '../../Scene';
import { createElement } from 'react';
import { Panel } from './Panel';

export const step: StepDef = {
  id: 'pt-material',
  title: 'Material',
  goal: 'Choose and place the capping material, medicament or paste',
  icon: 'science',
  weight: 20,
  focus: { enamel: 'ghost', pulp: 'highlight', canals: 'highlight', gingiva: 'hidden', bone: 'hidden', dam: 'hidden', camera: 'cutaway', cutaway: true },
  Panel,
  Scene: () => createElement(PulpScene, { phase: 'material' }),
  note: {
    en: 'MTA and other calcium-silicate cements give the best bridges and pulpotomy success; resorbable pastes only in primary canals.',
    hi: 'MTA ya Biodentine sabse achha. Primary canals mein sirf resorbable paste.',
    src: 'AAPD',
  },
};
