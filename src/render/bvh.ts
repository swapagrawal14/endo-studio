import * as THREE from 'three';
import { acceleratedRaycast, computeBoundsTree, disposeBoundsTree } from 'three-mesh-bvh';

// three-mesh-bvh: fast raycasts for bur and explorer hit tests on the carved tooth
(THREE.BufferGeometry.prototype as any).computeBoundsTree = computeBoundsTree;
(THREE.BufferGeometry.prototype as any).disposeBoundsTree = disposeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;

export function bvh(g: THREE.BufferGeometry) {
  (g as any).computeBoundsTree?.();
}
