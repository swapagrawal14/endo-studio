import type { StepDef } from '../../../../core/types';
import { PulpScene } from '../../Scene';
import { createElement } from 'react';
import { Panel } from './Panel';

export const step: StepDef = {
  id: 'pt-prep',
  title: 'Caries & pulp',
  goal: 'Remove caries and the pulp tissue the procedure calls for',
  icon: 'content_cut',
  weight: 20,
  focus: { enamel: 'solid', pulp: 'highlight', canals: 'ghost', gingiva: 'hidden', bone: 'hidden', dam: 'hidden', camera: 'cutaway', cutaway: true },
  Panel,
  Scene: () => createElement(PulpScene, { phase: 'prep' }),
  note: {
    en: 'Remove only what the procedure needs: caries at the periphery, the coronal pulp to the orifices, or 1-3 mm under a traumatic exposure.',
    hi: 'Utna hi nikalo jitna procedure maange: periphery ki caries, orifice tak coronal pulp, ya exposure ke neeche 1-3 mm.',
    src: 'AAPD',
  },
};
