import { useEffect, useMemo } from 'react';
import type { StepPanelProps } from '../../../../core/types';
import { useApp } from '../../../../core/store';
import { getSession } from '../../../../anatomy/session';
import { ISO_COLOURS } from '../../../../data/clinical';
import { GP_SIZES, GP_TAPERS, OBTURATION as O } from '../../../../data/obturation';
import { Radiograph } from '../../../../ui/Radiograph';
import { Icon } from '../../../../ui/Icon';
import { Tip } from '../../../../ui/Tip';
import { haptic } from '../../../../ui/haptics';
import { demoRegistry } from '../../../../core/testHooks';
import { demoResult } from '../../../../core/scoring';
import { canalContexts, type CanalCtx } from './ctx';
import { pointReading, seatCone, type ConeStatus } from './fit';
import { gradeConeFit, STATUS_LABEL, type ConeFitCanal } from './grade';
import { blankCanal, useConeFit, type ConeFitCanalLive } from './live';
import './steps.css';

const tp = (t: number) => `.${String(Math.round(t * 100)).padStart(2, '0')}`;

export function canalDot(l: ConeFitCanalLive | undefined): string {
  if (!l) return '';
  if (l.seat?.status === 'buckled' || l.seat?.status === 'long') return 'bad';
  if (l.seat && l.readings[l.readings.length - 1] === 'dry' && l.seat.status === 'ok' && l.seat.tugBack) return 'done';
  return l.points || l.seat ? 'part' : '';
}

export function toInput(ctx: CanalCtx[], live: Record<string, ConeFitCanalLive>, xrayTaken: boolean) {
  const canals: ConeFitCanal[] = ctx.map((c) => {
    const l = live[c.id] ?? blankCanal();
    return {
      id: c.id, label: c.label, geom: c.geom, prep: c.prep, assumed: c.assumed,
      points: l.points, lastPoint: l.readings[l.readings.length - 1],
      cone: l.choice && l.seat ? { choice: l.choice, seat: l.seat } : undefined,
      tugChecked: l.tugChecked, reading: l.reading,
    };
  });
  return { canals, xrayTaken };
}

