/**
 * IOPA for the pulp-therapy cases: the shared radiograph generator, plus the case's caries, the
 * successor bud under a primary molar, the capping / pulpotomy material, canal pastes, the MTA
 * apical plug and the restoration, all drawn through the generator's `draw` hook.
 */
import { useEffect, useRef, useState } from 'react';
import { useApp } from '../../core/store';
import type { V3 } from '../../core/types';
import { getSession } from '../../anatomy/session';
import { renderRadiograph, type XrayCase, type XrayOverlay } from '../../render/xray';
import { MATERIALS } from '../../data/pulpTherapy';
import { SUCCESSORS } from '../../data/pulpTeeth';
import { getTooth } from '../../data/teeth';
import { Icon } from '../../ui/Icon';
import { family } from './procedures';
import { usePulp, useCurrentCase, useProc } from './state';

type Pt = (p: V3) => [number, number];

function polyAlong(path: V3[], fromEnd: number, toEnd: number): V3[] {
  // points of a polyline between distances (measured back from the terminus) fromEnd > toEnd
  const seg: number[] = [0];
  for (let i = 1; i < path.length; i++) seg.push(seg[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1], path[i][2] - path[i - 1][2]));
  const L = seg[seg.length - 1];
  const a = Math.max(0, L - fromEnd), b = Math.min(L, L - toEnd);
  const at = (d: number): V3 => {
    let i = 1;
    while (i < seg.length - 1 && seg[i] < d) i++;
    const t = (d - seg[i - 1]) / Math.max(1e-6, seg[i] - seg[i - 1]);
    const p = path[i - 1], q = path[i];
    return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
  };
  const out: V3[] = [];
  for (let k = 0; k <= 20; k++) out.push(at(a + ((b - a) * k) / 20));
  return out;
}

function stroke(g: CanvasRenderingContext2D, P: Pt, pts: V3[], width: number, alpha: number) {
  g.strokeStyle = `rgba(255,255,255,${alpha})`;
  g.lineWidth = width;
  g.lineCap = 'round';
  g.beginPath();
  pts.forEach((p, i) => { const [x, y] = P(p); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
  g.stroke();
}

function band(g: CanvasRenderingContext2D, P: Pt, halfW: number, z0: number, z1: number, alpha: number) {
  const a = P([halfW, 0, z0]), b = P([-halfW, 0, z1]);
  g.fillStyle = `rgba(255,255,255,${alpha})`;
  g.fillRect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));
}

