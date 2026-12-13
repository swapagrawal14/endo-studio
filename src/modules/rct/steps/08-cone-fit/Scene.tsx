import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useApp } from '../../../../core/store';
import type { V3 } from '../../../../core/types';
import { getSession } from '../../../../anatomy/session';
import type { CanalModel } from '../../../../anatomy/toothModel';
import { instrumentPath } from '../../../../render/xray';
import { shankAlong } from '../../../../render/Instruments';
import { materials } from '../../../../render/materials';
import { useConeFit } from './live';

/** Standard gutta-percha cones are ~28 mm long; paper points ~28 mm. */
const CONE_LEN = 28;

/** Path along the canal for something inserted to `len`, `total` mm long overall, optionally buckled. */
export function conePath(cm: CanalModel, len: number, total = CONE_LEN, buckleMm = 0): V3[] {
  const s = getSession(useApp.getState().proc.case.fdi, useApp.getState().proc.case.variantId);
  const pts = instrumentPath(s, cm, len, Math.max(1, total - len));
  if (!buckleMm) return pts;
  // kink sideways a few mm coronal to where the cone caught
  const n = pts.length;
  const out: V3[] = [pts[n - 1]];
  let d = 0;
  for (let i = n - 2; i >= 0; i--) {
    const a = pts[i], b = pts[i + 1];
    d += Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    const k = d > 0.8 && d < 4.5 ? Math.sin((Math.PI * (d - 0.8)) / 3.7) : 0;
    out.unshift([a[0] + buckleMm * k, a[1] + buckleMm * 0.4 * k, a[2]]);
  }
  return out;
}

const paperMat = (wet: number) => new THREE.MeshStandardMaterial({
  color: wet > 1.5 ? new THREE.Color('#d8424a') : new THREE.Color().setRGB(1, 1 - wet * 0.12, 1 - wet * 0.42),
  roughness: 0.95,
});

/** A round, tapered body following a canal path (tip = last point). */
export function Along({ path, d0, taper, material, renderOrder = 6 }: { path: V3[]; d0: number; taper: number; material: THREE.Material; renderOrder?: number }) {
  const geo = useMemo(() => shankAlong(path, d0, taper, 18, 0, 140), [path, d0, taper]);
  useEffect(() => () => geo.dispose(), [geo]);
  return <mesh geometry={geo} material={material} renderOrder={renderOrder} />;
}

export function Scene() {
  const fdi = useApp((s) => s.proc.case.fdi);
  const variantId = useApp((s) => s.proc.case.variantId);
  const active = useApp((s) => s.activeCanal);
  const canals = useConeFit((s) => s.canals);
  const show = useConeFit((s) => s.show);
  const { model } = getSession(fdi, variantId);
  const M = materials();
  const wl = useApp((s) => s.proc.canals.canals);

  const seated = useMemo(() => model.canals.flatMap((cm) => {
    const l = canals[cm.spec.id];
    if (!l?.seat || !l.choice) return [];
    return [{
      key: `${cm.spec.id}:${l.seat.tipLen}:${l.choice.size}:${l.choice.taper}:${l.seat.buckled}`,
      path: conePath(cm, l.seat.tipLen, CONE_LEN, l.seat.buckled ? 0.9 : 0),
      d0: l.choice.size / 100 + l.choice.taper * l.choice.trimMm,
      taper: l.choice.taper,
    }];
  }), [model, canals]);

  // paper point: slides in, pauses, comes back out
  const pp = useRef<THREE.Group>(null);
  const [ppVisible, setPPVisible] = useState(false);
  useEffect(() => { if (show?.kind === 'paper') setPPVisible(true); }, [show]);
  const activeModel = model.canals.find((c) => c.spec.id === active) ?? model.canals[0];
  const ppPath = useMemo(() => {
    const L = wl[activeModel.spec.id]?.wl ?? activeModel.apexLen - 0.75;
    return conePath(activeModel, L, 28);
  }, [activeModel, wl]);
  const ppMat = useMemo(() => paperMat(show?.kind === 'paper' ? show.wet : 0), [show]);
  useFrame(() => {
    if (!pp.current || show?.kind !== 'paper') return;
    const t = (Date.now() - show.at) / 1000;
    // in (0-0.35 s), hold, out (0.9-1.3 s)
    const out = t < 0.35 ? 1 - t / 0.35 : t < 0.9 ? 0 : Math.min(1, (t - 0.9) / 0.4);
    const dir = activeModel.ref.map((r, i) => r - activeModel.spec.path[0][i]);
    const dl = Math.hypot(dir[0], dir[1], dir[2]) || 1;
    pp.current.position.set((dir[0] / dl) * out * 14, (dir[1] / dl) * out * 14, (dir[2] / dl) * out * 14);
    if (t > 1.35 && ppVisible) setPPVisible(false);
  });

  return (
    <group>
      {seated.map((c) => <Along key={c.key} path={c.path} d0={c.d0} taper={c.taper} material={M.gp} />)}
      {ppVisible && (
        <group ref={pp}>
          <Along path={ppPath} d0={0.25} taper={0.02} material={ppMat} renderOrder={7} />
        </group>
      )}
    </group>
  );
}
