import { useEffect, useMemo, useState } from 'react';
import type { StepPanelProps } from '../../../../core/types';
import { useApp } from '../../../../core/store';
import { getSession } from '../../../../anatomy/session';
import { CLINICAL } from '../../../../data/clinical';
import { OBTURATION as O, SEALERS, SEALER_APPLICATION } from '../../../../data/obturation';
import { Radiograph } from '../../../../ui/Radiograph';
import { Icon } from '../../../../ui/Icon';
import { Tip } from '../../../../ui/Tip';
import { haptic } from '../../../../ui/haptics';
import { demoRegistry } from '../../../../core/testHooks';
import { demoResult } from '../../../../core/scoring';
import type { XrayOverlay } from '../../../../render/xray';
import { canalContexts } from '../08-cone-fit/ctx';
import '../08-cone-fit/steps.css';
import {
  EXTENSION_LABEL, accessoryNeeded, backfillNeeded, computeFill, coronalThirdShort, extensionClass, pluggerLimitShort, spreaderReach,
  type Amount, type Application, type ExtensionClass, type ObtGlobal, type Sealer, type Technique,
} from './model';
import { gradeObturation, started, type ObtCanalInput } from './grade';
import { blankObt, fillSpan, toObtInput, useObturation, type ObtCanalLive } from './live';

const AMOUNTS: { id: Amount; label: string }[] = [
  { id: 'thin', label: 'Thin coat' },
  { id: 'moderate', label: 'Moderate' },
  { id: 'excess', label: 'Generous' },
];
const tp = (t: number) => `.${String(Math.round(t * 100)).padStart(2, '0')}`;
const f1 = (x: number) => (Number.isFinite(x) ? x.toFixed(1) : '–');

/** fills for the radiograph, straight from the live state */
export function liveFills(canals: ObtCanalInput[], g: ObtGlobal): NonNullable<XrayOverlay['fills']> {
  return canals.flatMap((c) => {
    if (!started(c, g)) return [];
    const f = computeFill(c, g);
    const span = fillSpan(c, g);
    return [{ canalId: c.id, lengthMm: f.lengthMm, voids: f.voids, overfillMm: f.overfillMm, density: f.density, puffMm: f.sealerPuff ? 0.8 : 0, fromMm: span?.from }];
  });
}

