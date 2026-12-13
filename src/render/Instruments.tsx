/**
 * Procedural instruments, built from real dimensions (mm). Each instrument's working tip is at the
 * origin and its long axis runs along +z (handle up), unless it follows a canal path.
 */
import { useMemo } from 'react';
import * as THREE from 'three';
import type { V3 } from '../core/types';
import { Tube } from '../anatomy/sdf';
import { materials, isoColor } from './materials';
import { ISO_COLOURS } from '../data/clinical';

/* ---------------- geometry helpers ---------------- */

/** Lathe around +z (profile in [r, z]) */
function lathe(profile: [number, number][], seg = 40) {
  const g = new THREE.LatheGeometry(profile.map(([r, z]) => new THREE.Vector2(r, z)), seg);
  g.rotateX(Math.PI / 2); // lathe is around y; rotate so y→z
  return g;
}

/** Twisted, tapered shank that follows a polyline (tip = last point). Square section for K-files. */
export function shankAlong(points: V3[], d0: number, taper: number, sides = 4, twistPerMm = 1.4, seg = 120): THREE.BufferGeometry {
  // reverse so we start at the tip
  const pts = [...points].reverse();
  const tube = new Tube(pts, 0, 0);
  const pos: number[] = [], idx: number[] = [];
  let prevN = new THREE.Vector3(1, 0, 0);
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    const { p, tan } = tube.at(t);
    const s = t * tube.len;
    const T = new THREE.Vector3(...tan);
    let N = prevN.clone().sub(T.clone().multiplyScalar(prevN.dot(T)));
    if (N.lengthSq() < 1e-6) N = new THREE.Vector3(0, 1, 0).cross(T);
    N.normalize(); prevN = N;
    const B = new THREE.Vector3().crossVectors(T, N).normalize();
    const r = Math.max(0.02, (d0 + taper * Math.min(s, 16)) / 2) * (i === 0 ? 0.35 : 1);
    const tw = s * twistPerMm;
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * Math.PI * 2 + tw;
      const n = N.clone().multiplyScalar(Math.cos(a)).add(B.clone().multiplyScalar(Math.sin(a)));
      pos.push(p[0] + n.x * r, p[1] + n.y * r, p[2] + n.z * r);
    }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < sides; j++) {
    const a = i * (sides + 1) + j, b = a + sides + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** orientation quaternion that maps +z onto dir */
export function alignZ(dir: V3): THREE.Quaternion {
  return new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...dir).normalize());
}

/* ---------------- hand file (K-file / H-file / rotary) ---------------- */

const handleGeo = lathe([[0, 0], [1.1, 0], [1.6, 0.6], [1.75, 2], [1.65, 4], [1.8, 6], [1.8, 9.5], [1.5, 10.5], [0, 10.6]]);

/** A file whose shank follows `path` (tip last). The handle sits on the first point. */
export function FileAlong({ path, size, taper = 0.02, rotary = false, stopAt }: { path: V3[]; size: number; taper?: number; rotary?: boolean; stopAt?: V3 }) {
  const M = materials();
  const geo = useMemo(() => shankAlong(path, size / 100, taper, rotary ? 3 : 4, rotary ? 0.7 : 1.6), [path, size, taper, rotary]);
  const top = path[0];
  const dir: V3 = [path[0][0] - path[1][0], path[0][1] - path[1][1], path[0][2] - path[1][2]];
  const q = useMemo(() => alignZ(dir), [dir[0], dir[1], dir[2]]);
  const col = ISO_COLOURS[size]?.hex ?? '#cccccc';
  const handleMat = useMemo(() => (rotary ? M.niti : isoColor(col)), [col, rotary]);
  return (
    <group>
      <mesh geometry={geo} material={rotary ? M.niti : M.steel} />
      <group position={top} quaternion={q}>
        {rotary ? (
          <>
            <mesh material={M.niti} position={[0, 0, 6]}><cylinderGeometry args={[1.18, 1.18, 12, 24]} /></mesh>
            <mesh material={isoColor(col)} position={[0, 0, 1.2]} rotation-x={Math.PI / 2}><torusGeometry args={[1.3, 0.35, 10, 30]} /></mesh>
          </>
        ) : (
          <mesh geometry={handleGeo} material={handleMat} />
        )}
      </group>
      {stopAt && (
        <group position={stopAt} quaternion={q}>
          <mesh rotation-x={Math.PI / 2}><cylinderGeometry args={[1.5, 1.5, 0.7, 28]} /><meshPhysicalMaterial color="#ff8a1f" roughness={0.35} clearcoat={1} /></mesh>
        </group>
      )}
    </group>
  );
}

