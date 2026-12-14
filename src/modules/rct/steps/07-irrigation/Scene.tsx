import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useApp } from '../../../../core/store';
import { getSession } from '../../../../anatomy/session';
import type { CanalModel } from '../../../../anatomy/toothModel';
import { canalRadius } from '../../../../anatomy/canalShape';
import { tubeGeometry } from '../../../../render/tubeGeo';
import { materials } from '../../../../render/materials';
import { shankAlong, alignZ } from '../../../../render/Instruments';
import { IRRIGANTS, IRRIGATION, NEEDLES } from '../../../../data/irrigation';
import type { V3 } from '../../../../core/types';
import { pathBetween, pointAtLength } from '../06-shaping/canalPath';
import { wlFor } from '../06-shaping/plan';
import { deliveryRisk } from './grade';
import { useIrrUi } from './ui';

const NEEDLE_LEN = 22;

/** irrigant standing in the canal: from the orifice to where the side-vented needle exchanges it (~1 mm past the tip) */
function IrrigantFill({ c, reachLen, colour }: { c: CanalModel; reachLen: number; colour: string }) {
  const pr = useApp((s) => s.proc.canals.canals[c.spec.id]);
  const flushAt = useIrrUi((s) => s.flushAt);
  const activating = useIrrUi((s) => !!s.preview?.activating);
  const mat = useMemo(() => new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(colour), transparent: true, opacity: 0.55, roughness: 0.05, depthWrite: false,
    emissive: new THREE.Color(colour), emissiveIntensity: 0.25, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
  }), [colour]);
  useEffect(() => () => mat.dispose(), [mat]);
  const geo = useMemo(() => {
    const tEnd = Math.min(1, Math.max(0.02, (reachLen - c.refToOrifice) / c.tube.len));
    return tubeGeometry(c.tube, (t) => canalRadius(c, t, pr) * 1.08 + 0.01, 0, tEnd, 80, 16);
  }, [c, pr, reachLen]);
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame(() => {
    const age = (Date.now() - flushAt) / 1000;
    const pulse = flushAt > 0 && age < 1.4 ? 0.35 * (1 - age / 1.4) : 0;
    const shimmer = activating ? 0.12 * Math.sin(Date.now() / 45) : 0;
    mat.opacity = 0.5 + pulse + shimmer;
    mat.emissiveIntensity = 0.25 + pulse * 1.5;
  });
  return <mesh geometry={geo} material={mat} renderOrder={6} />;
}

/** syringe and needle following the canal path, tip `short` mm short of WL */
function Needle({ c, tipLen, bound, gauge, colour }: { c: CanalModel; tipLen: number; bound: boolean; gauge: keyof typeof NEEDLES; colour: string }) {
  const M = materials();
  const path = useMemo(() => pathBetween(c, tipLen - NEEDLE_LEN, tipLen, 0.3), [c, tipLen]);
  const od = NEEDLES[gauge].outerMm.v;
  const geo = useMemo(() => shankAlong(path, od, 0, 14, 0, 90), [path, od]);
  useEffect(() => () => geo.dispose(), [geo]);
  const boundMat = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#ff5a5f', metalness: 0.8, roughness: 0.25, emissive: new THREE.Color('#ff1e2d'), emissiveIntensity: 0.6 }), []);
  useEffect(() => () => boundMat.dispose(), [boundMat]);
  const top = path[0];
  const dir: V3 = [path[0][0] - path[1][0], path[0][1] - path[1][1], path[0][2] - path[1][2]];
  const q = useMemo(() => alignZ(dir), [dir[0], dir[1], dir[2]]);
  const tip = path[path.length - 1];
  const prev = path[path.length - 2];
  const vent = useMemo<V3>(() => {
    // the side vent sits just short of the closed tip, on one side of the needle
    const t = new THREE.Vector3(tip[0] - prev[0], tip[1] - prev[1], tip[2] - prev[2]).normalize();
    const side = new THREE.Vector3(0, 1, 0).cross(t).normalize().multiplyScalar(od / 2);
    return [tip[0] - t.x * 0.6 + side.x, tip[1] - t.y * 0.6 + side.y, tip[2] - t.z * 0.6 + side.z];
  }, [tip[0], tip[1], tip[2], prev[0], prev[1], prev[2], od]);
  return (
    <group>
      <mesh geometry={geo} material={bound ? boundMat : M.steel} renderOrder={7} />
      {NEEDLES[gauge].closedTip && <mesh position={vent} renderOrder={8}><sphereGeometry args={[od * 0.32, 10, 8]} /><meshStandardMaterial color="#14181f" /></mesh>}
      <group position={top} quaternion={q}>
        <mesh position={[0, 0, 2.5]} rotation-x={Math.PI / 2}><cylinderGeometry args={[1.5, 2.2, 5, 20]} /><meshPhysicalMaterial color="#3d8bff" roughness={0.3} clearcoat={1} /></mesh>
        {/* barrel cut short and faded out (selective realism): the syringe body is not the subject and a full
            barrel ran off the top of the frame, behind the top bar on phones */}
        <mesh position={[0, 0, 6.5]} rotation-x={Math.PI / 2}><cylinderGeometry args={[4.4, 4.4, 3, 32, 1, true]} /><meshPhysicalMaterial color="#ffffff" transparent opacity={0.18} roughness={0.05} side={THREE.DoubleSide} depthWrite={false} /></mesh>
        <mesh position={[0, 0, 6.25]} rotation-x={Math.PI / 2}><cylinderGeometry args={[4.1, 4.1, 2.5, 28]} /><meshPhysicalMaterial color={colour} transparent opacity={0.45} roughness={0.1} depthWrite={false} /></mesh>
        <mesh position={[0, 0, 8.75]} rotation-x={Math.PI / 2}><cylinderGeometry args={[4.4, 4.4, 1.5, 32, 1, true]} /><meshPhysicalMaterial color="#ffffff" transparent opacity={0.07} roughness={0.05} side={THREE.DoubleSide} depthWrite={false} /></mesh>
      </group>
    </group>
  );
}

