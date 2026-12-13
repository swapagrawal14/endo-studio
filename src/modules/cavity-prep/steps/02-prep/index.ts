import type { StepDef } from '../../../../core/types';
import { Panel } from './Panel';
import { Scene } from './Scene';

export const step: StepDef = {
  id: 'cavity-prep',
  title: 'Preparation',
  goal: 'Cut the preparation with the airotor',
  icon: 'construction',
  weight: 80,
  focus: { enamel: 'solid', pulp: 'hidden', canals: 'hidden', gingiva: 'ghost', bone: 'hidden', dam: 'hidden', camera: 'occlusal', guide: true },
  Panel,
  Scene,
  note: {
    en: 'Outline form first, then depth: just inside the DEJ for amalgam, as deep as the caries for composite. Remove all soft caries, keep the marginal ridges, and stay clear of the pulp and the adjacent tooth.',
    hi: 'Pehle outline, phir depth: amalgam ke liye DEJ ke thoda andar. Saari soft caries nikalo, marginal ridge bachao, pulp aur bagal wale daant se door raho.',
    src: 'STURDEVANT',
    loc: 'Fundamentals of tooth preparation',
  },
};
