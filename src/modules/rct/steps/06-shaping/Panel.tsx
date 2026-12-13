import { useEffect, useMemo, useState } from 'react';
import type { ShapingFileUse, StepPanelProps } from '../../../../core/types';
import { useApp } from '../../../../core/store';
import { getSession } from '../../../../anatomy/session';
import { Icon } from '../../../../ui/Icon';
import { Tip } from '../../../../ui/Tip';
import { haptic } from '../../../../ui/haptics';
import { demoRegistry } from '../../../../core/testHooks';
import { demoResult } from '../../../../core/scoring';
import { ISO_COLOURS } from '../../../../data/clinical';
import { HAND_FILES, HAND_TRAY_SIZES, MOTION_LABEL, ROTARY_SET, SHAPING, isoGap, isoStep } from '../../../../data/shaping';
import { analyseCanal, gradeShaping, type CanalOutcome, type Technique } from './grade';
import { canalInputs, idealSequence, wlFor } from './plan';
import { useShapingUi } from './ui';
import './shaping.css';

type Motion = NonNullable<ShapingFileUse['motion']>;
const TECH: { id: Technique; label: string; sub: string }[] = [
  { id: 'stepBack', label: 'Step-back', sub: 'Hand' },
  { id: 'crownDown', label: 'Crown-down', sub: 'Hand' },
  { id: 'rotary', label: 'Rotary NiTi', sub: 'Engine' },
];
const GAUGE = [8, 10, 15, 20, 25, 30, 35, 40];
const fmt = (x: number) => (Math.round(x * 10) / 10).toFixed(1);
const colourOf = (size: number) => ISO_COLOURS[size]?.hex ?? '#cccccc';

