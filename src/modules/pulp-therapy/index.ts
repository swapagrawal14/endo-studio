import type { ProcedureModule } from '../../core/types';
import '../../data/pulpTeeth';
import { step as caseStep } from './steps/01-case';
import { step as isolation } from './steps/02-isolation';
import { step as prep } from './steps/03-prep';
import { step as hemo } from './steps/04-hemostasis';
import { step as material } from './steps/05-material';
import { step as restore } from './steps/06-restore';
import { PulpReportXray } from './PulpXray';

export const pulpTherapy: ProcedureModule = {
  id: 'pulp-therapy',
  title: 'Pulp therapy',
  subtitle: 'Indirect and direct pulp cap, pulpotomy, pulpectomy, apexogenesis and apexification',
  status: 'ready',
  icon: 'child_care',
  steps: [caseStep, isolation, prep, hemo, material, restore],
  ReportXray: PulpReportXray,
};
