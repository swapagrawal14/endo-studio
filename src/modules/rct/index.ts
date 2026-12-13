import type { ProcedureModule } from '../../core/types';
import { step as caseStep } from './steps/01-case';
import { step as isolation } from './steps/02-isolation';
import { step as access } from './steps/03-access';
import { step as canals } from './steps/04-canal-location';
import { step as wl } from './steps/05-working-length';
import { step as shaping } from './steps/06-shaping';
import { step as irrigation } from './steps/07-irrigation';
import { step as conefit } from './steps/08-cone-fit';
import { step as obturation } from './steps/09-obturation';
import { step as restoration } from './steps/10-restoration';

export const rct: ProcedureModule = {
  id: 'rct',
  title: 'Root canal treatment',
  subtitle: 'Any permanent tooth, from diagnosis to the post-op radiograph',
  status: 'ready',
  icon: 'dentistry',
  steps: [caseStep, isolation, access, canals, wl, shaping, irrigation, conefit, obturation, restoration],
};
