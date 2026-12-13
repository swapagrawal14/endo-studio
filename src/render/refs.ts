import type * as THREE from 'three';
/** Shared scene handles so step scenes can raycast the tooth without prop-drilling. */
export const sceneRefs: { tooth: THREE.Group | null; toothFrame: THREE.Group | null } = { tooth: null, toothFrame: null };
