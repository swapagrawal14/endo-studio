import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useApp } from '../../../../core/store';
import { getSession } from '../../../../anatomy/session';
import type { CanalModel } from '../../../../anatomy/toothModel';
import { tubeGeometry } from '../../../../render/tubeGeo';
import { materials } from '../../../../render/materials';
import { FileAlong } from '../../../../render/Instruments';
import { SHAPING } from '../../../../data/shaping';
import { pathBetween, pointAtLength } from './canalPath';
import { preparedDiameterAt } from './grade';
import { wlFor } from './plan';
import { useShapingUi } from './ui';

/** cleaned, enlarged canal: the envelope of every instrument used so far (exact sizes) */
const EMPTY: never[] = [];

/** the shaped-canal material, offset so the prepared envelope always draws over the canal layer underneath */
let shapedMat: THREE.MeshPhysicalMaterial | null = null;
function preparedMaterial() {
  if (!shapedMat) {
    shapedMat = materials().canalShaped.clone();
    shapedMat.polygonOffset = true;
    shapedMat.polygonOffsetFactor = -2;
    shapedMat.polygonOffsetUnits = -2;
  }
  return shapedMat;
}

function PreparedCanal({ c, files }: { c: CanalModel; files: { size: number; taper: number; toLength: number }[] }) {
  const geo = useMemo(() => {
    if (!files.length) return null;
    const deepest = Math.max(...files.map((f) => f.toLength));
    const tEnd = Math.min(1, Math.max(0.02, (deepest - c.refToOrifice) / c.tube.len));
    const fl = files.map((f) => ({ ...f, recap: false, irrigated: false, fileId: '' }));
    return tubeGeometry(c.tube, (t) => {
      const L = c.refToOrifice + t * c.tube.len;
      return Math.max(c.tube.radiusAt(t) * 1.04, preparedDiameterAt(fl, L) / 2 + 0.03);
    }, 0, tEnd, 96, 18);
  }, [c, files]);
  useEffect(() => () => geo?.dispose(), [geo]);
  if (!geo) return null;
  return <mesh geometry={geo} material={preparedMaterial()} renderOrder={5} />;
}

/** cyan ring at working length so the target is always visible */
function WLMarker({ c, wl }: { c: CanalModel; wl: number }) {
  const M = materials();
  const p = pointAtLength(c, wl);
  const p2 = pointAtLength(c, wl - 0.3);
  const q = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(p2[0] - p[0], p2[1] - p[1], p2[2] - p[2]).normalize()), [p[0], p[1], p[2], p2[0], p2[1], p2[2]]);
  return (
    <group position={p} quaternion={q}>
      <mesh material={M.guide} renderOrder={9}><torusGeometry args={[0.55, 0.05, 8, 40]} /></mesh>
    </group>
  );
}

function AnimatedFile({ c }: { c: CanalModel }) {
  const file = useShapingUi((s) => s.file);
  const cur = useRef(0);
  const [depth, setDepth] = useState(0);
  useEffect(() => {
    if (!file) return;
    cur.current = Math.max(-2, file.toLength - 9);
    setDepth(cur.current);
  }, [file?.key]);
  useFrame((_, dt) => {
    if (!file) return;
    const d = file.toLength - cur.current;
    if (Math.abs(d) < 0.02) return;
    cur.current += d * Math.min(1, dt * 3.2);
    const r = Math.round(cur.current * 20) / 20;
    if (r !== depth) setDepth(r);
  });
  const fileLen = c.canalLen > 23 ? 31 : SHAPING.fileLengthMm.v;
  const path = useMemo(() => pathBetween(c, depth - fileLen, depth, 0.35), [c, depth, fileLen]);
  const stop = useMemo(() => pointAtLength(c, 0), [c]);
  if (!file) return null;
  return <FileAlong path={path} size={file.size} taper={file.taper} rotary={file.kind === 'rotary'} stopAt={file.kind === 'rotary' ? undefined : stop} />;
}

/** a short NaOCl flush animation at the orifice after "irrigate" */
function Flush({ c }: { c: CanalModel }) {
  const t0 = useShapingUi((s) => s.irrigating);
  const ref = useRef<THREE.Mesh>(null);
  const o = pointAtLength(c, c.refToOrifice);
  useFrame(() => {
    const m = ref.current;
    if (!m) return;
    const age = (Date.now() - t0) / 1000;
    const on = t0 > 0 && age < 1.6;
    m.visible = on;
    if (on) {
      const s = 0.6 + age * 1.6;
      m.scale.setScalar(s);
      (m.material as THREE.MeshPhysicalMaterial).opacity = 0.45 * (1 - age / 1.6);
    }
  });
  return (
    <mesh ref={ref} position={o} visible={false} renderOrder={8}>
      <sphereGeometry args={[1, 24, 16]} />
      <meshPhysicalMaterial color="#eaf7a8" transparent opacity={0.4} roughness={0.05} clearcoat={1} depthWrite={false} />
    </mesh>
  );
}

export function Scene() {
  const fdi = useApp((s) => s.proc.case.fdi);
  const variantId = useApp((s) => s.proc.case.variantId);
  const active = useApp((s) => s.activeCanal);
  const seq = useApp((s) => s.proc.shaping.sequence);
  const canals = useApp((s) => s.proc.canals.canals);
  const { model } = getSession(fdi, variantId);
  const c = model.canals.find((m) => m.spec.id === active) ?? model.canals[0];
  const byCanal = useMemo(() => {
    const m: Record<string, typeof seq> = {};
    for (const f of seq) (m[f.canalId ?? ''] ??= []).push(f);
    return m;
  }, [seq]);
  if (!c) return null;
  const { wl } = wlFor(c, canals[c.spec.id]);
  return (
    <group>
      {model.canals.map((m) => <PreparedCanal key={m.spec.id} c={m} files={byCanal[m.spec.id] ?? EMPTY} />)}
      <WLMarker c={c} wl={wl} />
      <AnimatedFile c={c} />
      <Flush c={c} />
    </group>
  );
}
