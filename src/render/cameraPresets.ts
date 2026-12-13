import type { CameraPreset, ToothSpec } from '../core/types';
import { crownUp } from './frame';

/** [position, target] in world mm for each preset. */
export function cameraFor(p: CameraPreset, spec: ToothSpec, aspect: number): [number[], number[]] {
  const L = spec.crown.v.length;
  const up = crownUp(spec);
  const far = aspect < 0.8 ? 1.45 : 1; // pull back on tall phones
  const crownMid = up * L * 0.45;
  switch (p) {
    case 'occlusal':
      return [[6, up * (L + 30 * far), 20 * far], [0, up * L * 0.62, 0]];
    case 'lingual':
      return [[8, up * (L + 16 * far), -28 * far], [0, crownMid, 0]];
    case 'buccal':
      return [[0, up * -2, 50 * far], [0, up * -3, 0]];
    case 'cutaway':
      return [[3, up * -1, 56 * far], [0, up * -4.5, 0]];
    case 'apical':
      return [[16, up * -30, 30 * far], [0, up * -8, 0]];
    case 'dam':
      return [[24, up * (L + 26 * far), 32 * far], [0, up * L * 0.2, 0]];
    case 'hero':
    default:
      return [[30, up * 12, 52 * far], [0, up * -3, 0]];
  }
}
