import { Suspense, useEffect, useMemo, useRef, type ComponentType } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { CameraControls, Environment, Lightformer } from '@react-three/drei';
import { Bloom, EffectComposer, N8AO, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';
import './bvh';
import { useApp } from '../core/store';
import type { SceneFocus } from '../core/types';
import { getSession } from '../anatomy/session';
import { ToothMesh } from './ToothMesh';
import { Pulp } from './Pulp';
import { Periodontium } from './Periodontium';
import { studioBackdrop } from './Backdrop';
import { toothMatrix } from './frame';
import { cameraFor } from './cameraPresets';
import { sceneRefs } from './refs';
import { DamSheet } from './Dam';

function Backdrop() {
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    const t = studioBackdrop();
    scene.background = t;
    return () => t.dispose();
  }, [scene]);
  return null;
}

function StudioLights() {
  return (
    <>
      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={3.2} position={[0, 6, 2]} rotation-x={Math.PI / 2} scale={[10, 6, 1]} color="#ffffff" />
        <Lightformer form="rect" intensity={1.6} position={[-6, 1, 3]} rotation-y={Math.PI / 2} scale={[8, 3, 1]} color="#eaf7ff" />
        <Lightformer form="rect" intensity={1.4} position={[6, 1, 2]} rotation-y={-Math.PI / 2} scale={[8, 3, 1]} color="#fff4ea" />
        <Lightformer form="ring" intensity={2.2} position={[0, 1, -6]} scale={4} color="#7fdcff" />
        <Lightformer form="rect" intensity={0.8} position={[0, -6, 0]} rotation-x={-Math.PI / 2} scale={[10, 10, 1]} color="#5aa8ff" />
      </Environment>
      <ambientLight intensity={0.15} />
      <directionalLight position={[20, 40, 30]} intensity={1.6} color="#ffffff" />
      <directionalLight position={[-30, 10, -20]} intensity={0.9} color="#8fe3ff" />
    </>
  );
}

function CameraRig({ focus }: { focus: SceneFocus }) {
  const ref = useRef<CameraControls>(null);
  const fdi = useApp((s) => s.proc.case.fdi);
  const variantId = useApp((s) => s.proc.case.variantId);
  const stepIndex = useApp((s) => s.stepIndex);
  const cutaway = useApp((s) => s.view.cutaway);
  const size = useThree((s) => s.size);
  const spec = getSession(fdi, variantId).model.spec;
  useEffect(() => {
    const preset = cutaway && focus.camera !== 'occlusal' && focus.camera !== 'lingual' ? 'cutaway' : focus.camera;
    const [p, t] = cameraFor(preset, spec, size.width / Math.max(1, size.height));
    ref.current?.setLookAt(p[0], p[1], p[2], t[0], t[1], t[2], true);
  }, [focus.camera, fdi, stepIndex, cutaway, size.width, size.height]);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  useEffect(() => {
    (window as any).__endoCamera = ref.current;
    const desktop = size.width >= 900;
    if (desktop) {
      // keep the subject centred in the free space between the step rail and the panel (desktop)
      const panel = size.width >= 1180 ? 434 : 374;
      camera.setViewOffset(size.width, size.height, (panel - 224) / 2, 0, size.width, size.height);
      camera.updateProjectionMatrix();
      return;
    }
    // mobile: fit the subject into the free band between the overlays at the top
    // (top bar, step rail, hud) and the top of the bottom sheet, re-measured as the sheet moves
    let last = '';
    const fit = () => {
      const W = size.width, H = size.height;
      let top = 0;
      for (const sel of ['.topbar', '.rail', '.hud']) {
        const el = document.querySelector(sel);
        if (!el) continue;
        const b = el.getBoundingClientRect();
        if (b.height > 0 && b.top < H * 0.5) top = Math.max(top, b.bottom);
      }
      const sheet = document.querySelector('.panel');
      const sb = sheet?.getBoundingClientRect();
      const bottom = sb && sb.height > 0 ? Math.min(H, sb.top) : H;
      const free = Math.max(H * 0.22, bottom - top - 12);
      // an instrument standing out of the crown (irrigation syringe, files) needs head-room above the tooth
      const tall = focus.instrument === 'syringe' ? 0.12 : 0;
      const yc = top + 6 + free / 2 + tall * free;
      // s > 1 renders a larger slice of the virtual frame (zooms out) so the subject fits the band;
      // the presets already leave a margin, so only partly, and capped so a tall sheet does not shrink the tooth to a speck
      const sc = Math.min(1.5, Math.max(1, (0.5 * H) / free)) * (1 + tall);
      const key = `${W}x${H}:${Math.round(yc)}:${sc.toFixed(3)}`;
      if (key === last) return;
      last = key;
      camera.setViewOffset(W, H, W / 2 - (sc * W) / 2, H / 2 - sc * yc, sc * W, sc * H);
      camera.updateProjectionMatrix();
    };
    fit();
    const id = window.setInterval(fit, 200);
    return () => window.clearInterval(id);
  }, [size.width, size.height, camera, focus.instrument]);
  return <CameraControls ref={ref} makeDefault minDistance={14} maxDistance={140} smoothTime={0.45} dollySpeed={0.6} />;
}

