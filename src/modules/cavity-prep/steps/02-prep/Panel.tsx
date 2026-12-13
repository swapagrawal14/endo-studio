import { useEffect } from 'react';
import type { StepPanelProps } from '../../../../core/types';
import { useApp } from '../../../../core/store';
import { demoRegistry } from '../../../../core/testHooks';
import { demoResult } from '../../../../core/scoring';
import { getSession, remeshAll } from '../../../../anatomy/session';
import { Icon } from '../../../../ui/Icon';
import { Tip } from '../../../../ui/Tip';
import { haptic } from '../../../../ui/haptics';
import { CAVITY, CLASS_INFO } from '../../../../data/cavityPrep';
import { getCavityCase } from '../../../../data/cavityCases';
import { activeField, ensureField, useCavity } from '../../state';
import { BURS } from '../../burs';
import { carveIdeal } from '../../field';
import { computeCavityMetrics, type CavityMetrics } from '../../metrics';
import { prepContext } from '../../context';
import { frameLesion } from '../../camera';
import { gradePrep } from './grade';
import '../../cavity.css';

type Tone = 'ok' | 'warn' | 'bad' | 'na';

/** a value on a scale with the target band shaded */
function Gauge({ label, value, unit, lo, hi, min, max, tone, note, tip }: {
  label: string; value: number | null; unit: string; lo: number; hi: number; min: number; max: number; tone: Tone; note?: string; tip?: string;
}) {
  const pos = (x: number) => `${Math.max(0, Math.min(100, ((x - min) / (max - min)) * 100))}%`;
  return (
    <div className={`cv-g ${tone}`}>
      <div className="mtr-top">
        <span>{label}{tip && <Tip src="STURDEVANT">{tip}</Tip>}</span>
        <b>{value === null ? '–' : `${value > 0 && unit === '°' ? '+' : ''}${value.toFixed(unit === '°' ? 1 : 2)}${unit === '%' ? '%' : ` ${unit}`}`}</b>
      </div>
      <div className="cv-track">
        <i className="band" style={{ left: pos(lo), width: `calc(${pos(hi)} - ${pos(lo)})` }} />
        {value !== null && <b className="mark" style={{ left: pos(value) }} />}
      </div>
      {note && <small className="cv-note">{note}</small>}
    </div>
  );
}

const bandTone = (x: number, lo: number, hi: number, soft: number): Tone => (x >= lo && x <= hi ? 'ok' : x >= lo - soft && x <= hi + soft ? 'warn' : 'bad');

