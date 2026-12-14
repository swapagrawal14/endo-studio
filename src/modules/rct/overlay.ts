/** Builds radiograph overlays (files, cones, filling, restoration) from the procedure state. */
import type { ProcedureState } from '../../core/types';
import type { XrayOverlay } from '../../render/xray';

export function obturationOverlay(proc: ProcedureState, withRestoration = false): XrayOverlay {
  const fills: NonNullable<XrayOverlay['fills']> = [];
  const barriers: NonNullable<XrayOverlay['barriers']> = [];
  for (const [id, c] of Object.entries(proc.canals.canals)) {
    if (!c.obturation) continue;
    // after step 10 the gutta-percha starts below the orifice and a barrier sits above it
    const cut = withRestoration && c.obturation.fromMm !== undefined ? proc.restoration.gpCutBelowOrificeMm ?? 0 : 0;
    const from = c.obturation.fromMm !== undefined ? c.obturation.fromMm + cut : undefined;
    fills.push({ canalId: id, lengthMm: c.obturation.lengthMm, voids: c.obturation.voids, overfillMm: c.obturation.overfillMm, density: c.obturation.density, puffMm: c.obturation.sealerPuff ? 0.8 : 0, fromMm: from });
    const m = proc.restoration.barrierMaterial;
    if (withRestoration && cut > 0 && c.obturation.fromMm !== undefined && m && m !== 'none') barriers.push({ canalId: id, fromMm: c.obturation.fromMm, toMm: c.obturation.fromMm + cut, material: m });
  }
  const r = proc.restoration.choice;
  const restoration = !withRestoration || !r ? null : r === 'temporaryOnly' ? 'temporary' : r === 'amalgamCore' ? 'amalgam' : 'composite';
  const coreToFloor = withRestoration && proc.restoration.seal === 'definitive';
  return { fills, barriers, restoration, coreToFloor, progress: proc.canals.canals, cariesRemoved: true };
}
