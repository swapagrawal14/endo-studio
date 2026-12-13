import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useApp } from '../../../../core/store';
import type { V3 } from '../../../../core/types';
import { carveStrokes, getSession } from '../../../../anatomy/session';
import type { CarveOptions } from '../../../../anatomy/voxel';
import { sceneRefs } from '../../../../render/refs';
import { materials } from '../../../../render/materials';
import { alignZ } from '../../../../render/Instruments';
import { haptic } from '../../../../ui/haptics';
import { CAVITY } from '../../../../data/cavityPrep';
import { getCavityCase } from '../../../../data/cavityCases';
import { activeField, activeNeighbour, touchNeighbour, useCavity } from '../../state';
import { burCapsules, getBur, type Bur } from '../../burs';
import { cariesSdf } from '../../geometry';
import { computeCavityMetrics } from '../../metrics';
import { idealVolume, neighbourCrown, outlinePoints } from '../../guides';

/** Ghost target: the ideal preparation as a translucent volume, with its outline dotted on the surface. */
function Ghost() {
  const v = useCavity((s) => s.fieldVersion);
  const f = activeField();
  const M = materials();
  const geo = useMemo(() => (f ? idealVolume(f) : null), [f, v]);
  const fill = useMemo(() => { const m = M.guideFill.clone(); m.opacity = 0.1; return m; }, [M]);
  const dots = useMemo(() => (f ? outlinePoints(f) : []), [f, v]);
  const inst = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const im = inst.current;
    if (!im) return;
    const m = new THREE.Matrix4();
    dots.forEach((p, i) => { m.makeTranslation(p[0], p[1], p[2]); im.setMatrixAt(i, m); });
    im.count = dots.length;
    im.instanceMatrix.needsUpdate = true;
  }, [dots]);
  if (!geo) return null;
  return (
    <group>
      <mesh geometry={geo} material={fill} renderOrder={18} raycast={() => {}} />
      {dots.length > 0 && (
        <instancedMesh key={dots.length} ref={inst} args={[undefined, M.guide, dots.length]} renderOrder={20} raycast={() => {}}>
          <sphereGeometry args={[0.055, 6, 4]} />
        </instancedMesh>
      )}
    </group>
  );
}

/** the adjacent tooth for proximal lesions, so the contact and the risk of nicking it are visible */
function NeighbourTooth() {
  const v = useCavity((s) => s.fieldVersion);
  const nb = activeNeighbour();
  const geo = useMemo(() => (nb ? neighbourCrown(nb) : null), [nb, v]);
  const mat = useMemo(() => {
    const m = (materials().tooth as THREE.MeshPhysicalMaterial).clone();
    m.vertexColors = false;
    m.color = new THREE.Color('#efe4cc');
    return m;
  }, []);
  if (!geo) return null;
  return <mesh geometry={geo} material={mat} raycast={() => {}} />;
}

/** high-speed handpiece with the chosen bur head (tip at the origin, shank up +z) */
function Handpiece({ bur }: { bur: Bur }) {
  const M = materials();
  const head = (() => {
    if (bur.shape === 'sphere') return <mesh material={M.steel} position={[0, 0, bur.r]}><sphereGeometry args={[bur.r, 20, 14]} /></mesh>;
    const t = Math.tan((bur.taperDeg * Math.PI) / 180);
    const rTop = Math.max(0.12, bur.r - bur.head * t);
    if (bur.shape === 'flame') return <mesh material={M.steelDark} position={[0, 0, bur.head / 2]} rotation-x={Math.PI / 2}><cylinderGeometry args={[rTop, 0.05, bur.head, 18]} /></mesh>;
    return (
      <group>
        <mesh material={M.steel} position={[0, 0, bur.r * 0.6]}><sphereGeometry args={[bur.r, 18, 12]} /></mesh>
        <mesh material={M.steel} position={[0, 0, bur.head / 2 + bur.r * 0.3]} rotation-x={Math.PI / 2}><cylinderGeometry args={[rTop, bur.r, bur.head - bur.r * 0.6, 18]} /></mesh>
      </group>
    );
  })();
  return (
    <group>
      {head}
      <mesh material={M.steel} position={[0, 0, bur.head + 4.5]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.8, 0.8, 9, 16]} /></mesh>
      <mesh material={M.steel} position={[0, 0, bur.head + 12]} rotation-x={Math.PI / 2}><cylinderGeometry args={[5.2, 5.2, 7, 40]} /></mesh>
      <mesh material={M.steelDark} position={[0, 0, bur.head + 15.6]} rotation-x={Math.PI / 2}><cylinderGeometry args={[4.6, 5.2, 0.6, 40]} /></mesh>
      <group position={[0, 0, bur.head + 12]} rotation-y={-Math.PI / 2 + 0.33}>
        <mesh material={M.steel} position={[0, 0, 15]} rotation-x={Math.PI / 2}><cylinderGeometry args={[3.2, 4.2, 22, 32]} /></mesh>
        <mesh material={M.steel} position={[0, 0, 50]} rotation-x={Math.PI / 2}><cylinderGeometry args={[5.2, 4.3, 50, 40]} /></mesh>
      </group>
    </group>
  );
}

