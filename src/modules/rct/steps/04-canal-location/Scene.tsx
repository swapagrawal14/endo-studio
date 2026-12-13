import { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { useApp } from '../../../../core/store';
import type { V3 } from '../../../../core/types';
import { getSession } from '../../../../anatomy/session';
import { Explorer, FileAlong, alignZ } from '../../../../render/Instruments';
import { instrumentPath } from '../../../../render/xray';
import { useToothTap } from '../../../../render/useToothPointer';
import { haptic } from '../../../../ui/haptics';
import { catchRadius } from './grade';

export function Scene() {
  const fdi = useApp((s) => s.proc.case.fdi);
  const variantId = useApp((s) => s.proc.case.variantId);
  const canals = useApp((s) => s.proc.canals);
  const patch = useApp((s) => s.patch);
  const toast = useApp((s) => s.showToast);
  const active = useApp((s) => s.activeCanal);
  const session = getSession(fdi, variantId);
  const { model } = session;
  const [hover, setHover] = useState<V3 | null>(null);
  const tip = useRef<THREE.Group>(null);
  const floorZ = model.spec.chamber.v.floorZ;

  useToothTap((p) => {
    const st = useApp.getState().proc.canals;
    let hit: string | null = null;
    for (const c of model.canals) {
      const o = c.spec.orifice;
      const d = model.spec.isAnterior ? Math.hypot(p[0] - o[0], p[1] - o[1], (p[2] - o[2]) * 0.5) : Math.hypot(p[0] - o[0], p[1] - o[1]);
      if (d < catchRadius(c) && p[2] < o[2] + (model.spec.isAnterior ? 6 : 1.4)) { hit = c.spec.id; break; }
    }
    if (hit && !st.canals[hit]?.found) {
      haptic([15, 30, 40]);
      toast(`The explorer catches: ${model.canals.find((c) => c.spec.id === hit)!.spec.label} orifice found`, 'good');
      patch('canals', { canals: { ...st.canals, [hit]: { ...st.canals[hit], found: true } }, explorerTaps: st.explorerTaps + 1 });
      useApp.getState().setActiveCanal(hit);
    } else if (!hit) {
      haptic(6);
      patch('canals', { explorerTaps: st.explorerTaps + 1, missedTaps: st.missedTaps + 1 });
    }
  }, setHover);

  useFrame(() => {
    if (tip.current) {
      tip.current.visible = !!hover;
      if (hover) tip.current.position.set(hover[0], hover[1], hover[2]);
    }
  });

  const q = useMemo(() => alignZ([0.15, -0.3, 1]), []);
  return (
    <group>
      <group ref={tip} visible={false}>
        <group quaternion={q}><Explorer /></group>
      </group>
      {model.canals.map((c) => {
        const p = canals.canals[c.spec.id];
        if (!p?.found) return null;
        const o = c.spec.orifice;
        const neg = p.negotiation;
        return (
          <group key={c.spec.id}>
            <mesh position={[o[0], o[1], o[2] + 0.05]} rotation-x={0} renderOrder={30}>
              <torusGeometry args={[c.spec.rOrifice + 0.25, 0.07, 10, 40]} />
              <meshBasicMaterial color={active === c.spec.id ? '#ffe14d' : '#38f0ff'} toneMapped={false} depthTest={false} transparent />
            </mesh>
            <Html position={[o[0], o[1], o[2] + 0.6]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
              <span className="orifice-tag">{c.spec.id}</span>
            </Html>
            {neg && <FileAlong path={instrumentPath(session, c, neg.depth ?? c.canalLen - 2, 9)} size={neg.size} />}
          </group>
        );
      })}
      {void floorZ}
    </group>
  );
}
