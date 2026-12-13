/**
 * 3D additions for the pulp-therapy steps: the successor bud under a primary molar (ghosted, so it
 * reads without stealing focus), the cotton pellet during haemostasis, and the material layer.
 */
import { useMemo } from 'react';
import * as THREE from 'three';
import { useApp } from '../../core/store';
import { getSession } from '../../anatomy/session';
import { MATERIALS } from '../../data/pulpTherapy';
import { SUCCESSORS } from '../../data/pulpTeeth';
import { family } from './procedures';
import { usePulp, useCurrentCase, useProc } from './state';
import { bleedingStopped } from './steps/04-hemostasis/grade';
import { polyAlong } from './canal';
import type { V3 } from '../../core/types';

function CanalFill({ path, fromEnd, toEnd, radius, color }: { path: V3[]; fromEnd: number; toEnd: number; radius: number; color: string }) {
  const geo = useMemo(() => {
    const pts = polyAlong(path, fromEnd, toEnd).map((p) => new THREE.Vector3(...p));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, radius, 12, false);
  }, [path, fromEnd, toEnd, radius]);
  return <mesh geometry={geo} renderOrder={6}><meshPhysicalMaterial color={color} roughness={0.5} clearcoat={0.3} /></mesh>;
}

export function PulpScene({ phase }: { phase: 'case' | 'prep' | 'hemo' | 'material' | 'restore' }) {
  const fdi = useApp((s) => s.proc.case.fdi);
  const variantId = useApp((s) => s.proc.case.variantId);
  const st = usePulp();
  const c = useCurrentCase();
  const proc = useProc();
  const { model } = getSession(fdi, variantId);
  const spec = model.spec;
  const ch = spec.chamber.v;
  const bud = SUCCESSORS[spec.fdi];
  const budGeo = useMemo(() => new THREE.SphereGeometry(1, 32, 20), []);
  const orificeZ = model.canals.length ? model.canals[0].spec.orifice[2] : ch.floorZ;
  const fam = family(proc);
  const showBud = !!(bud && spec.primary && (phase === 'case' || fam === 'canal' || phase === 'restore'));
  const mat = st.mat.material && st.mat.material !== 'none' ? MATERIALS[st.mat.material] : null;
  const z0 = spec.isAnterior ? ch.roofZ - st.prep.depthMm : fam === 'ipc' ? ch.roofZ + 0.7 : fam === 'wound' && proc !== 'dpc' ? orificeZ + Math.max(0, st.prep.levelMm) : ch.roofZ;
  const r = fam === 'wound' && proc !== 'dpc' && !spec.isAnterior ? Math.min(ch.halfMD, ch.halfBL) * 0.85 : 1.2;
  const bleeding = !bleedingStopped(c, st.hemo.minutes);
  return (
    <group>
      {showBud && (
        <mesh geometry={budGeo} position={bud.center} scale={bud.radii}>
          <meshStandardMaterial color="#cfe0f4" transparent opacity={0.32} roughness={0.35} depthWrite={false} />
        </mesh>
      )}
      {phase === 'hemo' && fam === 'wound' && (
        <mesh position={[0, 0, z0 + 0.8]} scale={[r * 0.9, r * 0.9, 0.7]}>
          <sphereGeometry args={[1, 24, 16]} />
          <meshStandardMaterial color={bleeding ? '#e7b3ad' : '#f6f3ee'} roughness={0.95} />
        </mesh>
      )}
      {(phase === 'material' || phase === 'restore') && st.done.material && mat && fam !== 'canal' && (
        <mesh position={[0, 0, z0 + st.mat.layerMm / 2]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[r, r, Math.max(0.4, st.mat.layerMm), 32]} />
          <meshPhysicalMaterial color={mat.color} roughness={0.55} clearcoat={0.3} />
        </mesh>
      )}
      {(phase === 'material' || phase === 'restore') && st.done.material && mat && fam === 'canal' && model.canals.map((cm) => {
        const end = st.prep.wlShortMm;
        const plug = proc === 'apexification' && ['mta', 'biodentine'].includes(st.mat.material!) ? st.mat.layerMm : 99;
        const r = Math.max(0.3, (proc === 'apexification' ? cm.spec.rApex : cm.spec.rOrifice) * 0.85);
        return (
          <group key={cm.spec.id}>
            <CanalFill path={cm.spec.path} fromEnd={proc === 'apexification' ? end + plug : 99} toEnd={proc === 'apexification' ? end : Math.max(-3, end - st.mat.fillMm)} radius={r} color={mat.color} />
            {proc === 'apexification' && phase === 'restore' && st.done.restore && plug < 99 && <CanalFill path={cm.spec.path} fromEnd={99} toEnd={end + plug} radius={r * 0.9} color={MATERIALS.gp.color} />}
          </group>
        );
      })}
    </group>
  );
}
