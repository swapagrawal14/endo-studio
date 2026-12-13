import { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { useApp } from '../../../../core/store';
import type { V3 } from '../../../../core/types';
import { getSession } from '../../../../anatomy/session';
import type { CanalModel, ToothModel } from '../../../../anatomy/toothModel';
import { materials } from '../../../../render/materials';
import { canalContexts } from '../08-cone-fit/ctx';
import { Along, conePath } from '../08-cone-fit/Scene';
import { started } from './grade';
import { fillSpan, toObtInput, useObturation } from './live';
import { pluggerLimitShort, spreaderReach } from './model';

/** Points along a canal between two lengths from the reference point (tip = last point). */
export function spanPath(model: ToothModel, cm: CanalModel, from: number, to: number, n = 60): V3[] {
  const pts: V3[] = [];
  for (let i = 0; i <= n; i++) {
    const len = from + ((to - from) * i) / n;
    if (len <= cm.canalLen) pts.push(cm.tube.at(Math.max(0, Math.min(1, model.tAtLength(cm, len)))).p);
    else {
      const { p, tan } = cm.tube.at(1);
      const ex = len - cm.canalLen;
      pts.push([p[0] + tan[0] * ex, p[1] + tan[1] * ex, p[2] + tan[2] * ex]);
    }
  }
  return pts;
}

let hot: THREE.MeshPhysicalMaterial | null = null;
const hotTip = () => (hot ??= new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#ffd2a8'), metalness: 0.7, roughness: 0.25, emissive: new THREE.Color('#ff5a14'), emissiveIntensity: 1.4 }));

export function Scene() {
  const fdi = useApp((s) => s.proc.case.fdi);
  const variantId = useApp((s) => s.proc.case.variantId);
  const proc = useApp((s) => s.proc);
  const canals = useObturation((s) => s.canals);
  const global = useObturation((s) => s.global);
  const showEv = useObturation((s) => s.show);
  const { model } = getSession(fdi, variantId);
  const M = materials();
  const ctx = useMemo(() => canalContexts(model, proc), [model, proc.canals, proc.shaping]);
  const input = useMemo(() => toObtInput(ctx, proc.canals.canals, canals, global, false), [ctx, proc.canals, canals, global]);

  // gutta-percha mass in each canal, and the master cone where nothing is compacted yet
  const bodies = useMemo(() => input.canals.flatMap((c) => {
    const cm = model.canals.find((m) => m.spec.id === c.id);
    if (!cm) return [];
    const span = started(c, global) ? fillSpan(c, global) : null;
    if (span && span.to > span.from + 0.2) {
      return [{ key: `f:${c.id}:${span.from.toFixed(2)}:${span.to}`, path: spanPath(model, cm, span.from, span.to), d0: c.prep.size / 100, taper: c.prep.taper }];
    }
    if (c.cone) return [{ key: `c:${c.id}:${c.cone.length}`, path: conePath(cm, c.cone.length), d0: c.cone.size / 100, taper: c.cone.taper }];
    return [];
  }), [input, model, global]);

  // the instrument just used: a spreader beside the cone, or a glowing heat plugger
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!showEv || showEv.kind === 'backfill') return;
    setVisible(true);
    const t = setTimeout(() => setVisible(false), 1300);
    return () => clearTimeout(t);
  }, [showEv]);
  const tool = useMemo(() => {
    if (!showEv) return null;
    const c = input.canals.find((x) => x.id === showEv.canalId);
    const cm = model.canals.find((m) => m.spec.id === showEv.canalId);
    if (!c || !cm) return null;
    if (showEv.kind === 'spreader') {
      const r = c.lateral;
      const at = c.prep.wl - spreaderReach(r?.firstSpreaderShort ?? 2, Math.max(0, (r?.accessory ?? 1) - 1));
      return { path: conePath(cm, at, 24), d0: 0.25, taper: 0.04, mat: M.steel };
    }
    const depth = showEv.kind === 'sear' ? cm.refToOrifice + 0.3
      : c.prep.wl - Math.max(c.warm?.downpackShort ?? 5, pluggerLimitShort(c.prep));
    return { path: conePath(cm, Number.isFinite(depth) ? depth : cm.refToOrifice + 2, 24), d0: 0.5, taper: 0.03, mat: hotTip() };
  }, [showEv, input, model]);

  return (
    <group>
      {bodies.map((b) => <Along key={b.key} path={b.path} d0={b.d0} taper={b.taper} material={M.gp} />)}
      {visible && tool && <Along path={tool.path} d0={tool.d0} taper={tool.taper} material={tool.mat} renderOrder={7} />}
    </group>
  );
}
