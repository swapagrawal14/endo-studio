import { useMemo } from 'react';
import * as THREE from 'three';
import { useApp } from '../core/store';
import type { LayerMode } from '../core/types';
import { getSession } from '../anatomy/session';
import { polygonize } from '../anatomy/mc';
import { canalRadius } from '../anatomy/canalShape';
import { tubeGeometry } from './tubeGeo';
import { materials, clipPlane } from './materials';

const chamberCache = new Map<string, THREE.BufferGeometry>();

/** Pulp chamber tissue and canals. Canals glow when they are what the step teaches. */
export function Pulp({ pulpMode, canalMode }: { pulpMode: LayerMode; canalMode: LayerMode }) {
  const fdi = useApp((s) => s.proc.case.fdi);
  const variantId = useApp((s) => s.proc.case.variantId);
  const progress = useApp((s) => s.proc.canals);
  const active = useApp((s) => s.activeCanal);
  const cutaway = useApp((s) => s.view.cutaway);
  const { model } = getSession(fdi, variantId);
  const M = materials();

  const chamberGeo = useMemo(() => {
    const key = `${fdi}:${variantId}`;
    let g = chamberCache.get(key);
    if (!g) {
      const ch = model.spec.chamber.v;
      const pad = 1.6;
      const p = polygonize(model.chamber, [-ch.halfMD - pad, -ch.halfBL - pad, ch.floorZ - 1.5], [ch.halfMD + pad, ch.halfBL + pad, ch.roofZ + 2.0], 0.16);
      g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(p.positions, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(p.normals, 3));
      chamberCache.set(key, g);
    }
    return g;
  }, [fdi, variantId, model]);

  const canals = useMemo(() => model.canals.map((c) => {
    const pr = progress.canals[c.spec.id];
    const geo = tubeGeometry(c.tube, (t) => canalRadius(c, t, pr) * (canalMode === 'highlight' ? 1.0 : 1));
    let gp: THREE.BufferGeometry | null = null;
    if (pr?.obturation && pr.wl !== undefined) {
      const tEnd = model.tAtLength(c, pr.obturation.lengthMm);
      gp = tubeGeometry(c.tube, (t) => canalRadius(c, t, pr) * 1.02, 0, Math.min(1.02, tEnd));
    }
    return { c, geo, gp };
  }), [model, progress, canalMode]);

  const planes = cutaway ? [clipPlane] : [];
  M.pulp.clippingPlanes = planes;
  const showChamber = pulpMode !== 'hidden' && !progress.extirpated;
  return (
    <group>
      {showChamber && <mesh geometry={chamberGeo} material={pulpMode === 'highlight' ? M.canalGlow : M.pulp} renderOrder={2} />}
      {canalMode !== 'hidden' && canals.map(({ c, geo, gp }) => {
        const pr = progress.canals[c.spec.id];
        const mat = gp ? M.canalShaped : canalMode === 'highlight' || active === c.spec.id ? M.canalGlow : pr?.shaped ? M.canalShaped : M.pulp;
        return (
          <group key={c.spec.id}>
            <mesh geometry={geo} material={mat} renderOrder={3} visible={!gp} />
            {gp && <mesh geometry={gp} material={M.gp} renderOrder={4} />}
          </group>
        );
      })}
    </group>
  );
}
