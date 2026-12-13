import { useEffect, useMemo, useState } from 'react';
import type { IrrigationEvent, StepPanelProps } from '../../../../core/types';
import { useApp } from '../../../../core/store';
import { getSession } from '../../../../anatomy/session';
import { Icon } from '../../../../ui/Icon';
import { Tip } from '../../../../ui/Tip';
import { haptic } from '../../../../ui/haptics';
import { demoRegistry } from '../../../../core/testHooks';
import { demoResult } from '../../../../core/scoring';
import { ACTIVATION_LABEL, IRRIGANTS, IRRIGATION, NEEDLES, type ActivationId, type IrrigantId, type NeedleId } from '../../../../data/irrigation';
import { analyseIrrigation, closestLooseShortMm, deliveryRisk, gradeIrrigation, idealNeedleBand, idealProtocol, needleBinds } from './grade';
import { irrigationInputs } from './plan';
import { useIrrUi } from './ui';
import '../06-shaping/shaping.css';

const IRR_ORDER: IrrigantId[] = ['naocl', 'edta', 'saline', 'chx'];
const ACT_ORDER: ActivationId[] = ['none', 'manualDynamic', 'sonic', 'ultrasonic'];
const fmt = (x: number) => (Math.round(x * 10) / 10).toFixed(1);
const taperTxt = (t: number) => `.${String(Math.round(t * 100)).padStart(2, '0')}`;