export function Panel({ onComplete }: StepPanelProps) {
  const fdi = useApp((s) => s.proc.case.fdi);
  const variantId = useApp((s) => s.proc.case.variantId);
  const proc = useApp((s) => s.proc);
  const patch = useApp((s) => s.patch);
  const toast = useApp((s) => s.showToast);
  const active = useApp((s) => s.activeCanal);
  const setActive = useApp((s) => s.setActiveCanal);
  const live = useConeFit();
  const { model } = getSession(fdi, variantId);
  const ctx = useMemo(() => canalContexts(model, proc), [model, proc.canals, proc.shaping]);
  const key = `${fdi}:${variantId}`;
  useEffect(() => { if (live.key !== key) live.reset(key); }, [key]);
  const cur = ctx.find((c) => c.id === active) ?? ctx[0];
  useEffect(() => { if (!ctx.some((c) => c.id === active)) setActive(ctx[0]?.id ?? null); }, [active, ctx]);
  const l = live.canals[cur.id] ?? blankCanal();
  const choice = l.choice ?? { size: cur.prep.size, taper: 0.02, trimMm: 0, markLen: cur.prep.wl };

  /** keep the canals slice (read by obturation and the scene) in step with the live state */
  const persist = (id: string, v: ConeFitCanalLive) => {
    const prev = useApp.getState().proc.canals.canals[id] ?? { found: true, negotiated: true };
    const last = v.readings[v.readings.length - 1];
    patch('canals', {
      canals: {
        ...useApp.getState().proc.canals.canals,
        [id]: {
          ...prev,
          dry: last === 'dry',
          masterCone: v.choice && v.seat ? { size: v.choice.size, taper: v.choice.taper, length: v.seat.tipLen, tugBack: v.seat.tugBack, trimMm: v.choice.trimMm, buckled: v.seat.buckled } : prev.masterCone,
        },
      },
    });
  };
  const update = (v: Partial<ConeFitCanalLive>) => {
    live.up(cur.id, v);
    persist(cur.id, { ...l, ...v });
  };

  const paperPoint = () => {
    const n = l.points + 1;
    const r = pointReading(n, cur.prep.wl, cur.geom);
    haptic(6);
    update({ points: n, readings: [...l.readings, r] });
    live.set({ show: { kind: 'paper', wet: r === 'wet' ? 1 : r === 'damp' ? 0.5 : r === 'bloody' ? 2 : 0, at: Date.now() } });
    if (r === 'dry') toast(`${cur.label}: paper point came out dry`, 'good');
    if (r === 'bloody') toast('Blood on the tip: the canal may be prepared past the constriction', 'error');
  };
  const setChoice = (v: Partial<typeof choice>) => update({ choice: { ...choice, ...v }, seat: undefined, tugChecked: false, reading: undefined });
  const seat = () => {
    const s = seatCone(cur.geom, cur.prep, choice);
    haptic(s.status === 'ok' ? [8, 30, 8] : 30);
    update({ choice, seat: s, tugChecked: false, reading: undefined });
    live.set({ show: { kind: 'cone', at: Date.now() } });
    if (s.buckled) toast('The cone met resistance and buckled', 'error');
  };
  const tug = () => {
    if (!l.seat) return;
    update({ tugChecked: true });
    const t = l.seat.binding === 'apical' ? ['Firm apical tug-back', 'good'] : l.seat.binding === 'coronal' ? ['Grips at the orifice only: false tug-back', 'warn'] : ['No resistance: the cone slides out', 'warn'];
    haptic(l.seat.binding === 'apical' ? [20, 40, 20] : 8);
    toast(`${cur.label}: ${t[0]}`, t[1] as 'good' | 'warn');
  };
  const cones = ctx.flatMap((c) => {
    const s = live.canals[c.id];
    return s?.choice && s.seat ? [{ canalId: c.id, lengthMm: s.seat.tipLen, size: s.choice.size, taper: s.choice.taper, buckleMm: s.seat.buckled ? 0.9 : 0 }] : [];
  });
  const allSeated = ctx.every((c) => live.canals[c.id]?.seat);

  const finish = () => onComplete(gradeConeFit(toInput(ctx, useConeFit.getState().canals, useConeFit.getState().xrayTaken)));
  demoRegistry.conefit = () => {
    for (const c of ctx) {
      const ch = { size: c.prep.size, taper: Math.min(0.02, c.prep.taper), trimMm: 0, markLen: c.prep.wl };
      const s = seatCone(c.geom, c.prep, ch);
      const readings = [1, 2, 3, 4, 5, 6].map((n) => pointReading(n, c.prep.wl, c.geom));
      const k = Math.max(1, readings.indexOf('dry') + 1 || 6);
      const v: ConeFitCanalLive = { points: k, readings: readings.slice(0, k), choice: ch, seat: s, tugChecked: true, reading: s.status };
      useConeFit.getState().up(c.id, v);
      persist(c.id, v);
    }
    useConeFit.getState().set({ xrayTaken: true });
    onComplete(demoResult(gradeConeFit(toInput(ctx, useConeFit.getState().canals, true))));
  };

  const s = l.seat;
  const lastPt = l.readings[l.readings.length - 1];
  return (
    <div className="stack" data-testid="conefit-panel">
      <div className="ob-canals" role="tablist" aria-label="Canal">
        {ctx.map((c) => (
          <button key={c.id} role="tab" aria-selected={c.id === cur.id} className={`ob-canal${c.id === cur.id ? ' on' : ''}`} data-canal={c.id} onClick={() => { haptic(5); setActive(c.id); }}>
            <span className={`ob-dot ${canalDot(live.canals[c.id])}`} />{c.label}
          </button>
        ))}
      </div>
      <div className="ob-readout">
        <div><small>WL</small><b>{cur.prep.wl.toFixed(1)}</b></div>
        <div><small>MAF</small><b>#{cur.prep.size}{tp(cur.prep.taper)}</b></div>
        <div><small>Apex</small><b>{cur.geom.apexLen.toFixed(1)}</b></div>
      </div>

      <section className="ob-sec">
        <h4><span className="n">1</span><span className="grow">Dry with paper points</span>
          <Tip src={O.paperPointToWL.src} loc={O.paperPointToWL.loc}>{O.paperPointToWL.note}</Tip></h4>
        <div className="ob-points" aria-live="polite">
          {l.readings.length === 0 && <span className="muted" style={{ fontSize: 12.5 }}>Canal still wet from the final rinse.</span>}
          {l.readings.map((r, i) => <span key={i} className={`ob-pt ${r}`}><i />{r}</span>)}
        </div>
        <button className="btn ghost full" data-testid="paper-point" onClick={paperPoint}>
          <Icon name="humidity_low" /> Paper point to {cur.prep.wl.toFixed(1)} mm{l.points ? ` · #${l.points + 1}` : ''}
        </button>
        {lastPt === 'dry' && <div className="ob-status ok"><Icon name="check_circle" fill /> Dry. Ready for the master cone.</div>}
      </section>

      <section className="ob-sec">
        <h4><span className="n">2</span><span className="grow">Master cone</span>
          <Tip src="GROSSMAN" loc="Master cone selection">{String(O.coneWithinWLMm.note)} {O.coneTrimMm.note}</Tip></h4>
        <div className="ob-sizes" role="radiogroup" aria-label="Cone size">
          {GP_SIZES.map((z) => (
            <button key={z} className={`ob-size${choice.size === z ? ' on' : ''}`} data-cone={z} style={{ ['--c' as any]: ISO_COLOURS[z]?.hex ?? '#ccc' }} onClick={() => { haptic(5); setChoice({ size: z, trimMm: 0 }); }}>
              <i />#{z}
            </button>
          ))}
        </div>
        <div className="seg" role="radiogroup" aria-label="Cone taper">
          {GP_TAPERS.map((t) => <button key={t} className={choice.taper === t ? 'on' : ''} data-taper={t} onClick={() => setChoice({ taper: t, trimMm: 0 })}>{tp(t)} taper</button>)}
        </div>
        <div className="ob-slider">
          <div className="top"><span>Mark with locking pliers at</span><b>{choice.markLen.toFixed(1)} mm</b></div>
          <input type="range" min={Math.floor(cur.prep.wl - 4)} max={Math.ceil(cur.prep.wl + 3)} step={0.5} value={choice.markLen} aria-label="Cone mark length" data-testid="cone-mark" onChange={(e) => setChoice({ markLen: +e.target.value })} />
          <div className="hint">Pinch the cone at the working length so it cannot be pushed deeper.</div>
        </div>
        <div className="ob-row">
          <button className="btn primary" data-testid="seat-cone" onClick={seat}><Icon name="vertical_align_bottom" /> Seat cone</button>
          <button className="btn ghost" data-testid="trim-cone" onClick={() => setChoice({ trimMm: choice.trimMm + O.coneTrimMm.v })}><Icon name="content_cut" /> Trim {O.coneTrimMm.v} mm{choice.trimMm ? ` (${choice.trimMm})` : ''}</button>
        </div>
        {s && (
          <>
            <div className="ob-readout">
              <div><small>Tip at</small><b className={s.status === 'ok' ? 'ok' : 'bad'}>{s.tipLen.toFixed(1)}</b></div>
              <div><small>vs WL</small><b className={s.status === 'ok' ? 'ok' : 'bad'}>{s.tipLen - cur.prep.wl >= 0 ? '+' : ''}{(s.tipLen - cur.prep.wl).toFixed(1)}</b></div>
              <div><small>Tug-back</small><b className={!l.tugChecked ? '' : s.tugBack ? 'ok' : 'warn'}>{l.tugChecked ? (s.tugBack ? 'Yes' : 'No') : '?'}</b></div>
            </div>
            <button className="btn ghost full" data-testid="tug-back" onClick={tug}><Icon name="touch_app" /> Pull gently: check tug-back</button>
          </>
        )}
      </section>

      <section className={`ob-sec${cones.length ? '' : ' locked'}`}>
        <h4><span className="n">3</span><span className="grow">Cone-fit IOPA</span></h4>
        {live.xrayTaken ? (
          <>
            <Radiograph overlay={{ cones, progress: proc.canals.canals, cariesRemoved: true }} caption="Cone-fit radiograph" compact />
            <div className="ob-q">Read the {cur.label} cone on the film:</div>
            <div className="ob-seg" role="radiogroup" aria-label="Cone position">
              {(Object.keys(STATUS_LABEL) as ConeStatus[]).map((k) => (
                <button key={k} className={l.reading === k ? 'on' : ''} data-reading={k} disabled={!s} onClick={() => update({ reading: k })}>{STATUS_LABEL[k]}</button>
              ))}
            </div>
            <button className="btn ghost full" onClick={() => { live.set({ xrayTaken: false }); requestAnimationFrame(() => live.set({ xrayTaken: true })); }}><Icon name="replay" /> Retake after adjusting</button>
          </>
        ) : (
          <button className="btn ghost full" data-testid="conefit-xray" disabled={!cones.length} onClick={() => { haptic(12); live.set({ xrayTaken: true }); }}>
            <Icon name="radiology" /> Expose the cone-fit IOPA{allSeated ? '' : ` (${cones.length}/${ctx.length} cones in)`}
          </button>
        )}
      </section>

      <button className="btn primary full" data-testid="confirm" disabled={!cones.length} onClick={finish}>
        <Icon name="fact_check" /> Confirm cone fit
      </button>
    </div>
  );
}