export function Panel({ onComplete }: StepPanelProps) {
  const proc = useApp((s) => s.proc);
  const patch = useApp((s) => s.patch);
  const active = useApp((s) => s.activeCanal);
  const setActive = useApp((s) => s.setActiveCanal);
  const toast = useApp((s) => s.showToast);
  const ui = useShapingUi();
  const { model } = getSession(proc.case.fdi, proc.case.variantId);
  const canal = model.canals.find((c) => c.spec.id === active) ?? model.canals[0];
  useEffect(() => { if (canal && active !== canal.spec.id) setActive(canal.spec.id); }, [canal?.spec.id]);
  useEffect(() => () => ui.clear(), []);

  const sh = proc.shaping;
  const technique = sh.technique;
  const inputs = useMemo(() => canalInputs(model.canals, proc), [model, proc]);
  const input = inputs.find((i) => i.id === canal?.spec.id)!;
  const { wl, estimated } = wlFor(canal, proc.canals.canals[canal.spec.id]);
  const files = input.files;
  const live: CanalOutcome | null = technique && files.length ? analyseCanal(input, technique) : null;

  const [kind, setKind] = useState<'K' | 'H'>('K');
  const [size, setSize] = useState(10);
  const [rotId, setRotId] = useState('SX');
  const [useHandInRotary, setUseHandInRotary] = useState(true);
  const [len, setLen] = useState(wl);
  const [motion, setMotion] = useState<Motion>('watchWinding');
  const [force, setForce] = useState(false);
  const [precurve, setPrecurve] = useState(false);
  const [recapPending, setRecapPending] = useState(false);
  const [gauge, setGauge] = useState<Record<number, 'loose' | 'binds' | 'short'>>({});
  const [gaugeMsg, setGaugeMsg] = useState('');
  useEffect(() => { setLen(wl); setGauge({}); setGaugeMsg(''); setRecapPending(false); }, [canal.spec.id, wl]);
  useEffect(() => { if (kind === 'H') setMotion('filing'); }, [kind]);

  const rotaryMode = technique === 'rotary' && !useHandInRotary;
  const rot = ROTARY_SET.v.find((r) => r.id === rotId)!;
  const curSize = rotaryMode ? rot.tip : size;
  const curTaper = rotaryMode ? rot.taper : 0.02;
  const delta = len - wl;
  const depthClass = delta > SHAPING.overWLToleranceMm.v ? 'bad' : delta > 0.01 ? 'warn' : Math.abs(delta) <= SHAPING.atWLToleranceMm.v ? 'ok' : '';
  const shapedIds = new Set(sh.sequence.filter((f) => f.toLength >= (inputs.find((i) => i.id === f.canalId)?.wl ?? 99) - SHAPING.atWLToleranceMm.v).map((f) => f.canalId));
  const allReached = model.canals.every((c) => shapedIds.has(c.spec.id));

  /** write the shaping outcome onto the canal record so later steps (cone fit, obturation) and the renderer use it */
  const syncCanals = (seq: ShapingFileUse[], tech: Technique | undefined, ids: string[]) => {
    const next = { ...useApp.getState().proc.canals.canals };
    const fresh = canalInputs(model.canals, { ...useApp.getState().proc, shaping: { ...useApp.getState().proc.shaping, sequence: seq } });
    for (const id of ids) {
      const inp = fresh.find((i) => i.id === id);
      if (!inp) continue;
      const o = tech && inp.files.length ? analyseCanal(inp, tech) : null;
      next[id] = { ...next[id], shaped: o?.shaped, ledge: o?.ledge, zip: o?.zip, transportationMm: o?.transportationMm, separated: o?.separated };
    }
    patch('canals', { canals: next });
  };

  const setTechnique = (t: Technique) => {
    if (t === technique) return;
    haptic(8);
    if (sh.sequence.length) toast('Technique changed: the canals start again.', 'info');
    patch('shaping', { technique: t, sequence: [] });
    syncCanals([], t, model.canals.map((c) => c.spec.id));
    setUseHandInRotary(t === 'rotary');
    setSize(10); setRotId('SX'); setKind('K');
    setMotion(input.curvatureDeg >= SHAPING.moderateCurveDeg.v ? 'balancedForce' : 'watchWinding');
    ui.clear();
  };

  const tapGauge = (s: number) => {
    haptic(8);
    const st = s < input.iafTrue ? 'loose' : s === input.iafTrue ? 'binds' : 'short';
    setGauge((g) => ({ ...g, [s]: st }));
    ui.show({ kind: 'K', size: s, taper: 0.02, toLength: st === 'short' ? wl - 1.5 * isoGap(input.iafTrue, s) : wl });
    if (st === 'loose') setGaugeMsg(`#${s} slides to WL loosely. Try the next size.`);
    else {
      const first = sh.iaf?.[canal.spec.id];
      if (first === undefined) patch('shaping', { iaf: { ...(sh.iaf ?? {}), [canal.spec.id]: s } });
      setGaugeMsg(st === 'binds' ? `#${s} binds at WL: this is the first binding file. MAF ≈ #${isoStep(s, SHAPING.mafAboveFirstBinding.v)}.` : `#${s} binds short of WL. Too big: go smaller first.`);
    }
  };

  const insert = () => {
    if (!technique) return;
    const rotary = rotaryMode;
    let toLength = len;
    let note = '';
    // a hand file that jumps sizes cannot reach the depth unless it is forced
    if (!rotary) {
      const atWLmax = Math.max(0, ...files.filter((f) => f.toLength >= wl - SHAPING.atWLToleranceMm.v && (f.kind !== 'rotary' || f.fileId.startsWith('F'))).map((f) => f.size));
      const from = atWLmax > 0 ? atWLmax : input.iafTrue;
      const gap = isoGap(from, size);
      const deepest = Math.max(0, ...files.map((f) => f.toLength));
      if (gap > 1 && !force && toLength > deepest - 3) {
        const stopAt = Math.max(0, Math.min(toLength, wl - (gap - 1) * 1.0));
        if (stopAt < toLength) { toLength = stopAt; note = `#${size} binds ${fmt(len - stopAt)} mm short: a size was skipped. Go back to #${isoStep(from, 1)}.`; }
      }
    }
    const use: ShapingFileUse = {
      fileId: rotary ? rot.id : `${kind}${size}`, size: curSize, taper: curTaper, toLength, recap: recapPending, irrigated: false,
      canalId: canal.spec.id, kind: rotary ? 'rotary' : kind, motion: rotary ? 'rotary' : motion, force, precurved: !rotary && precurve,
    };
    const seq = [...sh.sequence, use];
    patch('shaping', { sequence: seq });
    syncCanals(seq, technique, [canal.spec.id]);
    setRecapPending(false);
    ui.show({ kind: use.kind!, size: use.size, taper: use.taper, toLength });
    haptic(force ? [30, 20, 30] : 12);
    const o = analyseCanal({ ...input, files: [...files, use] }, technique);
    if (o.separated) toast('The file separated. Stop and radiograph.', 'error');
    else if (toLength > wl + SHAPING.overWLToleranceMm.v) toast(`${fmt(toLength - wl)} mm beyond WL. Check the stop.`, 'error');
    else if (use.kind === 'H' && use.motion !== 'filing') toast('H-files cut on the pull stroke only. Never rotate them.', 'error');
    else if (force) toast('Never force a file apically.', 'warn');
    else if (note) toast(note, 'warn');
  };

  const irrigate = () => {
    const i = sh.sequence.map((f) => f.canalId).lastIndexOf(canal.spec.id);
    if (i < 0) return;
    const seq = sh.sequence.map((f, j) => (j === i ? { ...f, irrigated: true } : f));
    patch('shaping', { sequence: seq });
    ui.irrigate();
    haptic(10);
  };
  const recap = () => {
    setRecapPending(true);
    const small = technique === 'stepBack' && live?.maf ? live.maf : 10;
    ui.show({ kind: 'K', size: Math.min(small, 15), taper: 0.02, toLength: wl });
    haptic(10);
  };
  const undo = () => {
    const i = sh.sequence.map((f) => f.canalId).lastIndexOf(canal.spec.id);
    if (i < 0) return;
    const seq = sh.sequence.filter((_, j) => j !== i);
    patch('shaping', { sequence: seq });
    syncCanals(seq, technique, [canal.spec.id]);
    ui.clear();
  };

  const finish = (demo = false) => {
    const state = useApp.getState().proc;
    const r = gradeShaping(state.shaping.technique, canalInputs(model.canals, state));
    syncCanals(state.shaping.sequence, state.shaping.technique, model.canals.map((c) => c.spec.id));
    const { outcomes: _o, ...res } = r;
    onComplete(demo ? demoResult(res) : res);
  };
  demoRegistry.shaping = () => {
    const t: Technique = useApp.getState().proc.shaping.technique ?? 'stepBack';
    const state = useApp.getState().proc;
    const ins = canalInputs(model.canals, state);
    const seq = ins.flatMap((c) => idealSequence(c, t));
    const iaf = Object.fromEntries(ins.map((c) => [c.id, c.iafTrue]));
    patch('shaping', { technique: t, sequence: seq, iaf });
    syncCanals(seq, t, model.canals.map((c) => c.spec.id));
    finish(true);
  };

  const last = files[files.length - 1];
  const lastIrrigated = !!last?.irrigated;
  const sep = live?.separationRisk ?? 0;

  return (
    <div className="stack">
      <div className="howto">
        <Icon name="touch_app" />
        <span><b>Pick a canal, a file and a depth, then insert.</b> The cyan ring marks working length; the canal turns cream as it is cleaned and widens with each file. Irrigate and recapitulate between files.</span>
      </div>

      <div className="label">Technique <Tip src="GROSSMAN" loc="Cleaning and shaping">Step-back: apical preparation to the MAF first, then larger files 1 mm shorter each. Crown-down: coronal enlargement first, then progressively smaller files deeper. Rotary NiTi: glide path, then the engine files in sequence.</Tip></div>
      <div className="seg" role="group" aria-label="Technique">
        {TECH.map((t) => <button key={t.id} className={technique === t.id ? 'on' : ''} onClick={() => setTechnique(t.id)} data-technique={t.id}>{t.label}</button>)}
      </div>

      <div className="label">Canal</div>
      <div className="sx-canals" role="tablist">
        {model.canals.map((c) => (
          <button key={c.spec.id} role="tab" aria-selected={c.spec.id === canal.spec.id} className={`chip${c.spec.id === canal.spec.id ? ' on' : ''}`} onClick={() => { haptic(6); setActive(c.spec.id); ui.clear(); }} data-canal={c.spec.id}>
            {shapedIds.has(c.spec.id) && <Icon name="check_circle" fill />}{c.spec.label}
          </button>
        ))}
      </div>
      <div className="sx-facts">
        <div className="sx-fact"><span>WL</span><b>{fmt(wl)}</b><small>{estimated ? 'estimated' : 'from step 5'}</small></div>
        <div className="sx-fact"><span>Curve</span><b>{Math.round(input.curvatureDeg)}°</b><small>{input.curvatureDeg >= SHAPING.severeCurveDeg.v ? 'severe' : input.curvatureDeg >= SHAPING.moderateCurveDeg.v ? 'moderate' : 'straight'}</small></div>
        <div className="sx-fact"><span>Apical</span><b>{live?.maf ? `#${live.maf}` : '—'}</b><small>{live?.reachedWL ? 'at WL' : 'not at WL'}</small></div>
      </div>
      {estimated && <div className="sx-alert warn"><Icon name="warning" fill /> Working length was not set in step 5, so an estimate is used. Go back and measure it for a graded case.</div>}

      {technique && technique !== 'rotary' || (technique === 'rotary' && useHandInRotary) ? (
        <>
          <div className="label">First binding file at WL <Tip src={SHAPING.mafAboveFirstBinding.src} loc={SHAPING.mafAboveFirstBinding.loc}>Start small and go up one size at a time. The first file that binds at WL is the initial apical file; the master apical file is usually 3 sizes larger.</Tip></div>
          <div className="sx-gauge">
            {GAUGE.map((s) => (
              <button key={s} className={gauge[s] ?? ''} onClick={() => tapGauge(s)} data-gauge={s}>
                <i className="sx-dot" style={{ background: colourOf(s) }} />#{s}
              </button>
            ))}
          </div>
          {gaugeMsg && <div className="sx-msg">{gaugeMsg}</div>}
        </>
      ) : null}

      {technique && (
        <>
          {technique === 'rotary' && (
            <div className="seg">
              <button className={useHandInRotary ? 'on' : ''} onClick={() => setUseHandInRotary(true)}>Hand (glide path)</button>
              <button className={!useHandInRotary ? 'on' : ''} onClick={() => { setUseHandInRotary(false); setLen(rotId === 'SX' ? Math.round(wl * 0.4 * 2) / 2 : wl); }}>Rotary files</button>
            </div>
          )}
          {rotaryMode ? (
            <>
              <div className="label">Rotary file <Tip src={ROTARY_SET.src} loc={ROTARY_SET.loc}>{ROTARY_SET.note}</Tip></div>
              <div className="sx-tray" role="listbox" aria-label="Rotary files">
                {ROTARY_SET.v.map((r) => (
                  <button key={r.id} role="option" aria-selected={rotId === r.id} className={`sx-file${rotId === r.id ? ' on' : ''}`} onClick={() => { haptic(6); setRotId(r.id); setLen(r.depth === 'coronal' ? Math.round(wl * 0.4 * 2) / 2 : wl); }} data-rotary={r.id}>
                    <span className="sx-handle niti"><i style={{ background: r.ringHex }} /></span>{r.id}<small>{r.tip}/.{String(Math.round(r.taper * 100)).padStart(2, '0')}</small>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="label">Hand file <Tip src={HAND_FILES[kind].how.src} loc={HAND_FILES[kind].how.loc}>{HAND_FILES[kind].how.v}</Tip></div>
              <div className="seg">
                {(['K', 'H'] as const).map((k) => <button key={k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)} data-kind={k}>{HAND_FILES[k].label}</button>)}
              </div>
              <div className="sx-tray" role="listbox" aria-label="ISO file sizes">
                {HAND_TRAY_SIZES.map((s) => (
                  <button key={s} role="option" aria-selected={size === s} className={`sx-file${size === s ? ' on' : ''}`} onClick={() => { haptic(6); setSize(s); }} data-size={s}>
                    <span className="sx-handle" style={{ background: colourOf(s), borderRadius: kind === 'H' ? '50%' : undefined }} />#{s}<small>{ISO_COLOURS[s]?.name}</small>
                  </button>
                ))}
              </div>
              <div className="label">Motion</div>
              <div className="opts" style={{ gridTemplateColumns: '1fr 1fr' }}>
                {(['watchWinding', 'balancedForce', 'filing', 'reaming'] as Motion[]).map((m) => (
                  <button key={m} className={`opt${motion === m ? ' on' : ''}`} onClick={() => setMotion(m)} data-motion={m}>{MOTION_LABEL[m]}</button>
                ))}
              </div>
            </>
          )}

          <div className="label">Depth from reference <Tip src="GROSSMAN">Set the rubber stop at the length you want and keep it against the reference cusp. A file at WL is within {SHAPING.atWLToleranceMm.v} mm of it.</Tip></div>
          <div className="card">
            <div className="sx-readout"><span><b>{fmt(len)}</b> mm</span><span className={depthClass}>{Math.abs(delta) < 0.01 ? 'at WL' : delta > 0 ? `${fmt(delta)} beyond WL` : `${fmt(-delta)} short of WL`}</span></div>
            <div className="sx-depth">
              <button className="sx-step" aria-label="Shorter" onClick={() => setLen((l) => Math.max(0, l - 0.5))}>−</button>
              <input type="range" min={0} max={Math.ceil(input.foramenLen + 2)} step={0.5} value={len} onChange={(e) => setLen(Number(e.target.value))} aria-label="Depth in mm" data-testid="depth" />
              <button className="sx-step" aria-label="Longer" onClick={() => setLen((l) => l + 0.5)}>+</button>
            </div>
            <div className="sx-quick">
              <button className="chip" onClick={() => setLen(wl)}>WL</button>
              <button className="chip" onClick={() => setLen(wl - 0.5)}>WL −0.5</button>
              <button className="chip" onClick={() => setLen(wl - 1)}>WL −1</button>
              <button className="chip" onClick={() => setLen(Math.round(wl * 0.6 * 2) / 2)}>Coronal ⅔</button>
            </div>
          </div>
          <div className="row">
            {!rotaryMode && <button className={`chip${precurve ? ' on' : ''}`} onClick={() => setPrecurve(!precurve)} aria-pressed={precurve}><Icon name="swap_vert" /> Precurve</button>}
            <button className={`chip${force ? ' on' : ''}`} onClick={() => setForce(!force)} aria-pressed={force} data-testid="force"><Icon name="bolt" /> Firm apical pressure</button>
          </div>

          <div className="sx-actions">
            <button className="btn primary" onClick={insert} data-testid="insert-file"><Icon name="vertical_align_bottom" /> Insert {rotaryMode ? rot.id : `${kind} #${size}`} to {fmt(len)} mm</button>
            <button className={`btn ghost${lastIrrigated ? ' done' : ''}`} onClick={irrigate} disabled={!last} data-testid="irrigate"><Icon name="water_drop" /> {lastIrrigated ? 'Irrigated' : 'Irrigate NaOCl'}</button>
            <button className={`btn ghost${recapPending ? ' done' : ''}`} onClick={recap} disabled={!last} data-testid="recap"><Icon name="replay" /> {recapPending ? 'Recapitulated' : 'Recapitulate'}</button>
          </div>

          <div className="card live">
            <div className="mtr">
              <div className="mtr-top"><span>Separation risk</span><b className={sep < 0.25 ? 'ok' : ''}>{Math.round(sep * 100)}%</b></div>
              <div className="meter"><i style={{ width: `${Math.max(3, Math.round(sep * 100))}%` }} /></div>
            </div>
            <div className={`safety ${live?.pastForamen || live?.ledge || live?.zip || live?.separated ? 'bad' : live && live.overWLMm > SHAPING.overWLToleranceMm.v ? 'bad' : live && live.transportationMm > 0.1 ? 'warn' : 'ok'}`}>
              <Icon name={live?.separated || live?.pastForamen || live?.ledge || live?.zip ? 'error' : 'shield'} fill />
              {live?.separated ? 'File separated' : live?.pastForamen ? 'Past the foramen' : live?.ledge ? 'Ledge on the outer curve' : live?.zip ? `Apical zip, ${live.transportationMm} mm transported` : live && live.overWLMm > SHAPING.overWLToleranceMm.v ? 'Beyond working length' : live && live.transportationMm > 0.1 ? `Some transportation (${live.transportationMm} mm)` : 'Canal centred, patent'}
            </div>
          </div>

          <div className="label">This canal <span className="muted" style={{ textTransform: 'none', letterSpacing: 0, fontWeight: 500 }}>· {files.length} file{files.length === 1 ? '' : 's'}</span></div>
          <div className="sx-log" data-testid="file-log">
            {files.length === 0 && <div className="sx-empty">No files yet.</div>}
            {files.map((f, i) => (
              <div key={i} className={`sx-log-row${f.toLength > wl + SHAPING.overWLToleranceMm.v ? ' over' : ''}`}>
                <i className="dot" style={{ background: f.kind === 'rotary' ? '#e3bf6a' : colourOf(f.size) }} />
                <span><b>{f.kind === 'rotary' ? f.fileId : `${f.kind} #${f.size}`}</b> · {fmt(f.toLength)} mm{Math.abs(f.toLength - wl) <= SHAPING.atWLToleranceMm.v ? ' · WL' : ''}{f.force ? ' · forced' : ''}</span>
                <span className="flags">
                  <span className={`ms${f.recap ? ' on' : ''}`} title="Recapitulated before">replay</span>
                  <span className={`ms${f.irrigated ? ' on' : ''}`} title="Irrigated after">water_drop</span>
                </span>
              </div>
            ))}
          </div>
          <div className="row">
            <button className="btn ghost sm" onClick={undo} disabled={!files.length}><Icon name="restart_alt" /> Undo last</button>
            <button className="btn ghost sm" data-testid="demo" onClick={() => demoRegistry.shaping?.()}><Icon name="auto_fix_high" /> Show me</button>
          </div>
        </>
      )}
      {!technique && (
        <div className="row"><button className="btn ghost" data-testid="demo" onClick={() => demoRegistry.shaping?.()}><Icon name="auto_fix_high" /> Show me</button></div>
      )}

      <button className="btn primary full" data-testid="confirm" disabled={!technique || !allReached} onClick={() => finish(false)}>
        <Icon name="fact_check" /> {allReached ? 'Finish shaping' : `Shape every canal to WL (${shapedIds.size}/${model.canals.length})`}
      </button>
    </div>
  );
}