export function Panel({ onComplete }: StepPanelProps) {
  const proc = useApp((s) => s.proc);
  const patch = useApp((s) => s.patch);
  const active = useApp((s) => s.activeCanal);
  const setActive = useApp((s) => s.setActiveCanal);
  const toast = useApp((s) => s.showToast);
  const ui = useIrrUi();
  const { model } = getSession(proc.case.fdi, proc.case.variantId);
  const canal = model.canals.find((c) => c.spec.id === active) ?? model.canals[0];
  useEffect(() => { if (canal && active !== canal.spec.id) setActive(canal.spec.id); }, [canal?.spec.id]);
  useEffect(() => () => ui.setPreview(null), []);

  const inputs = useMemo(() => irrigationInputs(model.canals, proc), [model, proc]);
  const input = inputs.find((i) => i.id === canal.spec.id)!;
  const events = input.events;
  const live = events.length ? analyseIrrigation(input) : null;

  const [irr, setIrr] = useState<IrrigantId>('naocl');
  const [conc, setConc] = useState(IRRIGANTS.naocl.defaultConc);
  const [ml, setMl] = useState(2);
  const [minutes, setMinutes] = useState(IRRIGATION.edtaMinutes.v[0]);
  const [needle, setNeedle] = useState<NeedleId>('sideVented30');
  const [short, setShort] = useState(3);
  const [pressure, setPressure] = useState<'gentle' | 'forceful'>('gentle');
  const [activation, setActivation] = useState<ActivationId>('none');

  const loose = closestLooseShortMm(input.prep, needle);
  const [idLo, idHi] = idealNeedleBand(input.prep, needle);
  const bound = needleBinds(input.prep, needle, short);
  const risk = deliveryRisk({ bound, pressure, depthShortOfWL: short, needle });
  useEffect(() => { setShort(Math.max(3, idHi)); }, [canal.spec.id]);
  useEffect(() => {
    ui.setPreview({ irrigant: irr, needle, short, bound, activating: activation !== 'none' });
  }, [irr, needle, short, bound, activation, canal.spec.id]);

  const pickIrr = (id: IrrigantId) => {
    haptic(6);
    setIrr(id);
    setConc(IRRIGANTS[id].defaultConc);
    setMl(id === 'naocl' ? 2 : id === 'edta' ? IRRIGATION.edtaMlPerCanal.v[0] : 2);
  };

  const lastIrr = events.length ? events[events.length - 1].irrigant : null;
  const precipitateNext = (irr === 'chx' && lastIrr === 'naocl') || (irr === 'naocl' && lastIrr === 'chx');
  const whiteNext = irr === 'chx' && lastIrr === 'edta';

  const deliver = () => {
    const e: IrrigationEvent = {
      irrigant: irr, conc, volumeMl: ml, depthShortOfWL: short, needle, activation, bound, pressure, canalId: canal.spec.id,
      ...(irr === 'edta' ? { minutes } : {}),
    };
    patch('irrigation', { events: [...proc.irrigation.events, e] });
    ui.flush();
    const r = deliveryRisk(e);
    if (irr === 'naocl' && r >= 1) {
      ui.accident();
      haptic([60, 40, 60]);
      toast('Hypochlorite accident: NaOCl forced past the apex. Stop and manage.', 'error');
    } else if (precipitateNext) {
      haptic([30, 20, 30]);
      toast('Brown precipitate: NaOCl and CHX met without a saline rinse.', 'error');
    } else if (bound) {
      haptic([30, 20, 30]);
      toast('The needle is bound. Withdraw until it is loose.', 'warn');
    } else if (whiteNext) {
      toast('EDTA straight into CHX: white precipitate. Rinse with saline between.', 'warn');
    } else haptic(12);
  };

  const removeAt = (k: number) => {
    const mine = proc.irrigation.events.map((e, j) => ({ e, j })).filter(({ e }) => e.canalId === canal.spec.id);
    const j = mine[k]?.j;
    if (j === undefined) return;
    patch('irrigation', { events: proc.irrigation.events.filter((_, i) => i !== j) });
  };

  /** copy this canal's protocol into every other canal, re-checking binding against each canal's own preparation */
  const copyToAll = () => {
    if (!events.length) return;
    const others = inputs.filter((i) => i.id !== canal.spec.id);
    const copied = others.flatMap((o) => events.map((e) => ({ ...e, canalId: o.id, bound: needleBinds(o.prep, e.needle, e.depthShortOfWL) })));
    const keep = proc.irrigation.events.filter((e) => e.canalId === canal.spec.id);
    patch('irrigation', { events: [...keep, ...copied] });
    const nowBound = copied.filter((e) => e.bound).map((e) => e.canalId);
    if (nowBound.length) toast(`Copied. The needle binds in ${[...new Set(nowBound)].join(', ')}: check the depth there.`, 'warn');
    else toast('Protocol copied to every canal.', 'good');
    haptic(10);
  };

  const finish = (demo = false) => {
    const r = gradeIrrigation(irrigationInputs(model.canals, useApp.getState().proc));
    const { outcomes: _o, ...res } = r;
    onComplete(demo ? demoResult(res) : res);
  };
  demoRegistry.irrigation = () => {
    const ins = irrigationInputs(model.canals, useApp.getState().proc);
    patch('irrigation', { events: ins.flatMap((c) => idealProtocol(c)) });
    ui.flush();
    finish(true);
  };

  const done = new Set(proc.irrigation.events.map((e) => e.canalId));
  const allDone = model.canals.every((c) => done.has(c.spec.id));
  const I = IRRIGANTS[irr];
  const depthTxt = Math.abs(short) < 0.01 ? 'at WL' : short > 0 ? `${fmt(short)} mm short of WL` : `${fmt(-short)} mm past WL`;
  const depthCls = short < IRRIGATION.needleShortOfWL.v[0] || bound ? 'bad' : short >= idLo && short <= idHi ? 'ok' : 'warn';

  return (
    <div className="stack">
      <div className="howto">
        <Icon name="touch_app" />
        <span><b>Choose the irrigant, needle depth and volume, then deliver.</b> Build the sequence for each canal. Keep the needle loose, 1-2 mm short of WL, and press gently.</span>
      </div>

      <div className="label">Canal</div>
      <div className="sx-canals" role="tablist">
        {model.canals.map((c) => (
          <button key={c.spec.id} role="tab" aria-selected={c.spec.id === canal.spec.id} className={`chip${c.spec.id === canal.spec.id ? ' on' : ''}`} onClick={() => { haptic(6); setActive(c.spec.id); }} data-canal={c.spec.id}>
            {done.has(c.spec.id) && <Icon name="check_circle" fill />}{c.spec.label}
          </button>
        ))}
      </div>
      <div className="sx-facts">
        <div className="sx-fact"><span>WL</span><b>{fmt(input.wl)}</b><small>{input.assumed.wl ? 'estimated' : 'from step 5'}</small></div>
        <div className="sx-fact"><span>Prepared</span><b>#{input.prep.size}/{taperTxt(input.prep.taper)}</b><small>{input.assumed.shape ? 'assumed' : 'from step 6'}</small></div>
        <div className="sx-fact"><span>Loose from</span><b>{Number.isFinite(loose) ? `${fmt(loose)}` : '—'}</b><small>mm short, {NEEDLES[needle].label.split(' ')[0]}</small></div>
      </div>
      {(input.assumed.wl || input.assumed.shape) && <div className="sx-alert warn"><Icon name="warning" fill /> {input.assumed.shape ? 'This canal was not shaped in step 6, so a textbook preparation is assumed.' : 'Working length was not set in step 5, so an estimate is used.'}</div>}

      <div className="label">Irrigant <Tip src={I.role.src} loc={I.role.loc}>{I.role.v}</Tip></div>
      <div className="opts" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
        {IRR_ORDER.map((id) => (
          <button key={id} className={`opt${irr === id ? ' on' : ''}`} onClick={() => pickIrr(id)} data-irrigant={id}>
            <i className="sx-dot" style={{ display: 'inline-block', width: 10, height: 10, borderRadius: '50%', background: IRRIGANTS[id].colour, border: '1px solid rgba(0,0,0,0.2)', marginRight: 6 }} />
            {IRRIGANTS[id].short}<small>{IRRIGANTS[id].label}</small>
          </button>
        ))}
      </div>
      {IRRIGANTS[irr].concs.length > 1 ? (
        <>
          <div className="label">Concentration <Tip src={IRRIGATION.naoclCommonConc.src} loc={IRRIGATION.naoclCommonConc.loc}>{IRRIGATION.naoclConc.note} Lower concentrations need more volume and time.</Tip></div>
          <div className="seg" role="group" aria-label="Concentration">
            {IRRIGANTS[irr].concs.map((c) => <button key={c} className={conc === c ? 'on' : ''} onClick={() => setConc(c)} data-conc={c}>{c}%</button>)}
          </div>
        </>
      ) : (
        <div className="sx-msg">{I.short} {conc}%</div>
      )}
      {precipitateNext && <div className="sx-alert bad"><Icon name="error" fill /> {IRRIGATION.precipitate.v}</div>}
      {whiteNext && <div className="sx-alert warn"><Icon name="warning" fill /> {IRRIGATION.edtaChx.v}</div>}

      <div className="label">Volume {irr === 'edta' && 'and time'} <Tip src="COHEN" loc="Irrigation">Copious NaOCl: at least {IRRIGATION.naoclMinMlPerCanal.v} ml per canal. {IRRIGATION.edtaConc.v}% EDTA {IRRIGATION.edtaMlPerCanal.v[0]}-{IRRIGATION.edtaMlPerCanal.v[1]} ml for about {IRRIGATION.edtaMinutes.v[0]} min.</Tip></div>
      <div className="card">
        <div className="sx-readout"><span><b>{fmt(ml)}</b> ml</span><span className="muted">{I.short} total here: {fmt(events.filter((e) => e.irrigant === irr).reduce((s, e) => s + e.volumeMl, 0))} ml</span></div>
        <div className="sx-depth">
          <button className="sx-step" aria-label="Less" onClick={() => setMl((v) => Math.max(0.5, v - 0.5))}>−</button>
          <input type="range" min={0.5} max={10} step={0.5} value={ml} onChange={(e) => setMl(Number(e.target.value))} aria-label="Volume in ml" data-testid="volume" />
          <button className="sx-step" aria-label="More" onClick={() => setMl((v) => Math.min(10, v + 0.5))}>+</button>
        </div>
        {irr === 'edta' && (
          <>
            <div className="sx-readout"><span><b>{fmt(minutes)}</b> min</span><span className={minutes >= IRRIGATION.edtaErosionMinutes.v ? 'bad' : minutes > IRRIGATION.edtaMinutes.v[1] || minutes < IRRIGATION.edtaMinutes.v[0] ? 'warn' : 'ok'}>{minutes >= IRRIGATION.edtaErosionMinutes.v ? 'erodes dentin' : minutes > IRRIGATION.edtaMinutes.v[1] ? 'longer than needed' : minutes < IRRIGATION.edtaMinutes.v[0] ? 'too short' : 'smear layer removed'}</span></div>
            <div className="sx-depth">
              <button className="sx-step" aria-label="Shorter time" onClick={() => setMinutes((v) => Math.max(0.5, v - 0.5))}>−</button>
              <input type="range" min={0.5} max={15} step={0.5} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} aria-label="EDTA time in minutes" data-testid="minutes" />
              <button className="sx-step" aria-label="Longer time" onClick={() => setMinutes((v) => Math.min(15, v + 0.5))}>+</button>
            </div>
          </>
        )}
      </div>

      <div className="label">Needle <Tip src="COHEN" loc="Irrigation safety">A closed-tip side-vented needle sends irrigant sideways, not at the apex. Fresh irrigant reaches only about {IRRIGATION.exchangeBeyondTipMm.v} mm past the tip, so it goes {IRRIGATION.needleShortOfWL.v[0]}-{IRRIGATION.needleShortOfWL.v[1]} mm short of WL, always loose.</Tip></div>
      <div className="seg" role="group" aria-label="Needle">
        {(Object.keys(NEEDLES) as NeedleId[]).map((n) => <button key={n} className={needle === n ? 'on' : ''} onClick={() => setNeedle(n)} data-needle={n}>{NEEDLES[n].label}</button>)}
      </div>
      <div className="card">
        <div className="sx-readout"><span><b>{fmt(Math.abs(short))}</b> mm</span><span className={depthCls}>{depthTxt}</span></div>
        <div className="sx-depth">
          <button className="sx-step" aria-label="Closer to WL" onClick={() => setShort((v) => Math.max(-1, v - 0.5))}>−</button>
          <input type="range" min={-1} max={8} step={0.5} value={short} onChange={(e) => setShort(Number(e.target.value))} aria-label="Needle position in mm short of WL" data-testid="needle-depth" />
          <button className="sx-step" aria-label="Further from WL" onClick={() => setShort((v) => Math.min(8, v + 0.5))}>+</button>
        </div>
        <div className="sx-quick">
          <button className="chip" onClick={() => setShort(2)}>WL −2</button>
          <button className="chip" onClick={() => setShort(1)}>WL −1</button>
          {Number.isFinite(loose) && loose > 0 && <button className="chip" onClick={() => setShort(Math.max(IRRIGATION.needleShortOfWL.v[0], loose))}>Closest loose</button>}
        </div>
        <div className={`sx-alert ${bound ? 'bad' : 'ok'}`} data-testid="needle-state"><Icon name={bound ? 'error' : 'check_circle'} fill /> {bound ? 'Needle binds here: withdraw before you press.' : 'Needle loose in the canal.'}</div>
      </div>

      <div className="label">Syringe pressure</div>
      <div className="seg" role="group" aria-label="Pressure">
        <button className={pressure === 'gentle' ? 'on' : ''} onClick={() => setPressure('gentle')} data-pressure="gentle">Gentle</button>
        <button className={pressure === 'forceful' ? 'on' : ''} onClick={() => setPressure('forceful')} data-pressure="forceful">Forceful</button>
      </div>

      <div className="label">Activation <Tip src={IRRIGATION.activationBenefit.src} loc={IRRIGATION.activationBenefit.loc}>{IRRIGATION.activationBenefit.v}</Tip></div>
      <div className="opts" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
        {ACT_ORDER.map((a) => <button key={a} className={`opt${activation === a ? ' on' : ''}`} onClick={() => setActivation(a)} data-activation={a}>{ACTIVATION_LABEL[a]}</button>)}
      </div>

      <div className="card live">
        <div className="mtr">
          <div className="mtr-top"><span>Extrusion risk {irr === 'naocl' && '(hypochlorite accident)'}</span><b>{Math.round(Math.min(1, risk) * 100)}%</b></div>
          <div className="meter"><i style={{ width: `${Math.max(3, Math.round(Math.min(1, risk) * 100))}%` }} /></div>
        </div>
        {live?.accident && <div className="sx-alert bad"><Icon name="error" fill /> {IRRIGATION.accidentSigns.v}</div>}
      </div>

      <button className="btn primary full" onClick={deliver} data-testid="deliver"><Icon name="water_drop" /> Deliver {fmt(ml)} ml {I.short}{I.concs.length > 1 ? ` ${conc}%` : ''}</button>

      <div className="label">Sequence in {canal.spec.label} <span className="muted" style={{ textTransform: 'none', letterSpacing: 0, fontWeight: 500 }}>· NaOCl {live ? live.naoclMl : 0} ml</span></div>
      <div className="sx-proto" data-testid="irrigation-log">
        {events.length === 0 && <div className="sx-empty">Nothing delivered yet.</div>}
        {events.map((e, k) => {
          const prev = events[k - 1]?.irrigant;
          const ppt = (e.irrigant === 'chx' && prev === 'naocl') || (e.irrigant === 'naocl' && prev === 'chx');
          const bad = ppt || e.bound || (e.irrigant === 'naocl' && deliveryRisk(e) >= 1);
          return (
            <div key={k} className={`sx-proto-row${bad ? ' bad' : ''}`}>
              <span className="n" style={{ background: IRRIGANTS[e.irrigant].colour }}>{k + 1}</span>
              <span>
                <b>{IRRIGANTS[e.irrigant].short} {e.conc}% · {fmt(e.volumeMl)} ml{e.minutes ? ` · ${fmt(e.minutes)} min` : ''}</b>
                <span className="muted">{fmt(e.depthShortOfWL)} mm short · {NEEDLES[e.needle].label}{e.activation !== 'none' ? ` · ${ACTIVATION_LABEL[e.activation]}` : ''}{e.pressure === 'forceful' ? ' · forceful' : ''}{e.bound ? ' · bound' : ''}{ppt ? ' · precipitate' : ''}</span>
              </span>
              <button aria-label="Remove" onClick={() => removeAt(k)}><Icon name="close" /></button>
            </div>
          );
        })}
      </div>
      <div className="row">
        {model.canals.length > 1 && <button className="btn ghost sm" onClick={copyToAll} disabled={!events.length} data-testid="copy-all"><Icon name="done_all" /> Same in every canal</button>}
        <button className="btn ghost sm" data-testid="demo" onClick={() => demoRegistry.irrigation?.()}><Icon name="auto_fix_high" /> Show me</button>
      </div>

      <button className="btn primary full" data-testid="confirm" disabled={!allDone} onClick={() => finish(false)}>
        <Icon name="fact_check" /> {allDone ? 'Finish irrigation' : `Irrigate every canal (${model.canals.filter((c) => done.has(c.spec.id)).length}/${model.canals.length})`}
      </button>
    </div>
  );
}