/* ---------------- straight instruments (tip at origin, +z up) ---------------- */

export function Airotor({ bur = 'round' }: { bur?: 'round' | 'endoZ' | 'fissure' }) {
  const M = materials();
  return (
    <group>
      {/* bur */}
      {bur === 'round' && <mesh material={M.steel} position={[0, 0, 0.5]}><sphereGeometry args={[0.5, 24, 16]} /></mesh>}
      {bur === 'fissure' && <mesh material={M.steel} position={[0, 0, 2.2]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.55, 0.45, 4, 16]} /></mesh>}
      {bur === 'endoZ' && <mesh material={M.steel} position={[0, 0, 4.5]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.7, 0.25, 9, 20]} /></mesh>}
      <mesh material={M.steel} position={[0, 0, 9]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.8, 0.8, 12, 16]} /></mesh>
      {/* head */}
      <mesh material={M.steel} position={[0, 0, 16]} rotation-x={Math.PI / 2}><cylinderGeometry args={[5.2, 5.2, 7, 40]} /></mesh>
      <mesh material={M.steelDark} position={[0, 0, 19.6]} rotation-x={Math.PI / 2}><cylinderGeometry args={[4.6, 5.2, 0.6, 40]} /></mesh>
      {/* neck and body, angled away from the bur axis */}
      <group position={[0, 0, 16]} rotation-y={-Math.PI / 2 + 0.33}>
        <mesh material={M.steel} position={[0, 0, 15]} rotation-x={Math.PI / 2}><cylinderGeometry args={[3.2, 4.2, 22, 32]} /></mesh>
        <mesh material={M.niti} position={[0, 0, 27]} rotation-x={Math.PI / 2}><cylinderGeometry args={[4.3, 4.3, 2, 32]} /></mesh>
        <mesh material={M.steel} position={[0, 0, 60]} rotation-x={Math.PI / 2}><cylinderGeometry args={[5.4, 4.4, 64, 40]} /></mesh>
      </group>
    </group>
  );
}

export function Explorer() {
  const M = materials();
  // DG16: long, fine, double-ended endodontic explorer
  const tip = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 7), new THREE.Vector3(0, 2.5, 13), new THREE.Vector3(0, 9, 17), new THREE.Vector3(0, 14, 22)]);
    return new THREE.TubeGeometry(curve, 60, 0.32, 12, false);
  }, []);
  return (
    <group>
      <mesh geometry={tip} material={M.steel} />
      <mesh material={M.steel} position={[0, 0, 0.6]}><coneGeometry args={[0.32, 1.2, 12]} /></mesh>
      <group position={[0, 14, 22]} rotation-x={-0.95}>
        <mesh material={M.steel} position={[0, 0, 30]} rotation-x={Math.PI / 2}><cylinderGeometry args={[3.6, 3.2, 60, 6]} /></mesh>
        {[10, 18, 26, 34, 42, 50].map((z) => (
          <mesh key={z} material={M.steelDark} position={[0, 0, z]} rotation-x={Math.PI / 2}><torusGeometry args={[3.5, 0.28, 6, 6]} /></mesh>
        ))}
      </group>
    </group>
  );
}

