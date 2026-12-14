import { useEffect, useState } from 'react';
import type { CanalProgress, StepPanelProps } from '../../../../core/types';
import { useApp } from '../../../../core/store';
import { getSession } from '../../../../anatomy/session';
import { CLINICAL, ISO_COLOURS } from '../../../../data/clinical';
import { Icon } from '../../../../ui/Icon';
import { Tip } from '../../../../ui/Tip';
import { Radiograph } from '../../../../ui/Radiograph';
import { haptic } from '../../../../ui/haptics';
import { demoRegistry } from '../../../../core/testHooks';
import { demoResult } from '../../../../core/scoring';
import { ApexLocator } from './ApexLocator';
import { gradeWL, idealWL, locatorReading, shortOfApex } from './grade';

export function Panel({ onComplete }: StepPanelProps) {
  const fdi = useApp((s) => s.proc.case.fdi);
  const variantId = useApp((s) => s.proc.case.variantId);
  const cs = useApp((s) => s.proc.canals);
  const active = useApp((s) => s.activeCanal);
  const setActive = useApp((s) => s.setActiveCanal);
  const patch = useApp((s) => s.patch);
  const toast = useApp((s) => s.showToast);
  const { model } = getSession(fdi, variantId);
  const found = model.canals.filter((c) => cs.canals[c.spec.id]?.found);
  const list = found.length ? found : model.canals;
  const cur = list.find((c) => c.spec.id === active) ?? list[0];
  const p = cs.canals[cur.spec.id] ?? { found: false, negotiated: false };
  const estimate = +(model.canals.reduce((m, c) => Math.max(m, c.apexLen), 0) - 1).toFixed(1);
  const depth = p.wlDepth ?? Math.round((cur.canalLen - 3) * 2) / 2;
  const reading = locatorReading(cur, depth);
  const [xray, setXray] = useState<null | { key: number }>(null);

  const setCanal = (id: string, v: Partial<CanalProgress>) => {
    const st = useApp.getState().proc.canals;
    patch('canals', { canals: { ...st.canals, [id]: { ...{ found: true, negotiated: true }, ...st.canals[id], ...v } as CanalProgress } });
  };
  useEffect(() => {
    // every found canal gets a measuring file parked 3 mm short of the foramen to start with
    for (const c of list) if (cs.canals[c.spec.id]?.wlDepth === undefined && cs.canals[c.spec.id]?.wl === undefined) setCanal(c.spec.id, { wlDepth: Math.round((c.canalLen - 3) * 2) / 2, wlFile: 15 });
    if (!active || !list.some((c) => c.spec.id === active)) setActive(list[0].spec.id);
  }, [fdi, variantId]);

  const move = (d: number) => {
    const nd = Math.max(8, Math.min(cur.apexLen + 3, +(d).toFixed(1)));
    setCanal(cur.spec.id, { wlDepth: nd });
    const r = locatorReading(cur, nd);
    if (r <= 0.5 && !cs.locatorUsed) patch('canals', { locatorUsed: true });
    if (r < 0) haptic([50, 30, 50]); else if (r <= 0.5) haptic(20); else haptic(4);
  };
  const exposures = cs.wlExposures ?? 0;
  const overlay = { files: list.map((c) => { const q = cs.canals[c.spec.id]; return { canalId: c.spec.id, lengthMm: q?.wlDepth ?? q?.wl ?? c.canalLen - 3, size: q?.wlFile ?? 15 }; }), cariesRemoved: true };

  demoRegistry.wl = () => {
    const st = useApp.getState().proc.canals;
    const canals = { ...st.canals };
    for (const c of list) canals[c.spec.id] = { ...canals[c.spec.id], found: true, negotiated: true, wl: idealWL(c), wlDepth: idealWL(c), wlFile: 15, wlRadiographTaken: true };
    const s = { ...st, canals, wlExposures: 1, locatorUsed: true };
    patch('canals', s);
    onComplete(demoResult(gradeWL(s, model.canals)));
  };

  return (
    <div className="stack">
      <div className="card est">
        <Icon name="radiology" />
        <span>Estimated length from the pre-op IOPA: <b>{estimate} mm</b> <span className="muted">(tooth length − 1 mm)</span></span>
        <Tip src={CLINICAL.wlShortOfRadiographicApex.src} loc={CLINICAL.wlShortOfRadiographicApex.loc}>{CLINICAL.wlShortOfRadiographicApex.note} Reference point: the cusp tip (or incisal edge) the rubber stop rests on.</Tip>
      </div>
      <div className="orifices">
        {list.map((c) => {
          const q = cs.canals[c.spec.id];
          return (
            <button key={c.spec.id} className={`orf found${cur.spec.id === c.spec.id ? ' on' : ''}`} onClick={() => setActive(c.spec.id)} data-canal={c.spec.id}>
              <Icon name={q?.wl !== undefined ? 'check_circle' : 'straighten'} fill={q?.wl !== undefined} /> {c.spec.id}{q?.wl !== undefined ? ` ${q.wl}` : ''}
            </button>
          );
        })}
      </div>
      <div className="wl-grid">
        <ApexLocator reading={reading} />
        <div className="stack wl-ctrl">
          <div className="field">
            <div className="label" style={{ margin: 0 }}>{cur.spec.label} · file depth</div>
            <div className="depth-row">
              <button className="icon-btn" aria-label="Withdraw 0.5 mm" onClick={() => move(depth - 0.5)}><Icon name="arrow_upward" /></button>
              <span className="val big">{depth.toFixed(1)} mm</span>
              <button className="icon-btn" aria-label="Advance 0.5 mm" data-testid="advance" onClick={() => move(depth + 0.5)}><Icon name="vertical_align_bottom" /></button>
            </div>
            <input type="range" min={8} max={+(cur.apexLen + 3).toFixed(1)} step={0.5} value={depth} onChange={(e) => move(+e.target.value)} aria-label="File depth" />
          </div>
          <div className="files">
            {[10, 15, 20].map((n) => (
              <button key={n} className={`file-chip${(p.wlFile ?? 15) === n ? ' on' : ''}`} onClick={() => setCanal(cur.spec.id, { wlFile: n })}><i style={{ background: ISO_COLOURS[n].hex }} />#{n}</button>
            ))}
          </div>
          <button className="btn ghost full" data-testid="set-stop" onClick={() => { setCanal(cur.spec.id, { wl: depth }); toast(`${cur.spec.id}: stop set at ${depth.toFixed(1)} mm`, 'good'); haptic([8, 20, 8]); }}>
            <Icon name="target" /> Set rubber stop here
          </button>
        </div>
      </div>
      <button className="btn ghost full" data-testid="wl-xray" onClick={() => { patch('canals', { wlExposures: exposures + 1 }); setXray({ key: Date.now() }); haptic(30); }}>
        <Icon name="photo_camera" /> Take a WL radiograph ({exposures} so far)
      </button>
      {xray && (
        <>
          <Radiograph overlay={overlay} caption="Working-length IOPA, files in place" />
          <div className="card measure">
            {list.map((c) => {
              const q = cs.canals[c.spec.id];
              const d = shortOfApex(c, q?.wlDepth ?? q?.wl ?? c.canalLen - 3);
              return <div key={c.spec.id}><b>{c.spec.id}</b> file tip {d >= 0 ? `${d.toFixed(1)} mm short of` : `${Math.abs(d).toFixed(1)} mm beyond`} the radiographic apex</div>;
            })}
          </div>
        </>
      )}
      <button className="btn primary full" data-testid="confirm" disabled={!list.some((c) => cs.canals[c.spec.id]?.wl !== undefined)} onClick={() => onComplete(gradeWL(useApp.getState().proc.canals, model.canals))}>
        <Icon name="fact_check" /> Confirm working lengths
      </button>
    </div>
  );
}
