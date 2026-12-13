import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useApp } from '../../../../core/store';
import type { V3 } from '../../../../core/types';
import { carveStrokes, getSession } from '../../../../anatomy/session';
import { sceneRefs } from '../../../../render/refs';
import { materials } from '../../../../render/materials';
import { Airotor, alignZ } from '../../../../render/Instruments';
import { haptic } from '../../../../ui/haptics';
import { computeAccessMetrics, idealOutline } from './metrics';
import { BURS } from './burs';

/** Ghost target: the textbook outline drawn on the access surface. */
function GhostOutline() {
  const fdi = useApp((s) => s.proc.case.fdi);
  const variantId = useApp((s) => s.proc.case.variantId);
  const { model } = getSession(fdi, variantId);
  const geo = useMemo(() => {
    const poly = idealOutline(model);
    const pts: THREE.Vector3[] = [];
    const N = poly.length;
    for (let i = 0; i < N; i++) {
      const [a, b] = poly[i], [c, d] = poly[(i + 1) % N];
      for (let s = 0; s < 6; s++) {
        const x = a + ((c - a) * s) / 6, v = b + ((d - b) * s) / 6;
        if (!model.spec.isAnterior) pts.push(new THREE.Vector3(x, v, model.occlusalHeight(x, v) + 0.08));
        else {
          let y = -6;
          for (let yy = -6; yy < 4; yy += 0.05) { if (model.outer(x, yy, v) < 0) { y = yy - 0.08; break; } }
          pts.push(new THREE.Vector3(x, y, v));
        }
      }
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 220, 0.075, 6, true);
  }, [model]);
  const M = materials();
  return <mesh geometry={geo} material={M.guide} renderOrder={20} raycast={() => {}} />;
}

const _ray = new THREE.Raycaster();
const _inv = new THREE.Matrix4();
void _inv;