export function Panel({ onComplete }: StepPanelProps) {
  const fdi = useApp((s) => s.proc.case.fdi);
  const variantId = useApp((s) => s.proc.case.variantId);
  const proc = useApp((s) => s.proc);
  const patch = useApp((s) => s.patch);
  const toast = useApp((s) => s.showToast);
  const active = useApp((s) => s.activeCanal);
  const setActive = useApp((s) => s.setActiveCanal);
  const live = useObturation();
  const { model } = getSession(fdi, variantId);
  const ctx = useMemo(() => canalContexts(model, proc), [model, proc.canals, proc.shaping]);
  const key = `${fdi}:${variantId}`;
  useEffect(() => { if (live.key !== key) live.reset(key); }, [key]);
  useEffect(() => { if (!ctx.some((c) => c.id === active)) setActive(ctx[0]?.id ?? null); }, [active, ctx]);
  const cur = ctx.find((c) => c.id === active) ?? ctx[0];
  const g = live.global;
  const tech: Technique = g.technique ?? 'lateral';
  const input = toObtInput(ctx, proc.canals.canals, live.canals, g, live.xrayTaken);
  const ci = input.canals.find((c) => c.id === cur.id)!;
  const l = live.canals[cur.id] ?? blankObt();
  const [spreaderAt, setSpreaderAt] = useState(3);
  const [downpackAt, setDownpackAt] = useState(6);
  const [incMm, setIncMm] = useState(4);
  const [compact, setCompact] = useState(true);

  /** write the per-canal result and the slice summary so later steps, the report and the film see it */
  const persist = () => {
    const st = useObturation.getState();
    const s = useApp.getState();
    const inp = toObtInput(ctx, s.proc.canals.canals, st.canals, st.global, st.xrayTaken);
    const canals = { ...s.proc.canals.canals };
    for (const c of inp.canals) {
      const prev = canals[c.id] ?? { found: true, negotiated: true };
      if (!started(c, st.global)) { const { obturation: _o, ...rest } = prev; canals[c.id] = rest; continue; }
      const f = computeFill(c, st.global);
      canals[c.id] = { ...prev, obturation: { lengthMm: f.lengthMm, voids: f.voids, overfillMm: f.overfillMm, underfillMm: f.underfillMm, density: f.density, sealerPuff: f.sealerPuff, fromMm: fillSpan(c, st.global)?.from } };
    }
    patch('canals', { canals });
    const lat = inp.canals.map((c) => c.lateral!).filter((r) => r.firstSpreaderShort !== undefined || r.seared);
    const warm = inp.canals.map((c) => c.warm!).filter((r) => r.downpackShort !== undefined);
    const tq = st.global.technique ?? 'lateral';
    patch('obturation', {
      sealer: st.global.sealer, technique: tq, sealerApplication: st.global.application, sealerAmount: st.global.amount,
      accessoryCones: lat.reduce((s2, r) => s2 + r.accessory, 0),
      spreaderDepthShortOfWL: lat.length ? Math.min(...lat.map((r) => r.firstSpreaderShort ?? Infinity)) : undefined,
      seared: tq === 'lateral' && lat.length > 0 && lat.every((r) => r.seared),
      verticalAtOrifice: tq === 'lateral' && lat.length > 0 && lat.every((r) => r.vertical),
      downpackShortOfWL: warm.length ? Math.min(...warm.map((r) => r.downpackShort!)) : undefined,
      holdPressure: tq === 'warmVertical' && warm.length > 0 && warm.every((r) => r.hold),
      backfilled: tq === 'warmVertical' && inp.canals.every((c) => !started(c, st.global) || computeFill(c, st.global).coronalComplete),
    });
  };
  const upCanal = (v: Partial<ObtCanalLive>) => { live.up(cur.id, v); persist(); };
  const setGlobal = (v: Partial<ObtGlobal>) => { live.setGlobal(v); persist(); };
  const show = (kind: 'spreader' | 'plugger' | 'backfill' | 'sear') => live.set({ show: { kind, canalId: cur.id, at: Date.now() } });

  // lateral condensation
  const lat = l.lateral;
  const first = lat.firstSpreaderShort;
  const need = accessoryNeeded(ci, first ?? spreaderAt);
  const reach = first === undefined ? spreaderAt : spreaderReach(first, lat.accessory);
  const thirdAt = coronalThirdShort(ci);
  const spreaderBlocked = first !== undefined && lat.accessory >= need;
  const addCone = () => {
    if (lat.seared) return;
    haptic(8);
    const firstNow = first ?? spreaderAt;
    const n = lat.accessory + 1;
    upCanal({ lateral: { ...lat, firstSpreaderShort: firstNow, accessory: n } });
    show('spreader');
    if (first === undefined && firstNow < CLINICAL.spreaderShortOfWL.v[0]) toast('Spreader wedged close to WL: high stress on the root', 'warn');
    if (n === accessoryNeeded(ci, firstNow)) toast(`${cur.label}: spreader no longer passes the coronal third. Sear and condense.`, 'good');
  };
  // warm vertical
  const wr = l.warm;
  const limit = pluggerLimitShort(ci.prep);
  const reached = wr.downpackShort === undefined ? undefined : Math.max(wr.downpackShort, limit);
  const bfNeed = reached === undefined ? 0 : backfillNeeded(ci, Number.isFinite(reached) ? reached : wr.downpackShort!);
  const bfDone = wr.increments.reduce((s, i) => s + i.mm, 0);
  const downpack = () => {
    haptic([10, 30, 10]);
    upCanal({ warm: { ...wr, downpackShort: downpackAt } });
    show('plugger');
    if (limit > downpackAt + 0.05) toast(`${cur.label}: the plugger binds ${f1(limit)} mm short of WL`, 'warn');
  };
  const inject = () => {
    haptic(8);
    upCanal({ warm: { ...wr, increments: [...wr.increments, { mm: Math.min(incMm, Math.max(0.5, bfNeed - bfDone)), compacted: compact }] } });
    show('backfill');
  };

  const sealerReady = !!g.sealer;
  const fills = liveFills(input.canals, g);
  const anyStarted = fills.length > 0;
  const fillNow = started(ci, g) ? computeFill(ci, g) : null;

  const finish = () => {
    const st = useObturation.getState();
    onComplete(gradeObturation(toObtInput(ctx, useApp.getState().proc.canals.canals, st.canals, st.global, st.xrayTaken)));
  };
  demoRegistry.obturation = () => {
    const st = useObturation.getState();
    st.setGlobal({ sealer: 'epoxy', application: 'cone', amount: 'thin', technique: 'lateral' });
    for (const c of ctx) {
      const firstD = (CLINICAL.spreaderShortOfWL.v[0] + CLINICAL.spreaderShortOfWL.v[1]) / 2;
      st.up(c.id, { lateral: { firstSpreaderShort: firstD, accessory: accessoryNeeded(c, firstD), seared: true, vertical: true } });
    }
    st.set({ xrayTaken: true });
    const s = useObturation.getState();
    const inp = toObtInput(ctx, useApp.getState().proc.canals.canals, s.canals, s.global, true);
    for (const c of inp.canals) {
      const f = computeFill(c, s.global);
      st.up(c.id, { reading: extensionClass(f.shortOfApex), voidsSeen: f.voids > 0 });
    }
    persist();
    const fin = useObturation.getState();
    onComplete(demoResult(gradeObturation(toObtInput(ctx, useApp.getState().proc.canals.canals, fin.canals, fin.global, true))));
  };

  const canalDot = (c: ObtCanalInput) => {
    if (!started(c, g)) return '';
    const f = computeFill(c, g);
    if (!f.coronalComplete) return 'part';
    const e = extensionClass(f.shortOfApex);
    return e === 'over' || e === 'under' ? 'bad' : 'done';
  };

  return (
    <div className="stack" data-testid="obturation-panel">
      <section className="ob-sec">
        <h4><span className="n">1</span><span className="grow">Sealer</span>
          <Tip src={O.sealerCoatsWalls.src} loc={O.sealerCoatsWalls.loc}>{O.sealerCoatsWalls.v}.</Tip></h4>
        <div className="ob-seg" role="radiogroup" aria-label="Sealer">
          {SEALERS.map((s) => <button key={s.id} className={g.sealer === s.id ? 'on' : ''} data-sealer={s.id} title={s.note} onClick={() => { haptic(5); setGlobal({ sealer: s.id as Sealer }); }}>{s.label}</button>)}
        </div>
        {g.sealer && <div className="hint muted" style={{ fontSize: 12 }}>{SEALERS.find((s) => s.id === g.sealer)?.note}</div>}
        <div className="ob-q">Placement</div>
        <div className="ob-seg" role="radiogroup" aria-label="Sealer placement">
          {SEALER_APPLICATION.map((a) => <button key={a.id} className={g.application === a.id ? 'on' : ''} data-application={a.id} title={a.note} onClick={() => setGlobal({ application: a.id as Application })}>{a.label}</button>)}
        </div>
        <div className="ob-q">Amount</div>
        <div className="ob-seg" role="radiogroup" aria-label="Sealer amount">
          {AMOUNTS.map((a) => <button key={a.id} className={g.amount === a.id ? 'on' : ''} data-amount={a.id} onClick={() => setGlobal({ amount: a.id })}>{a.label}</button>)}
        </div>
      </section>

      <section className={`ob-sec${sealerReady ? '' : ' locked'}`}>
        <h4><span className="n">2</span><span className="grow">Technique</span>
          <Tip src="GROSSMAN" loc="Obturation techniques">{O.lateralStopAtCoronalThird.note} {CLINICAL.downpackShortOfWL.note}</Tip></h4>
        <div className="seg" role="radiogroup" aria-label="Technique">
          <button className={tech === 'lateral' ? 'on' : ''} data-technique="lateral" onClick={() => setGlobal({ technique: 'lateral' })}>Lateral condensation</button>
          <button className={tech === 'warmVertical' ? 'on' : ''} data-technique="warmVertical" onClick={() => setGlobal({ technique: 'warmVertical' })}>Warm vertical</button>
        </div>
      </section>

      <section className={`ob-sec${sealerReady ? '' : ' locked'}`}>
        <h4><span className="n">3</span><span className="grow">Obturate each canal</span></h4>
        <div className="ob-canals" role="tablist" aria-label="Canal">
          {input.canals.map((c) => (
            <button key={c.id} role="tab" aria-selected={c.id === cur.id} className={`ob-canal${c.id === cur.id ? ' on' : ''}`} data-canal={c.id} onClick={() => { haptic(5); setActive(c.id); }}>
              <span className={`ob-dot ${canalDot(c)}`} />{c.label}
            </button>
          ))}
        </div>
        <div className="ob-readout">
          <div><small>WL</small><b>{cur.prep.wl.toFixed(1)}</b></div>
          <div><small>Master cone</small><b>{ci.cone ? `#${ci.cone.size}${tp(ci.cone.taper)}` : '–'}</b></div>
          <div><small>Prep</small><b>#{cur.prep.size}{tp(cur.prep.taper)}</b></div>
        </div>
        {!ci.cone && <div className="ob-status warn"><Icon name="warning" /> No master cone fitted in step 08 for this canal.</div>}

        {tech === 'lateral' ? (
          <>
            <div className="ob-slider">
              <div className="top"><span>First spreader to</span><b>{f1(first ?? spreaderAt)} mm short of WL</b></div>
              <input type="range" min={0} max={6} step={0.5} value={first ?? spreaderAt} disabled={first !== undefined} aria-label="Spreader depth short of WL" data-testid="spreader-depth" onChange={(e) => setSpreaderAt(+e.target.value)} />
              <div className="hint">Set the rubber stop on the finger spreader, then insert it beside the master cone.</div>
            </div>
            <div className="ob-readout">
              <div><small>Spreader reaches</small><b className={spreaderBlocked ? 'ok' : ''}>{f1(reach)} short</b></div>
              <div><small>Coronal third</small><b>{f1(thirdAt)} short</b></div>
              <div><small>Accessory</small><b>{lat.accessory}</b></div>
            </div>
            <button className="btn ghost full" data-testid="accessory" disabled={lat.seared} onClick={addCone}>
              <Icon name="vertical_align_bottom" /> Spreader in, accessory cone{lat.accessory ? ` · #${lat.accessory + 1}` : ''}
            </button>
            {spreaderBlocked && !lat.seared && <div className="ob-status ok"><Icon name="check_circle" fill /> The spreader stops in the coronal third.</div>}
            <div className="ob-row">
              <button className="btn ghost" data-testid="sear" disabled={lat.seared || (first === undefined && lat.accessory === 0)} onClick={() => { haptic(12); upCanal({ lateral: { ...lat, seared: true } }); show('sear'); }}>
                <Icon name="local_fire_department" /> Sear at orifice
              </button>
              <button className="btn ghost" data-testid="vertical" disabled={!lat.seared || lat.vertical} onClick={() => { haptic([8, 20, 8]); upCanal({ lateral: { ...lat, vertical: true } }); show('backfill'); }}>
                <Icon name="swap_vert" /> Condense vertically
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="ob-slider">
              <div className="top"><span>Down-pack to</span><b>{f1(wr.downpackShort ?? downpackAt)} mm short of WL</b></div>
              <input type="range" min={1} max={9} step={0.5} value={wr.downpackShort ?? downpackAt} disabled={wr.downpackShort !== undefined} aria-label="Down-pack depth short of WL" data-testid="downpack-depth" onChange={(e) => setDownpackAt(+e.target.value)} />
              <div className="hint">Pre-fit the heat plugger with its stop at this depth; it must not bind before it.</div>
            </div>
            <div className="ob-row">
              <button className="btn ghost" data-testid="downpack" disabled={wr.downpackShort !== undefined} onClick={downpack}><Icon name="local_fire_department" /> Down-pack</button>
              <button className="btn ghost" data-testid="hold" disabled={wr.downpackShort === undefined || wr.hold || wr.increments.length > 0} onClick={() => { haptic([30, 60, 30]); upCanal({ warm: { ...wr, hold: true } }); toast(`Holding ${O.holdPressureSec.v[0]}-${O.holdPressureSec.v[1]} s while the gutta-percha cools`, 'info'); }}>
                <Icon name="schedule" /> Hold {O.holdPressureSec.v[0]}-{O.holdPressureSec.v[1]} s
              </button>
            </div>
            {reached !== undefined && (
              <>
                <div className="ob-readout">
                  <div><small>Plugger reached</small><b className={limit > (wr.downpackShort ?? 0) + 0.05 ? 'warn' : 'ok'}>{f1(reached)} short</b></div>
                  <div><small>Backfill</small><b>{f1(bfDone)} / {f1(bfNeed)}</b></div>
                  <div><small>Increments</small><b>{wr.increments.length}</b></div>
                </div>
                <div className="ob-fill" aria-hidden><i style={{ width: `${Math.min(100, (bfDone / Math.max(0.1, bfNeed)) * 100)}%` }} /></div>
                <div className="ob-slider">
                  <div className="top"><span>Backfill increment</span><b>{incMm.toFixed(1)} mm</b></div>
                  <input type="range" min={1} max={8} step={0.5} value={incMm} aria-label="Backfill increment" data-testid="increment" onChange={(e) => setIncMm(+e.target.value)} />
                </div>
                <label className="ob-q" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <input type="checkbox" checked={compact} onChange={(e) => setCompact(e.target.checked)} data-testid="compact" /> Compact each increment with a plugger
                </label>
                <button className="btn ghost full" data-testid="backfill" disabled={bfDone >= bfNeed - 0.25} onClick={inject}><Icon name="opacity" /> Inject backfill increment</button>
              </>
            )}
          </>
        )}
        {fillNow && (
          <div className={`ob-status ${fillNow.voids ? 'warn' : 'info'}`}><Icon name="layers" /> Fill ends {f1(fillNow.shortOfApex)} mm short of the apex{fillNow.coronalComplete ? ', complete to the orifice' : ''}.</div>
        )}
        <button className="btn ghost full" onClick={() => upCanal(blankObt())}><Icon name="restart_alt" /> Redo this canal</button>
      </section>

      <section className={`ob-sec${anyStarted ? '' : ' locked'}`}>
        <h4><span className="n">4</span><span className="grow">Post-obturation IOPA</span>
          <Tip src={O.denseFillNoVoids.src} loc={O.denseFillNoVoids.loc}>{O.denseFillNoVoids.note} {O.fillIdealShortOfApexMm.note}</Tip></h4>
        {live.xrayTaken ? (
          <>
            <Radiograph overlay={{ fills, progress: proc.canals.canals, cariesRemoved: true }} caption="Post-obturation radiograph" compact />
            <div className="ob-q">Where does the {cur.label} fill end?</div>
            <div className="ob-seg" role="radiogroup" aria-label="Fill length">
              {(Object.keys(EXTENSION_LABEL) as ExtensionClass[]).map((k) => (
                <button key={k} className={l.reading === k ? 'on' : ''} data-extension={k} disabled={!started(ci, g)} onClick={() => upCanal({ reading: k })}>{EXTENSION_LABEL[k]}</button>
              ))}
            </div>
            <div className="ob-q">Voids in the {cur.label} fill?</div>
            <div className="ob-seg" role="radiogroup" aria-label="Voids">
              <button className={l.voidsSeen === false ? 'on' : ''} data-voids="no" disabled={!started(ci, g)} onClick={() => upCanal({ voidsSeen: false })}>Dense, no voids</button>
              <button className={l.voidsSeen === true ? 'on' : ''} data-voids="yes" disabled={!started(ci, g)} onClick={() => upCanal({ voidsSeen: true })}>Voids seen</button>
            </div>
            <button className="btn ghost full" onClick={() => { live.set({ xrayTaken: false }); requestAnimationFrame(() => live.set({ xrayTaken: true })); }}><Icon name="replay" /> Retake</button>
          </>
        ) : (
          <button className="btn ghost full" data-testid="obturation-xray" disabled={!anyStarted} onClick={() => { haptic(12); live.set({ xrayTaken: true }); }}>
            <Icon name="radiology" /> Expose the post-obturation IOPA ({fills.length}/{ctx.length} canals filled)
          </button>
        )}
      </section>

      <button className="btn primary full" data-testid="confirm" disabled={!anyStarted} onClick={finish}>
        <Icon name="fact_check" /> Confirm obturation
      </button>
    </div>
  );
}
