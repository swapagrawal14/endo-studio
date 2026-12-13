import type { StepDef } from '../../../../core/types';
import { Panel } from './Panel';

export const step: StepDef = {
  id: 'cavity-case',
  title: 'Case & design',
  goal: 'Classify the lesion and choose the restorative material',
  icon: 'lab_profile',
  weight: 20,
  focus: { enamel: 'solid', pulp: 'hidden', canals: 'hidden', gingiva: 'ghost', bone: 'hidden', dam: 'hidden', camera: 'hero' },
  Panel,
  note: {
    en: "G.V. Black's classes follow where the caries starts. The material then decides the design: amalgam needs depth, convergent walls and butt-joint margins; composite is bonded, so the caries alone sets the outline.",
    hi: 'Class lesion ki jagah se decide hoti hai. Amalgam ko depth aur retention chahiye; composite bond hota hai, isliye cavity sirf caries jitni.',
    src: 'STURDEVANT',
    loc: 'Classification of tooth preparations',
  },
};