export function PulpXray({ caption, compact }: { caption?: string; compact?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const fdi = useApp((s) => s.proc.case.fdi);
  const variantId = useApp((s) => s.proc.case.variantId);
  const c = useCurrentCase();
  const proc = useProc();
  const st = usePulp();
  const [busy, setBusy] = useState(true);
  const key = JSON.stringify([fdi, variantId, c.id, proc, st.prep, st.hemo, st.mat, st.rest, st.done]);
  useEffect(() => {
    setBusy(true);
    const id = requestAnimationFrame(() => {
      const s = getSession(fdi, variantId);
      const spec = s.model.spec;
      const ch = spec.chamber.v;
      const L = spec.crown.v.length;
      const fam = family(proc);
      const done = st.done;
      const xc: XrayCase = { lesionMm: c.xray.lesionMm, deepCaries: false, restoration: done.restore ? 'none' : c.xray.restoration, pdlWidening: c.xray.lesionMm > 0 };
      const restMap = { ssc: 'crown', composite: 'composite', amalgam: 'amalgam', gicTemp: 'temporary', postCoreCrown: 'crown' } as const;
      const ov: XrayOverlay = {
        restoration: done.restore && st.rest.restoration ? restMap[st.rest.restoration] : null,
        draw: (g, P, ppm) => {
          // successor bud: radiolucent crypt with the developing enamel cap toward the primary tooth
          const bud = SUCCESSORS[spec.fdi];
          if (bud && spec.primary) {
            const [cx, cy] = P(bud.center);
            g.fillStyle = 'rgba(0,0,0,0.28)';
            g.beginPath(); g.ellipse(cx, cy, bud.radii[0] * ppm, bud.radii[2] * ppm, 0, 0, Math.PI * 2); g.fill();
            const [kx, ky] = P([bud.center[0], bud.center[1], bud.center[2] + bud.radii[2] * 0.25]);
            g.fillStyle = 'rgba(255,255,255,0.55)';
            g.beginPath(); g.ellipse(kx, ky, bud.radii[0] * 0.78 * ppm, bud.radii[2] * 0.62 * ppm, 0, 0, Math.PI * 2); g.fill();
          }
          // caries before the prep step
          if (!done.prep && c.xray.caries !== 'none') {
            const deep = c.xray.caries === 'exposure';
            const [x, y] = P([ch.halfMD * 0.75, 0, ch.roofZ + (deep ? 0.5 : 1.3)]);
            const [, y2] = P([ch.halfMD * 0.75, 0, L]);
            g.fillStyle = 'rgba(0,0,0,0.5)';
            g.beginPath(); g.ellipse(x, (y + y2) / 2, 1.8 * ppm, Math.abs(y2 - y) / 2 + ppm * 0.4, 0, 0, Math.PI * 2); g.fill();
          }
          const orificeZ = s.model.canals.length ? s.model.canals[0].spec.orifice[2] : ch.floorZ;
          const m = st.mat.material && st.mat.material !== 'none' ? MATERIALS[st.mat.material] : null;
          const op = (k: number) => Math.min(0.9, k * 0.85);
          if (done.material && m) {
            if (fam === 'canal') {
              for (const cm of s.model.canals) {
                const r = Math.max(cm.spec.rApex, 0.35);
                if (proc === 'apexification') {
                  const end = st.prep.wlShortMm;
                  const plug = ['mta', 'biodentine'].includes(st.mat.material!) ? st.mat.layerMm : 99;
                  stroke(g, P, polyAlong(cm.spec.path, end + plug, end), r * 2 * ppm, op(m.radiopaque));
                  if (done.restore) stroke(g, P, polyAlong(cm.spec.path, 99, end + plug), r * 1.6 * ppm, 0.85);
                } else {
                  const end = st.prep.wlShortMm - st.mat.fillMm;
                  stroke(g, P, polyAlong(cm.spec.path, 99, Math.max(-3, end)), Math.max(0.5, cm.spec.rOrifice) * 1.6 * ppm, op(m.radiopaque));
                }
              }
            } else if (proc === 'pulpotomyPrimary' || proc === 'pulpotomyFull') {
              const z0 = orificeZ + Math.max(0, st.prep.levelMm);
              band(g, P, ch.halfMD * 0.9, z0, z0 + st.mat.layerMm, op(m.radiopaque));
              if (st.mat.base && st.mat.base !== 'none') band(g, P, ch.halfMD * 1.0, z0 + st.mat.layerMm, z0 + st.mat.layerMm + 1.5, op(MATERIALS[st.mat.base].radiopaque));
            } else {
              const z0 = proc === 'pulpotomyCvek' ? ch.roofZ - st.prep.depthMm : ch.roofZ + (proc === 'ipc' ? 0.6 : 0);
              band(g, P, Math.min(1.6, ch.halfMD), z0, z0 + Math.max(0.5, st.mat.layerMm), op(m.radiopaque));
              if (st.mat.base && st.mat.base !== 'none') band(g, P, Math.min(2.2, ch.halfMD + 0.4), z0 + st.mat.layerMm, z0 + st.mat.layerMm + 1.2, op(MATERIALS[st.mat.base].radiopaque));
            }
          }
        },
      };
      renderRadiograph(ref.current!, s, xc, ov);
      setBusy(false);
    });
    return () => cancelAnimationFrame(id);
  }, [key]);
  const t = getTooth(c.tooth);
  return (
    <figure className={`xray${compact ? ' compact' : ''}`}>
      <div className="xray-frame">
        <canvas ref={ref} aria-label="Periapical radiograph" />
        {busy && <div className="xray-busy"><Icon name="radiology" /> Exposing…</div>}
        <span className="xray-tag">IOPA · {t.fdi}</span>
      </div>
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}

/** Report-card film. */
export function PulpReportXray() {
  return <PulpXray caption="Post-operative IOPA" compact />;
}