function ToothFrame({ focus, StepScene }: { focus: SceneFocus; StepScene?: ComponentType }) {
  const fdi = useApp((s) => s.proc.case.fdi);
  const variantId = useApp((s) => s.proc.case.variantId);
  const xray = useApp((s) => s.view.xray);
  const damPlaced = useApp((s) => s.proc.isolation.damPlaced);
  const spec = getSession(fdi, variantId).model.spec;
  const matrix = useMemo(() => toothMatrix(spec), [spec]);
  const group = useRef<THREE.Group>(null);
  useEffect(() => {
    const g = group.current!;
    g.matrixAutoUpdate = false;
    g.matrix.copy(matrix);
    g.matrixWorldNeedsUpdate = true;
    sceneRefs.toothFrame = g;
  }, [matrix]);
  const enamel = xray ? 'ghost' : focus.enamel;
  const canals = xray && focus.canals === 'hidden' ? 'highlight' : focus.canals;
  const pulp = xray && focus.pulp === 'hidden' ? 'highlight' : focus.pulp;
  return (
    <group ref={group}>
      <ToothMesh mode={enamel} />
      <Pulp pulpMode={pulp} canalMode={canals} />
      <Periodontium gingiva={xray ? 'hidden' : focus.gingiva} bone={xray ? 'hidden' : focus.bone} />
      {damPlaced && focus.dam !== 'hidden' && !xray && <DamSheet z={0.6} />}
      {StepScene && <StepScene />}
    </group>
  );
}

function ToneSync() {
  const lite = useApp((s) => s.view.lite);
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    gl.toneMapping = lite ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
    gl.toneMappingExposure = 1.0;
  }, [lite, gl]);
  return null;
}

function Post() {
  const lite = useApp((s) => s.view.lite);
  if (lite) return null;
  return (
    <EffectComposer multisampling={4}>
      <N8AO aoRadius={1.6} intensity={1.6} distanceFalloff={0.6} halfRes />
      <Bloom mipmapBlur intensity={0.38} luminanceThreshold={0.82} luminanceSmoothing={0.2} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <Vignette offset={0.32} darkness={0.42} />
    </EffectComposer>
  );
}

export function Stage({ focus, StepScene }: { focus: SceneFocus; StepScene?: ComponentType }) {
  const lite = useApp((s) => s.view.lite);
  return (
    <Canvas
      className="stage"
      dpr={[1, 2]}
      camera={{ fov: 30, near: 0.5, far: 1000, position: [26, 10, 44] }}
      gl={{ antialias: lite, preserveDrawingBuffer: true, toneMapping: lite ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping, localClippingEnabled: true } as any}
      onCreated={({ gl }) => { gl.localClippingEnabled = true; }}
    >
      <Backdrop />
      <StudioLights />
      <CameraRig focus={focus} />
      <Suspense fallback={null}>
        <ToothFrame focus={focus} StepScene={StepScene} />
      </Suspense>
      <ToneSync />
      <Post />
    </Canvas>
  );
}
