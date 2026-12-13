import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useApp } from '../../../../core/store';
import { getSession } from '../../../../anatomy/session';
import { Clamp } from '../../../../render/Instruments';
import { DamSheet } from '../../../../render/Dam';


export function Scene() {
  const iso = useApp((s) => s.proc.isolation);
  const fdi = useApp((s) => s.proc.case.fdi);
  const variantId = useApp((s) => s.proc.case.variantId);
  const { model } = getSession(fdi, variantId);
  const c = model.spec.crown.v;
  const g = useRef<THREE.Group>(null);
  const k = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (g.current) {
      const target = iso.damPlaced ? 0 : 26;
      g.current.position.z += (target - g.current.position.z) * Math.min(1, dt * 5);
      g.current.visible = g.current.position.z < 25;
    }
    if (k.current) {
      const target = iso.clampId ? 0 : 18;
      k.current.position.z += (target - k.current.position.z) * Math.min(1, dt * 6);
      k.current.visible = !!iso.clampId;
    }
  });
  return (
    <group>
      <group ref={k} position={[0, 0, 18]}>
        <group position={[0, 0, c.length * 0.18]}>
          <Clamp width={c.blCervix} winged={iso.clampId !== 'W8A'} />
          {iso.ligature && (
            <mesh position={[-c.mdCervix / 2 - 2.2, 0, 4]}>
              <torusGeometry args={[1.0, 0.14, 8, 24]} />
              <meshStandardMaterial color="#f4f8ff" roughness={0.6} />
            </mesh>
          )}
        </group>
      </group>
      <group ref={g} position={[0, 0, 26]}>
        <DamSheet z={iso.sealed ? 0.6 : 1.1} />
      </group>
    </group>
  );
}
