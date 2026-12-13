/** Builds radiograph overlays (files, cones, filling, restoration) from the procedure state. */
import type { ProcedureState } from '../../core/types';
import type { XrayOverlay } from '../../render/xray';

export function obturationOverlay(proc: ProcedureState, withRestoration = false): XrayOverlay {
  const fills: NonNullable<XrayOverlay['fills']> = [];
  for (const [id, c] of Object.entries(proc.canals.canals)) {
    if (c.obturation) fills.push({ canalId: id, lengthMm: c.obturation.lengthMm, voids: c.obturation.voids, overfillMm: c.obturation.overfillMm, density: c.obturation.density, puffMm: c.obturation.sealerPuff ? 0.8 : 0 });
  }
  const r = proc.restoration.choice;
  const restoration = !withRestoration || !r ? null : r === 'temporaryOnly' ? 'temporary' : r === 'amalgamCore' ? 'amalgam' : 'composite';
  return { fills, restoration, progress: proc.canals.canals };
}
