/** Tooth-local (mm; +z occlusal, +x mesial, +y buccal) to world (y up, buccal towards the viewer). */
import * as THREE from 'three';
import type { ToothSpec, V3 } from '../core/types';

export function toothMatrix(spec: ToothSpec): THREE.Matrix4 {
  const m = spec.side === 'right' ? 1 : -1;
  const up = spec.arch === 'mandibular' ? 1 : -1;
  // columns are the images of local x, y, z
  return new THREE.Matrix4().set(
    m, 0, 0, 0,
    0, 0, up, 0,
    0, 1, 0, 0,
    0, 0, 0, 1,
  );
}

export function localToWorld(spec: ToothSpec, p: V3): THREE.Vector3 {
  return new THREE.Vector3(...p).applyMatrix4(toothMatrix(spec));
}

/** sign of world-y for "towards the crown" */
export function crownUp(spec: ToothSpec) {
  return spec.arch === 'mandibular' ? 1 : -1;
}