export function IrrigationSyringe({ color = '#fff6c8' }: { color?: string }) {
  const M = materials();
  return (
    <group>
      {/* 30G side-vented needle: closed tip, vent just short of it */}
      <mesh material={M.steel} position={[0, 0, 12.5]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.155, 0.155, 25, 14]} /></mesh>
      <mesh position={[0, 0.12, 1.4]}><boxGeometry args={[0.14, 0.1, 1.0]} /><meshStandardMaterial color="#111" /></mesh>
      <mesh position={[0, 0, 27]} rotation-x={Math.PI / 2}><cylinderGeometry args={[1.6, 2.4, 6, 20]} /><meshPhysicalMaterial color="#2f8cff" roughness={0.3} clearcoat={1} /></mesh>
      <mesh position={[0, 0, 51]} rotation-x={Math.PI / 2}><cylinderGeometry args={[4.6, 4.6, 42, 32, 1, true]} /><meshPhysicalMaterial color="#ffffff" transparent opacity={0.28} roughness={0.05} clearcoat={1} side={THREE.DoubleSide} /></mesh>
      <mesh position={[0, 0, 44]} rotation-x={Math.PI / 2}><cylinderGeometry args={[4.3, 4.3, 26, 28]} /><meshPhysicalMaterial color={color} transparent opacity={0.55} roughness={0.1} transmission={0.4} /></mesh>
      <mesh position={[0, 0, 66]} rotation-x={Math.PI / 2}><cylinderGeometry args={[4.4, 4.4, 4, 28]} /><meshStandardMaterial color="#e8eef5" /></mesh>
      <mesh position={[0, 0, 78]} rotation-x={Math.PI / 2}><cylinderGeometry args={[1.5, 1.5, 22, 16]} /><meshStandardMaterial color="#f2f5f8" /></mesh>
    </group>
  );
}

export function PaperPoint({ size = 25, wet = 0 }: { size?: number; wet?: number }) {
  const g = useMemo(() => lathe([[0, 0], [size / 200 + 0.02, 0.3], [size / 200 + 0.02 * 28 / 2, 28], [0, 28.2]]), [size]);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(1, 1 - wet * 0.15, 1 - wet * 0.45), roughness: 0.95 }), [wet]);
  return <mesh geometry={g} material={mat} />;
}

export function GPCone({ size = 25, taper = 0.02, len = 28 }: { size?: number; taper?: number; len?: number }) {
  const M = materials();
  const g = useMemo(() => lathe([[0, 0], [size / 200, 0.15], [(size / 100 + taper * len) / 2, len], [0, len + 0.1]]), [size, taper, len]);
  return <mesh geometry={g} material={M.gp} />;
}

export function Spreader({ plugger = false }: { plugger?: boolean }) {
  const M = materials();
  const g = useMemo(() => lathe(plugger ? [[0, 0], [0.3, 0], [0.32, 0.05], [0.55, 20], [0.9, 24], [0, 24]] : [[0, 0], [0.12, 0.4], [0.55, 20], [0.9, 24], [0, 24]]), [plugger]);
  return (
    <group>
      <mesh geometry={g} material={M.steel} />
      <mesh material={M.steelDark} position={[0, 0, 34]} rotation-x={Math.PI / 2}><cylinderGeometry args={[2.6, 2.2, 20, 8]} /></mesh>
    </group>
  );
}

/** Rubber dam clamp: bow, two jaws, wings. Centred on the tooth at the cervix. */
export function Clamp({ width = 11, winged = true }: { width?: number; winged?: boolean }) {
  const M = materials();
  const r = width / 2 + 1.2;
  return (
    <group>
      <mesh material={M.steel} rotation-y={Math.PI / 2} position={[-r * 0.1, 0, 0]}>
        <torusGeometry args={[r, 0.75, 14, 48, Math.PI]} />
      </mesh>
      {[1, -1].map((s) => (
        <group key={s} position={[0, s * (width / 2 + 0.4), 0]}>
          <mesh material={M.steel}><boxGeometry args={[5, 1.4, 2.6]} /></mesh>
          <mesh material={M.steelDark} position={[2.4, s * 0.2, 0]} rotation-z={0.2}><cylinderGeometry args={[0.7, 0.7, 1.6, 16]} /></mesh>
          {winged && <mesh material={M.steel} position={[0, s * 1.4, 1.2]} rotation-x={s * 0.5}><boxGeometry args={[7, 2.6, 0.5]} /></mesh>}
        </group>
      ))}
    </group>
  );
}
