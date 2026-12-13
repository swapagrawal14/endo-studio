import type { ProcedureModule } from '../core/types';
import { rct } from './rct';
import { bleaching, cavityPrep, composite, mta } from './planned';
import { pulpTherapy } from './pulp-therapy';

/** Every procedure module. Add a module folder and list it here. */
export const MODULES: ProcedureModule[] = [rct, cavityPrep, composite, pulpTherapy, mta, bleaching];

export function getModule(id: string): ProcedureModule {
  return MODULES.find((m) => m.id === id) ?? rct;
}