const _ray = new THREE.Raycaster();
const _inv = new THREE.Matrix4();

export function Scene() {
  const { camera, gl, controls } = useThree() as any;
  const fdi = useApp((s) => s.proc.case.fdi);
  const guide = useApp((s) => s.view.guide);
  const burId = useCavity((s) => s.burId);
  const caseId = useCavity((s) => s.caseId);
  const session = getSession(fdi);
  const c = getCavityCase(caseId);
  const d = c.burDir;
  const st = useRef({
    down: false, ndc: new THREE.Vector2(), sx: 0, sy: 0, lastSx: 0, lastSy: 0,
    plane: 0, depth: 0, tip: null as V3 | null, prevTip: null as V3 | null, hover: null as V3 | null,
    dirty: false, lastMetrics: 0, lastBuzz: 0, strokes: 0, warnedNb: false,
  });
  const tool = useRef<THREE.Group>(null);
  const spin = useRef<THREE.Group>(null);

  const toLocalRay = (): THREE.Ray | null => {
    const frame = sceneRefs.toothFrame;
    if (!frame) return null;
    _ray.setFromCamera(st.current.ndc, camera);
    _inv.copy(frame.matrixWorld).invert();
    return _ray.ray.clone().applyMatrix4(_inv);
  };
  const castTooth = (): V3 | null => {
    const tooth = sceneRefs.tooth, frame = sceneRefs.toothFrame;
    if (!tooth || !frame) return null;
    _ray.setFromCamera(st.current.ndc, camera);
    (_ray as any).firstHitOnly = true;
    const hits = _ray.intersectObjects(tooth.children.filter((ch) => (ch as any).userData.tooth), false);
    if (!hits.length) return null;
    _inv.copy(frame.matrixWorld).invert();
    const p = hits[0].point.clone().applyMatrix4(_inv);
    return [p.x, p.y, p.z];
  };
  /** where the pointer ray crosses the plane perpendicular to the bur at the entry level */
  const lateral = (): V3 | null => {
    const r = toLocalRay();
    if (!r) return null;
    const n = new THREE.Vector3(d[0], d[1], d[2]);
    const den = r.direction.dot(n);
    if (Math.abs(den) < 1e-4) return null;
    const t = (st.current.plane - r.origin.dot(n)) / den;
    if (t < 0) return null;
    const p = r.origin.clone().addScaledVector(r.direction, t);
    return [p.x, p.y, p.z];
  };

  useEffect(() => {
    const el = gl.domElement as HTMLCanvasElement;
    const setNdc = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      st.current.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      st.current.sx = e.clientX; st.current.sy = e.clientY;
    };
    const down = (e: PointerEvent) => {
      if (e.button !== 0 || (e as any).isPrimary === false) return;
      setNdc(e);
      const h = castTooth();
      if (!h || !activeField()) return;
      const s = st.current;
      s.down = true;
      s.plane = h[0] * d[0] + h[1] * d[1] + h[2] * d[2];
      s.depth = 0;
      s.tip = h; s.prevTip = null;
      s.lastSx = e.clientX; s.lastSy = e.clientY;
      if (controls) controls.enabled = false;
      el.setPointerCapture(e.pointerId);
      haptic(10);
    };
    const move = (e: PointerEvent) => { setNdc(e); if (!st.current.down) st.current.hover = castTooth(); };
    const up = () => {
      const s = st.current;
      if (s.down) {
        s.down = false;
        s.prevTip = null;
        if (controls) controls.enabled = true;
        s.dirty = true;
      }
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      if (controls) controls.enabled = true;
    };
  }, [gl, camera, controls, session, caseId]);

  useFrame((state, dt) => {
    const s = st.current;
    const f = activeField();
    const bur = getBur(burId);
    const now = state.clock.elapsedTime;
    if (s.down && f) {
      // hold still to sink along the bur axis; slide to cut sideways at the depth reached
      const movedPx = Math.hypot(s.sx - s.lastSx, s.sy - s.lastSy);
      s.lastSx = s.sx; s.lastSy = s.sy;
      const rate = bur.speed === 'low' ? CAVITY.burSinkLowSpeedMmS.v : CAVITY.burSinkHighSpeedMmS.v;
      if (movedPx < 1.5) s.depth += Math.min(dt, 0.05) * rate;
      const lat = lateral();
      if (lat) {
        const tip: V3 = [lat[0] + d[0] * s.depth, lat[1] + d[1] * s.depth, lat[2] + d[2] * s.depth];
        s.tip = tip;
        const les = f.ideal.lesion;
        const g = f.grid;
        const opts: CarveOptions | undefined =
          bur.cuts === 'caries' ? { mask: (x, y, z) => cariesSdf(les, [x, y, z]) < 0.03 }
            : bur.cuts === 'enamel' ? { mask: (x, y, z) => -g.sample(g.outer0, x, y, z) < (z > 0 ? f.model.enamelThickness(z) : 0) }
              : undefined;
        // sweep from the previous tip so fast slides leave no gaps
        const from = s.prevTip ?? tip;
        const dist = Math.hypot(tip[0] - from[0], tip[1] - from[1], tip[2] - from[2]);
        const n = Math.max(1, Math.ceil(dist / 0.12));
        const caps: { a: V3; b: V3; r: number; opts?: CarveOptions }[] = [];
        for (let i = 1; i <= n; i++) {
          const t = i / n;
          const p: V3 = [from[0] + (tip[0] - from[0]) * t, from[1] + (tip[1] - from[1]) * t, from[2] + (tip[2] - from[2]) * t];
          for (const cap of burCapsules(bur, p, d)) caps.push({ ...cap, opts });
        }
        s.prevTip = tip;
        const changed = carveStrokes(session, caps);
        const nbMm3 = bur.cuts === 'all' ? touchNeighbour(caps) : 0;
        if (nbMm3 > CAVITY.neighbourDamageMm3.v && nbMm3 !== useCavity.getState().neighbourMm3) {
          useCavity.getState().set({ neighbourMm3: nbMm3 });
          if (!s.warnedNb) { s.warnedNb = true; haptic([40, 30, 40]); useApp.getState().showToast('The bur is cutting the adjacent tooth. Protect it with a wedge and matrix band.', 'error'); }
        }
        if (changed) {
          s.strokes++;
          s.dirty = true;
          if (now - s.lastBuzz > 0.12) { haptic(bur.speed === 'low' ? 6 : 12); s.lastBuzz = now; }
          const used = useCavity.getState().bursUsed;
          if (!used.includes(bur.id)) useCavity.getState().set({ bursUsed: [...used, bur.id] });
        }
      }
    }
    if (s.dirty && f && now - s.lastMetrics > 0.4) {
      s.lastMetrics = now;
      s.dirty = false;
      useCavity.getState().set({ metrics: computeCavityMetrics(f), strokes: s.strokes });
    }
    if (tool.current) {
      const p = s.down ? s.tip : s.hover;
      if (p) {
        tool.current.visible = true;
        tool.current.position.set(p[0], p[1], p[2]);
        tool.current.quaternion.copy(alignZ([-d[0], -d[1], -d[2]]));
      } else tool.current.visible = false;
    }
    if (spin.current) spin.current.rotation.z += dt * (s.down ? 60 : 4);
  });

  return (
    <group>
      {guide && <Ghost />}
      <NeighbourTooth />
      <group ref={tool} visible={false}>
        <group ref={spin}>
          <Handpiece bur={getBur(burId)} />
        </group>
      </group>
    </group>
  );
}
