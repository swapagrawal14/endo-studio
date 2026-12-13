import type { StepDef } from '../../../../core/types';
import { PulpScene } from '../../Scene';
import { createElement } from 'react';
import { Panel } from './Panel';

export const step: StepDef = {
  id: 'pt-iso',
  title: 'Isolation',
  goal: 'Anaesthetise, place the rubber dam, disinfect',
  icon: 'shield',
  weight: 10,
  focus: { enamel: 'solid', pulp: 'hidden', canals: 'hidden', gingiva: 'solid', bone: 'hidden', dam: 'solid', camera: 'dam' },
  Panel,
  Scene: () => createElement(PulpScene, { phase: 'case' }),
  note: {
    en: 'Every pulp therapy procedure is done under rubber dam; contamination of the pulp wound lowers success.',
    hi: 'Har pulp therapy rubber dam ke under. Saliva lagi toh success kam.',
    src: 'AAPD',
  },
};
