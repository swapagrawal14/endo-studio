/** Camera framing for the lesion: down the bur, or from the side. */
import type { V3 } from '../../core/types';
import { localToWorld } from '../../render/frame';
import type { PrepField } from './field';

export type CavityView = 'bur' | 'side';

export function frameLesion(f: PrepField, view: CavityView) {
  const cam = (window as any).__endoCamera;
  if (!cam) return;
  const spec = f.model.spec;
  const P = f.ideal.lesion.P;
  const d = f.ideal.burDir;
  let dir: V3;
  if (view === 'bur') {
    // look down the bur, tilted a little so the walls read in 3D
    const tilt: V3 = Math.abs(d[2]) > 0.5 ? [0.25, 0.35, 0] : [0.25, 0, 0.45];
    dir = [-d[0] + tilt[0], -d[1] + tilt[1], -d[2] + tilt[2]];
  } else {
    dir = Math.abs(d[2]) > 0.5 ? [0.15, 1, 0.25] : Math.abs(d[1]) > 0.5 ? [0.9, -d[1] * 0.3, 0.5] : [0, 0.4, 1];
  }
  const l = Math.hypot(dir[0], dir[1], dir[2]) || 1;
  const dist = 26;
  const eye: V3 = [P[0] + (dir[0] / l) * dist, P[1] + (dir[1] / l) * dist, P[2] + (dir[2] / l) * dist];
  const we = localToWorld(spec, eye), wt = localToWorld(spec, P);
  cam.setLookAt(we.x, we.y, we.z, wt.x, wt.y, wt.z, true);
}
