/** Turn a prepared field into the plain context the preparation grader needs. */
import { CAVITY } from '../../data/cavityPrep';
import type { CavityCase } from '../../data/cavityCases';
import type { PrepField } from './field';
import type { PrepContext } from './steps/02-prep/grade';
import type { BurId } from './burs';

export function prepContext(f: PrepField, c: CavityCase, bursUsed: BurId[], neighbourMm3: number): PrepContext {
  const I = f.ideal;
  const molar = f.model.spec.cls.endsWith('Molar');
  return {
    cls: c.cls,
    kind: c.kind,
    material: f.material,
    idealRdt: f.idealRdt,
    isthmus: I.isthmus ? { ideal: I.isthmus.ideal, limit: I.isthmus.limit } : null,
    ridgeMin: molar ? CAVITY.marginalRidgeMolarMm.v : CAVITY.marginalRidgePremolarMm.v,
    idealGingival: I.box && I.contact ? I.contact.zMin - I.box.seatZ : null,
    bevel: I.bevel ? I.bevel.range : null,
    bursUsed,
    neighbourMm3,
  };
}
