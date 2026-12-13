import type { StepDef } from '../../../../core/types';
import { PulpScene } from '../../Scene';
import { createElement } from 'react';
import { Panel } from './Panel';

export const step: StepDef = {
  id: 'pt-case',
  title: 'Case',
  goal: 'Diagnose the pulp and choose the AAPD procedure',
  icon: 'lab_profile',
  weight: 15,
  focus: { enamel: 'solid', pulp: 'ghost', canals: 'ghost', gingiva: 'solid', bone: 'ghost', dam: 'hidden', camera: 'hero' },
  Panel,
  Scene: () => createElement(PulpScene, { phase: 'case' }),
  note: {
    en: 'Pulp status decides the treatment: vital and healthy enough to keep, inflamed beyond repair, or necrotic. History, clinical signs and the radiograph together.',
    hi: 'Pulp ki halat se treatment decide hota hai. History, signs aur IOPA teeno dekho.',
    src: 'AAPD',
  },
};
