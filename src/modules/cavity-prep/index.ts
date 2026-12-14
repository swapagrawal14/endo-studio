import type { ProcedureModule } from '../../core/types';
import { step as design } from './steps/01-case';
import { step as prep } from './steps/02-prep';
import { CavityReport } from './Report';
import { MODULE_ID } from './state';
import { CavityTopBarLabel } from './TopBarLabel';

export const cavityPrep: ProcedureModule = {
  id: MODULE_ID,
  title: 'Cavity preparation',
  subtitle: "G.V. Black Class I-V on the voxel tooth, amalgam or composite",
  status: 'ready',
  icon: 'construction',
  steps: [design, prep],
  ReportXray: CavityReport,
  TopBarLabel: CavityTopBarLabel,
};