function LiveMeters({ m }: { m: CavityMetrics | null }) {
  const caseId = useCavity((s) => s.caseId);
  const material = useCavity((s) => s.material);
  const nbMm3 = useCavity((s) => s.neighbourMm3);
  const c = getCavityCase(caseId);
  const amalgam = material === 'amalgam';
  const occl = c.kind === 'occlusal' || c.kind === 'proximalPost';
  const floors = m?.floors ?? [];
  const rdt = m ? m.rdtMm : null;
  const rdtTone: Tone = !m ? 'na' : m.exposure ? 'bad' : m.rdtMm < CAVITY.rdtSafeMm.v ? 'bad' : m.rdtMm < CAVITY.rdtModerateMm.v ? 'warn' : 'ok';
  const wallBand = occl ? CAVITY.amalgamWallConvergenceDeg.v : CAVITY.amalgamPerpWallDeg.v;
  return (
    <div className="card live cv-live" data-testid="cavity-meters">
      <div className="label" style={{ margin: '0 0 6px' }}>Live check</div>
      {floors.length ? floors.map((fl) => (
        <Gauge key={fl.id} label={`${fl.label}: depth into dentin`} value={fl.depth} unit="mm" lo={fl.target[0]} hi={fl.target[1]} min={-1} max={1.6}
          tone={bandTone(fl.depth, fl.target[0], fl.target[1], 0.25)} note={`${Math.round(fl.coverage * 100)}% of the floor in dentin · ideal ≈ ${fl.ideal} mm`}
          tip={fl.id === 'pulpal' ? CAVITY.amalgamPulpalIntoDentinMm.note : CAVITY.amalgamAxialIntoDentinMm.note} />
      )) : (
        <Gauge label="Depth into dentin (deepest cut)" value={m ? m.deepestIntoDentin : null} unit="mm" lo={-1} hi={2} min={-1} max={2.5} tone="na"
          note={amalgam ? 'Depth set by the caries for this design' : 'Composite: depth set by the caries, no fixed floor'} />
      )}
      <Gauge label="Outline extension" value={m ? m.outlineCoverage * 100 : null} unit="%" lo={90} hi={100} min={0} max={100}
        tone={!m ? 'na' : m.outlineCoverage >= 0.9 && m.overExtMm === 0 ? 'ok' : m.overExtMm > 0.6 ? 'bad' : 'warn'}
        note={m ? (m.overExtMm > 0 ? `Over-extended ${m.overExtMm.toFixed(2)} mm past the ideal` : 'Within the ideal outline') : 'Opened share of the ideal outline'} />
      {m?.isthmus ? (
        <Gauge label="Isthmus width" value={m.isthmus.mean} unit="mm" lo={CAVITY.isthmusMinMm.v} hi={m.isthmus.icd * CAVITY.isthmusIdealFractionICD.v + 0.25} min={0} max={m.isthmus.icd * 0.5}
          tone={m.isthmus.max > m.isthmus.icd * CAVITY.isthmusLimitFractionICD.v + 0.1 ? 'bad' : m.isthmus.mean > m.isthmus.icd * 0.25 + 0.25 ? 'warn' : 'ok'}
          note={`Widest ${m.isthmus.max.toFixed(2)} mm = ${Math.round(m.isthmus.frac * 100)}% of the ${m.isthmus.icd.toFixed(1)} mm intercuspal distance (limit 33%)`} tip={CAVITY.isthmusIdealFractionICD.note} />
      ) : (
        <div className="cv-g na"><div className="mtr-top"><span>Isthmus width</span><b>{amalgam && occl ? '–' : 'n/a'}</b></div><small className="cv-note">{amalgam && occl ? 'Cut along the fissures to read it' : 'Not part of this preparation design'}</small></div>
      )}
      <div className="cv-g">
        <div className="mtr-top"><span>Wall convergence <Tip src="STURDEVANT" loc={CAVITY.amalgamWallConvergence.loc}>{`${CAVITY.amalgamWallConvergence.note} ${amalgam ? CAVITY.amalgamWallConvergenceDeg.note : CAVITY.compositeWallsNotGraded.note}`}</Tip></span><b>{amalgam ? `target ${wallBand[0]}…${wallBand[1]}°` : 'not graded'}</b></div>
        <div className="cv-walls">
          {(m?.walls ?? []).length === 0 && <small className="cv-note">Cut deeper than about 1 mm to read the walls (+ converges toward the surface, − diverges)</small>}
          {(m?.walls ?? []).map((w) => (
            <span key={w.name} className={`cv-wall ${amalgam ? bandTone(w.deg, wallBand[0], wallBand[1], 2) : 'na'}`}>{w.name.replace(' wall', '')} <b>{w.deg > 0 ? '+' : ''}{w.deg.toFixed(1)}°</b></span>
          ))}
        </div>
      </div>
      <Gauge label="Pulp: remaining dentin" value={rdt} unit="mm" lo={CAVITY.rdtSafeMm.v} hi={3} min={0} max={3} tone={rdtTone}
        note={!m ? 'Toggle X-ray to see the pulp' : m.exposure ? 'EXPOSED' : m.rdtMm < CAVITY.rdtSafeMm.v ? 'High risk: below 0.5 mm' : m.rdtMm < CAVITY.rdtModerateMm.v ? 'Moderate risk: liner advised' : 'Low risk'} tip={CAVITY.rdtSafeMm.note} />
      <div className="cv-chips">
        <span className={`cv-chip ${!m ? 'na' : m.cariesLeftMm3 <= CAVITY.cariesLeftToleranceMm3.v ? 'ok' : 'warn'}`}><Icon name="target" /> Caries left {m ? `${m.cariesLeftMm3.toFixed(2)} mm³` : '–'}</span>
        {m?.ridges.map((r) => (
          <span key={r.side} className={`cv-chip ${r.mm >= (c.fdi % 10 >= 6 ? CAVITY.marginalRidgeMolarMm.v : CAVITY.marginalRidgePremolarMm.v) - 0.15 ? 'ok' : 'warn'}`}>{r.side === 1 ? 'Mesial' : 'Distal'} ridge {r.mm.toFixed(2)} mm</span>
        ))}
        {m?.box && (
          <span className={`cv-chip ${m.box.facial >= 0.2 && m.box.lingual >= 0.2 && m.box.gingival >= 0.4 ? 'ok' : 'warn'}`}>Box past contact F {m.box.facial.toFixed(2)} · L {m.box.lingual.toFixed(2)} · G {m.box.gingival.toFixed(2)} mm</span>
        )}
        {m?.bevel && <span className={`cv-chip ${m.bevel.widthMm >= 0.5 ? 'ok' : 'warn'}`}>Bevel {m.bevel.widthMm.toFixed(2)} mm</span>}
        {m && m.unwantedBevelMm2 > 0.3 && <span className="cv-chip bad">Bevel not indicated</span>}
        {nbMm3 > CAVITY.neighbourDamageMm3.v && <span className="cv-chip bad"><Icon name="warning" /> Adjacent tooth nicked</span>}
      </div>
    </div>
  );
}

