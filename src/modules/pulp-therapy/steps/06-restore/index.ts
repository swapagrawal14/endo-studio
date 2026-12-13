import type { StepDef } from '../../../../core/types';
import { PulpScene } from '../../Scene';
import { createElement } from 'react';
import { Panel } from './Panel';

export const step: StepDef = {
  id: 'pt-restore',
  title: 'Restore & recall',
  goal: 'Seal the tooth and plan the review',
  icon: 'build',
  weight: 15,
  focus: { enamel: 'solid', pulp: 'ghost', canals: 'ghost', gingiva: 'solid', bone: 'ghost', dam: 'hidden', camera: 'hero' },
  Panel,
  Scene: () => createElement(PulpScene, { phase: 'restore' }),
  note: {
    en: 'The coronal seal decides long-term success. A primary molar after pulpotomy or pulpectomy gets a stainless steel crown.',
    hi: 'Seal achha toh treatment tikega. Primary molar ko stainless steel crown.',
    src: 'AAPD',
  },
};
