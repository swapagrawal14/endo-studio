import type { StepDef } from '../../../../core/types';
import { PulpScene } from '../../Scene';
import { createElement } from 'react';
import { Panel } from './Panel';

export const step: StepDef = {
  id: 'pt-hemo',
  title: 'Haemostasis',
  goal: 'Control the bleeding and judge the remaining pulp',
  icon: 'bloodtype',
  weight: 20,
  focus: { enamel: 'solid', pulp: 'hidden', canals: 'highlight', gingiva: 'hidden', bone: 'hidden', dam: 'hidden', camera: 'cutaway', cutaway: true },
  Panel,
  Scene: () => createElement(PulpScene, { phase: 'hemo' }),
  note: {
    en: 'Haemostasis is the diagnostic test: bleeding that stops in a few minutes means healthy pulp; bleeding that will not stop means go deeper.',
    hi: 'Bleeding ruk gayi toh pulp healthy. Nahi ruki toh aage ka procedure.',
    src: 'AAPD',
  },
};