export function Panel({ onComplete }: StepPanelProps) {
  const ui = useCavity();
  const guide = useApp((s) => s.view.guide);
  const setView = useApp((s) => s.setView);
  const c = getCavityCase(ui.caseId);
  const material = ui.material ?? (c.materials.composite.ok ? 'composite' : 'amalgam');
  useEffect(() => {
    const f = ensureField();
    const t = setTimeout(() => frameLesion(f, 'bur'), 120);
    return () => clearTimeout(t);
  }, [ui.caseId, ui.material]);

  const finish = (demo = false) => {
    const f = ensureField();
    const st = useCavity.getState();
    const m = computeCavityMetrics(f);
    st.set({ metrics: m });
    const r = gradePrep(m, prepContext(f, c, demo ? (material === 'amalgam' ? ['b245'] : ['round']) : st.bursUsed, demo ? 0 : st.neighbourMm3));
    onComplete(demo ? demoResult(r) : r);
  };
  const fresh = () => { ensureField(true); haptic(10); };
  const demo = () => {
    const f = ensureField(true);
    carveIdeal(f, true);
    remeshAll(getSession(f.model.spec.fdi));
    haptic([10, 30, 10]);
    finish(true);
  };
  demoRegistry['cavity-prep'] = demo;
  // render only reads the field; building it (which can switch the tooth) happens in the effect
  const f = activeField();
  return (
    <div className="stack cv">
      <div className="howto">
        <Icon name="touch_app" />
        <span><b>Press and hold on the lesion to drill.</b> Hold still to sink along the bur, slide to cut sideways at that depth. Release and press again to start a new depth. Drag the background to rotate; <b>X-ray</b> shows the pulp.</span>
      </div>
      <div className="card cv-brief">
        <b>{c.title}</b>
        <span>{CLASS_INFO[c.cls].title} · {material === 'amalgam' ? 'Amalgam' : 'Composite'} preparation</span>
        <small>{c.approach}.</small>
      </div>
      <div className="label">Bur <Tip src="STURDEVANT" loc="Burs for tooth preparation">{CAVITY.bur245.note} {CAVITY.bur330.note} {CAVITY.burRound4.note}</Tip></div>
      <div className="opts cv-burs">
        {BURS.map((b) => (
          <button key={b.id} className={`opt${ui.burId === b.id ? ' on' : ''}`} data-bur={b.id} onClick={() => { haptic(8); useCavity.getState().set({ burId: b.id }); }}>
            <span>{b.label}<small>{b.note}</small></span>
          </button>
        ))}
      </div>
      <div className="row cv-views">
        <button className={`cv-chipbtn${guide ? ' on' : ''}`} onClick={() => setView({ guide: !guide })} aria-pressed={guide}><Icon name="target" /> Ghost ideal</button>
        <button className="cv-chipbtn" onClick={() => f && frameLesion(f, 'bur')}><Icon name="view_in_ar" /> Bur view</button>
        <button className="cv-chipbtn" onClick={() => f && frameLesion(f, 'side')}><Icon name="flip" /> Side view</button>
      </div>
      <LiveMeters m={ui.metrics} />
      <div className="row">
        <button className="btn ghost" onClick={fresh}><Icon name="restart_alt" /> Fresh tooth</button>
        <button className="btn ghost" data-testid="demo" onClick={demo}><Icon name="auto_fix_high" /> Show me</button>
      </div>
      <button className="btn primary full" data-testid="confirm" disabled={!ui.metrics || ui.metrics.removedMm3 < 0.5} onClick={() => finish(false)}>
        <Icon name="fact_check" /> Finish preparation
      </button>
    </div>
  );
}
