import { useMemo } from 'react';
import * as THREE from 'three';
import { useApp } from '../core/store';
import type { LayerMode } from '../core/types';
import { getSession } from '../anatomy/session';
import { polygonize } from '../anatomy/mc';
import { lerp, smax, smin, smoothstep } from '../anatomy/sdf';
import { materials, clipPlane } from './materials';
import type { ToothModel } from '../anatomy/toothModel';

const cache = new Map<string, { gum: THREE.BufferGeometry; bone: THREE.BufferGeometry }>();

function geo(p: { positions: Float32Array; normals: Float32Array }) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p.positions, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(p.normals, 3));
  return g;
}

/** Gingiva (free + attached, scalloped) and alveolar bone around the root, both as SDF meshes. */
export function buildPeriodontium(model: ToothModel) {
  const c = model.spec.crown.v;
  const ant = model.spec.isAnterior;
  const a0 = c.mdCrown / 2 + 2.2, b0 = c.blCervix / 2 + 1.5;
  let maxRoot = 0;
  for (const r of model.roots) maxRoot = Math.max(maxRoot, -r.apex[2]);
  const crest = -1.8; // alveolar crest ~1.5-2 mm below the CEJ
  // gingival cuff: a wet sleeve that hugs the cervix, thicker towards the attached gingiva,
  // scalloped (higher interproximally), fading out below like a specimen
  const gum = (x: number, y: number, z: number) => {
    const o = model.outer(x, y, z);
    if (o > 4) return o - 3;
    const ax = Math.abs(x) / (c.mdCervix / 2 + 0.6);
    const margin = 0.9 + (ant ? 2.4 : 1.5) * smoothstep(0.55, 1.05, ax);
    const thick = 0.3 + 1.35 * smoothstep(margin, margin - 4.0, z);
    let d = o - thick;
    d = smax(d, -(o - 0.12), 0.25);
    d = smax(d, z - margin, 0.7);
    d = smax(d, -z - 6.0, 2.2);
    return d;
  };
  const bone = (x: number, y: number, z: number) => {
    const o = model.outer(x, y, z);
    if (o > 5) return o - 4;
    const thick = 1.6 + 0.6 * smoothstep(crest, crest - 6, z);
    let d = o - thick;
    d = smax(d, -(o - 0.22), 0.15); // PDL space ~0.2 mm
    d = smax(d, z - crest + 0.3 * Math.abs(y) * 0, 0.8);
    d = smax(d, -z - (maxRoot + 3.0), 1.5);
    return d;
  };
  const B = model.bounds;
  void a0; void b0;
  return {
    gum: geo(polygonize(gum, [B.min[0] - 2.6, B.min[1] - 2.6, -9], [B.max[0] + 2.6, B.max[1] + 2.6, 5], 0.22)),
    bone: geo(polygonize(bone, [B.min[0] - 3, B.min[1] - 3, B.min[2] - 3.5], [B.max[0] + 3, B.max[1] + 3, 1], 0.34)),
  };
}

export function Periodontium({ gingiva, bone }: { gingiva: LayerMode; bone: LayerMode }) {
  const fdi = useApp((s) => s.proc.case.fdi);
  const variantId = useApp((s) => s.proc.case.variantId);
  const cutaway = useApp((s) => s.view.cutaway);
  const { model } = getSession(fdi, variantId);
  const M = materials();
  const g = useMemo(() => {
    const k = `${fdi}:${variantId}`;
    let v = cache.get(k);
    if (!v) { v = buildPeriodontium(model); cache.set(k, v); }
    return v;
  }, [fdi, variantId, model]);
  const planes = cutaway ? [clipPlane] : [];
  M.gingiva.clippingPlanes = planes; M.bone.clippingPlanes = planes;
  M.gingivaGhost.clippingPlanes = planes; M.boneGhost.clippingPlanes = planes;
  void lerp; void smin;
  return (
    <group>
      {gingiva !== 'hidden' && <mesh geometry={g.gum} material={gingiva === 'ghost' ? M.gingivaGhost : M.gingiva} renderOrder={gingiva === 'ghost' ? 6 : 0} raycast={() => {}} />}
      {bone !== 'hidden' && <mesh geometry={g.bone} material={bone === 'ghost' ? M.boneGhost : M.bone} renderOrder={bone === 'ghost' ? 6 : 0} raycast={() => {}} />}
    </group>
  );
}
