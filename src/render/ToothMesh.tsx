import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useApp } from '../core/store';
import type { LayerMode } from '../core/types';
import { getSession, onRemesh } from '../anatomy/session';
import type { ChunkMesh } from '../anatomy/voxel';
import { materials, clipPlane } from './materials';
import { bvh } from './bvh';
import { sceneRefs } from './refs';

function toGeometry(c: ChunkMesh) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(c.positions, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(c.normals, 3));
  g.setAttribute('color', new THREE.BufferAttribute(c.colors, 3));
  g.computeBoundingSphere();
  bvh(g);
  return g;
}

/** The carvable tooth: one mesh per voxel chunk, remeshed in place as the bur cuts. */
export function ToothMesh({ mode }: { mode: LayerMode }) {
  const fdi = useApp((s) => s.proc.case.fdi);
  const variantId = useApp((s) => s.proc.case.variantId);
  const cutaway = useApp((s) => s.view.cutaway);
  const group = useRef<THREE.Group>(null);
  const meshes = useRef(new Map<string, { m: THREE.Mesh; cap: THREE.Mesh }>());
  const session = useMemo(() => getSession(fdi, variantId), [fdi, variantId]);
  const M = materials();
  const modeRef = useRef({ mode, cutaway });
  modeRef.current = { mode, cutaway };
  const style = (m: THREE.Mesh, cap: THREE.Mesh) => {
    const { mode: md, cutaway: cw } = modeRef.current;
    m.material = md === 'ghost' ? M.toothGhost : M.tooth;
    m.visible = md !== 'hidden';
    m.renderOrder = md === 'ghost' ? 5 : 0;
    cap.visible = cw && md !== 'hidden' && md !== 'ghost';
  };

  useEffect(() => {
    const g = group.current!;
    sceneRefs.tooth = g;
    const map = meshes.current;
    const put = (c: ChunkMesh) => {
      const old = map.get(c.key);
      const geo = toGeometry(c);
      if (old) {
        old.m.geometry.dispose();
        old.m.geometry = geo;
        old.cap.geometry = geo;
      } else {
        const m = new THREE.Mesh(geo, M.tooth);
        m.userData.tooth = true;
        const cap = new THREE.Mesh(geo, M.toothCap);
        cap.raycast = () => {};
        g.add(m, cap);
        map.set(c.key, { m, cap });
        style(m, cap);
      }
    };
    for (const c of session.grid.meshAll()) put(c);
    const off = onRemesh((updated, removed) => {
      if (removed[0] === '*') {
        for (const { m, cap } of map.values()) { g.remove(m, cap); m.geometry.dispose(); }
        map.clear();
      } else {
        for (const k of removed) {
          const o = map.get(k);
          if (o) { g.remove(o.m, o.cap); o.m.geometry.dispose(); map.delete(k); }
        }
      }
      for (const c of updated) put(c);
    });
    return () => {
      off();
      for (const { m, cap } of map.values()) { g.remove(m, cap); m.geometry.dispose(); }
      map.clear();
      if (sceneRefs.tooth === g) sceneRefs.tooth = null;
    };
  }, [session]);

  useEffect(() => {
    const planes = cutaway ? [clipPlane] : [];
    M.tooth.clippingPlanes = planes;
    M.toothGhost.clippingPlanes = planes;
    M.toothCap.clippingPlanes = planes;
    for (const { m, cap } of meshes.current.values()) style(m, cap);
  });

  return <group ref={group} />;
}