/** NaOCl extruded past the apex: a spreading periapical cloud */
function Extrusion({ c, startAt }: { c: CanalModel; startAt: number }) {
  const ref = useRef<THREE.Mesh>(null);
  const pos = useMemo(() => pointAtLength(c, c.canalLen + 0.8), [c]);
  useFrame(() => {
    const m = ref.current;
    if (!m) return;
    const age = startAt ? (Date.now() - startAt) / 1000 : 99;
    const grow = Math.min(1, age / 1.8);
    m.scale.setScalar(0.6 + 2.6 * grow + 0.15 * Math.sin(Date.now() / 260));
    (m.material as THREE.MeshPhysicalMaterial).opacity = 0.32 + 0.2 * (1 - grow);
  });
  return (
    <mesh ref={ref} position={pos} renderOrder={9}>
      <sphereGeometry args={[1, 28, 20]} />
      <meshPhysicalMaterial color="#c2185b" emissive="#ff2a6a" emissiveIntensity={0.5} transparent opacity={0.4} roughness={0.4} depthWrite={false} />
    </mesh>
  );
}

export function Scene() {
  const fdi = useApp((s) => s.proc.case.fdi);
  const variantId = useApp((s) => s.proc.case.variantId);
  const active = useApp((s) => s.activeCanal);
  const canals = useApp((s) => s.proc.canals.canals);
  const events = useApp((s) => s.proc.irrigation.events);
  const preview = useIrrUi((s) => s.preview);
  const accidentAt = useIrrUi((s) => s.accidentAt);
  const { model } = getSession(fdi, variantId);
  const c = model.canals.find((m) => m.spec.id === active) ?? model.canals[0];
  if (!c) return null;
  const exch = IRRIGATION.exchangeBeyondTipMm.v;
  return (
    <group>
      {model.canals.map((m) => {
        const mine = events.filter((e) => e.canalId === m.spec.id);
        const last = mine[mine.length - 1];
        const { wl } = wlFor(m, canals[m.spec.id]);
        const showPreview = m.spec.id === c.spec.id && preview;
        const accident = mine.some((e) => e.irrigant === 'naocl' && deliveryRisk(e) >= 1);
        return (
          <group key={m.spec.id}>
            {last && <IrrigantFill c={m} reachLen={Math.min(wl, wl - last.depthShortOfWL + exch)} colour={IRRIGANTS[last.irrigant].colour} />}
            {showPreview && <Needle c={m} tipLen={wl - preview.short} bound={preview.bound} gauge={preview.needle} colour={IRRIGANTS[preview.irrigant].colour} />}
            {accident && <Extrusion c={m} startAt={m.spec.id === c.spec.id ? accidentAt : 0} />}
          </group>
        );
      })}
    </group>
  );
}
