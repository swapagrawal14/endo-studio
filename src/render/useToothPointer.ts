import { useEffect, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { V3 } from '../core/types';
import { sceneRefs } from './refs';

const _ray = new THREE.Raycaster();
const _inv = new THREE.Matrix4();

/** Raycast the carved tooth at a pointer position; returns the hit in tooth-local mm. */
export function useToothRaycast() {
  const camera = useThree((s) => s.camera);
  return (ndc: THREE.Vector2): V3 | null => {
    const tooth = sceneRefs.tooth, frame = sceneRefs.toothFrame;
    if (!tooth || !frame) return null;
    _ray.setFromCamera(ndc, camera);
    (_ray as any).firstHitOnly = true;
    const hits = _ray.intersectObjects(tooth.children.filter((c) => (c as any).userData.tooth), false);
    if (!hits.length) return null;
    _inv.copy(frame.matrixWorld).invert();
    const p = hits[0].point.clone().applyMatrix4(_inv);
    return [p.x, p.y, p.z];
  };
}

/**
 * Tap / hover on the tooth. A tap is a press and release that barely moves (so orbiting the view
 * by dragging never counts as a tap).
 */
export function useToothTap(onTap: (p: V3) => void, onHover?: (p: V3 | null) => void) {
  const gl = useThree((s) => s.gl);
  const cast = useToothRaycast();
  const st = useRef({ x: 0, y: 0, t: 0 });
  const cb = useRef({ onTap, onHover });
  cb.current = { onTap, onHover };
  useEffect(() => {
    const el = gl.domElement;
    const ndc = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      return new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    };
    const down = (e: PointerEvent) => { st.current = { x: e.clientX, y: e.clientY, t: performance.now() }; };
    const up = (e: PointerEvent) => {
      const moved = Math.hypot(e.clientX - st.current.x, e.clientY - st.current.y);
      if (moved < 8 && performance.now() - st.current.t < 600) {
        const p = cast(ndc(e));
        if (p) cb.current.onTap(p);
      }
    };
    const move = (e: PointerEvent) => { if (cb.current.onHover) cb.current.onHover(cast(ndc(e))); };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointermove', move);
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointermove', move);
    };
  }, [gl]);
}