export function Scene() {
  const { camera, gl, controls } = useThree() as any;
  const fdi = useApp((s) => s.proc.case.fdi);
  const variantId = useApp((s) => s.proc.case.variantId);
  const burId = useApp((s) => s.proc.access.burId);
  const guide = useApp((s) => s.view.guide);
  const patch = useApp((s) => s.patch);
  const session = getSession(fdi, variantId);
  const angle = useApp((s) => s.proc.access.angle ?? 'axial');
  const toast = useApp((s) => s.showToast);
  const st = useRef({ down: false, ndc: new THREE.Vector2(), hit: null as null | { p: V3; d: V3 }, lastMetrics: 0, lastBuzz: 0, strokes: 0, dirty: false, holdAt: 0, inChamber: false, dwell: 0, last: null as null | V3 });
  // The bur runs along a fixed clinical axis, not the line of sight: the long axis for posterior teeth,
  // and for anteriors either perpendicular to the palatal/lingual surface (entry) or parallel to the long axis.
  const burDir = (): V3 => {
    if (!session.model.spec.isAnterior) return [0, 0, -1];
    const d: V3 = angle === 'entry' ? [0, 1, -0.35] : [0, 0.22, -1];
    const l = Math.hypot(d[0], d[1], d[2]);
    return [d[0] / l, d[1] / l, d[2] / l];
  };
  const tool = useRef<THREE.Group>(null);
  const spin = useRef<THREE.Group>(null);
  const drops = useRef<THREE.InstancedMesh>(null);
  const dropState = useMemo(() => Array.from({ length: 28 }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0 })), []);

  const cast = (): null | { p: V3; d: V3 } => {
    const tooth = sceneRefs.tooth, frame = sceneRefs.toothFrame;
    if (!tooth || !frame) return null;
    _ray.setFromCamera(st.current.ndc, camera);
    (_ray as any).firstHitOnly = true;
    const hits = _ray.intersectObjects(tooth.children.filter((c) => (c as any).userData.tooth), false);
    if (!hits.length) return null;
    _inv.copy(frame.matrixWorld).invert();
    const p = hits[0].point.clone().applyMatrix4(_inv);
    return { p: [p.x, p.y, p.z], d: burDir() };
  };

  useEffect(() => {
    const el = gl.domElement as HTMLCanvasElement;
    const setNdc = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      st.current.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    };
    const down = (e: PointerEvent) => {
      if (e.button !== 0 || (e as any).isPrimary === false) return;
      setNdc(e);
      const h = cast();
      if (h) {
        st.current.down = true;
        st.current.hit = h;
        if (controls) controls.enabled = false;
        el.setPointerCapture(e.pointerId);
        haptic(10);
      }
    };
    const move = (e: PointerEvent) => { setNdc(e); if (!st.current.down) st.current.hit = cast(); };
    const up = () => {
      st.current.dwell = 0; st.current.last = null;
      if (st.current.down) {
        st.current.down = false;
        if (controls) controls.enabled = true;
        st.current.dirty = true;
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
  }, [gl, camera, controls, session]);

  useFrame((state, dt) => {
    const s = st.current;
    const bur = BURS.find((b) => b.id === burId) ?? BURS[0];
    const now = state.clock.elapsedTime;
    if (s.down) {
      const h = cast();
      if (h) {
        s.hit = h;
        // dwell: holding still lets the bur sink; moving sweeps laterally at the current depth
        const moved = s.last ? Math.hypot(h.p[0] - s.last[0], h.p[1] - s.last[1], h.p[2] - s.last[2]) : 0;
        s.last = h.p;
        s.dwell = moved > 0.4 ? 0 : s.dwell + dt;
        let rate = bur.mmPerSecond;
        if (s.inChamber) rate *= s.dwell > 1.2 ? 0.35 : 0.05; // after the "drop", stop sinking unless you insist
        const step = Math.min(dt, 0.05) * rate;
        const a: V3 = [h.p[0] - h.d[0] * 0.25, h.p[1] - h.d[1] * 0.25, h.p[2] - h.d[2] * 0.25];
        const b: V3 = [h.p[0] + h.d[0] * step, h.p[1] + h.d[1] * step, h.p[2] + h.d[2] * step];
        const opts = bur.safeTip ? { noCutBelowZ: session.model.spec.chamber.v.floorZ + 0.3 } : undefined;
        const changed = carveStrokes(session, [{ a, b, r: bur.radius, opts }]);
        if (!s.inChamber && session.grid.sample(session.grid.pulp0, b[0], b[1], b[2]) < 0) {
          s.inChamber = true;
          haptic([30, 40, 60]);
          toast('Drop felt: you are in the pulp chamber. Now unroof sideways, do not go deeper.', 'good');
        }
        if (changed) {
          s.strokes++;
          s.dirty = true;
          if (now - s.lastBuzz > 0.12) { haptic(12); s.lastBuzz = now; }
          // water spray
          for (const dr of dropState) if (dr.life <= 0 && Math.random() < 0.35) {
            dr.p.set(h.p[0], h.p[1], h.p[2]);
            dr.v.set((Math.random() - 0.5) * 30, (Math.random() - 0.5) * 30, 10 + Math.random() * 25);
            dr.life = 0.35 + Math.random() * 0.3;
          }
        }
      }
    }
    if (s.dirty && now - s.lastMetrics > 0.35) {
      s.lastMetrics = now;
      s.dirty = false;
      patch('access', { strokes: s.strokes, metrics: computeAccessMetrics(session.grid, session.model) });
    }
    // instrument follows the hit point; bur spins
    if (tool.current) {
      const h = s.hit;
      if (h) {
        tool.current.visible = true;
        tool.current.position.set(h.p[0], h.p[1], h.p[2]);
        tool.current.quaternion.copy(alignZ([-h.d[0], -h.d[1], -h.d[2]]));
      } else tool.current.visible = false;
    }
    if (spin.current) spin.current.rotation.z += dt * (s.down ? 60 : 4);
    if (drops.current) {
      const m = new THREE.Matrix4();
      dropState.forEach((dr, i) => {
        if (dr.life > 0) {
          dr.life -= dt;
          dr.v.z -= 60 * dt;
          dr.p.addScaledVector(dr.v, dt * 0.25);
          const sc = Math.max(0, dr.life) * 0.5;
          m.makeScale(sc, sc, sc).setPosition(dr.p);
        } else m.makeScale(0, 0, 0);
        drops.current!.setMatrixAt(i, m);
      });
      drops.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      {guide && <GhostOutline />}
      <group ref={tool} visible={false}>
        <group ref={spin}>
          <Airotor bur={burId as any} />
        </group>
      </group>
      <instancedMesh ref={drops} args={[undefined, undefined, 28]} raycast={() => {}}>
        <sphereGeometry args={[0.35, 8, 6]} />
        <meshPhysicalMaterial color="#e6f7ff" transmission={0.8} roughness={0.05} thickness={0.3} />
      </instancedMesh>
    </group>
  );
}
