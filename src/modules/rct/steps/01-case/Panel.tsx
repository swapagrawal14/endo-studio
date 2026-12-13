import { Fragment, useState } from 'react';
import type { ApicalDiagnosis, PulpDiagnosis, StepPanelProps } from '../../../../core/types';
import { useApp } from '../../../../core/store';
import { FDI_ALL, getTooth } from '../../../../data/teeth';
import { APICAL_LABELS, PULP_LABELS, SCENARIOS, getScenario } from '../../../../data/scenarios';
import { Radiograph } from '../../../../ui/Radiograph';
import { Tip } from '../../../../ui/Tip';
import { Icon } from '../../../../ui/Icon';
import { haptic } from '../../../../ui/haptics';
import { demoRegistry } from '../../../../core/testHooks';
import { demoResult } from '../../../../core/scoring';
import { gradeCase } from './grade';

const UPPER = FDI_ALL.slice(0, 16);
const LOWER = FDI_ALL.slice(16);

export function Panel({ onComplete }: StepPanelProps) {
  const c = useApp((s) => s.proc.case);
  const setTooth = useApp((s) => s.setTooth);
  const patch = useApp((s) => s.patch);
  const [showX, setShowX] = useState(false);
  const tooth = getTooth(c.fdi);
  const sc = getScenario(c.scenarioId);
  const h = sc.history(tooth.name.toLowerCase());
  const pick = (fdi: number) => { haptic(8); setTooth(fdi); };
  demoRegistry.case = () => {
    patch('case', { pulpChoice: sc.answer.pulp, apicalChoice: sc.answer.apical, viewedIopa: true });
    onComplete(demoResult(gradeCase({ ...c, pulpChoice: sc.answer.pulp, apicalChoice: sc.answer.apical, viewedIopa: true })));
  };
  return (
    <div className="stack">
      <div className="label">Tooth (FDI) <Tip src="WHEELER">Crown and root sizes per tooth come from Wheeler's mean measurements. Canal options follow Vertucci (1984) and Cohen.</Tip></div>
      <div className="odonto" role="group" aria-label="Choose a tooth">
        <div className="odonto-row">{UPPER.map((f) => <button key={f} className={`tooth-btn${f === c.fdi ? ' on' : ''}${f % 10 >= 6 ? ' molar' : ''}`} onClick={() => pick(f)} data-fdi={f}>{f}</button>)}</div>
        <div className="odonto-mid"><span>Right</span><span>Maxillary ↑ · Mandibular ↓</span><span>Left</span></div>
        <div className="odonto-row">{LOWER.map((f) => <button key={f} className={`tooth-btn${f === c.fdi ? ' on' : ''}${f % 10 >= 6 ? ' molar' : ''}`} onClick={() => pick(f)} data-fdi={f}>{f}</button>)}</div>
      </div>
      <div className="card tooth-card">
        <b>{tooth.name}</b> <span className="muted">· Universal #{tooth.universal}</span>
        <dl className="kv">
          <dt>Crown</dt><dd>{tooth.crown.v.length} mm long, {tooth.crown.v.mdCrown} MD × {tooth.crown.v.blCrown} BL</dd>
          <dt>Root</dt><dd>{tooth.rootLength.v} mm · {tooth.roots.length} {tooth.roots.length > 1 ? 'roots' : 'root'}</dd>
          <dt>Average length</dt><dd>{tooth.avgLength.v} mm</dd>
        </dl>
      </div>
      <div className="label">Canal anatomy</div>
      <div className="opts">
        {tooth.variants.map((v) => (
          <button key={v.id} className={`opt${v.id === c.variantId ? ' on' : ''}`} onClick={() => setTooth(c.fdi, v.id)} data-variant={v.id}>
            <span>{v.label}<small>{v.vertucci ? `${v.vertucci} · ` : ''}{v.prevalence.v}</small></span>
          </button>
        ))}
      </div>
      <div className="label">Patient</div>
      <div className="seg scen">
        {SCENARIOS.map((s) => (
          <button key={s.id} className={s.id === c.scenarioId ? 'on' : ''} onClick={() => patch('case', { scenarioId: s.id, pulpChoice: undefined, apicalChoice: undefined })}>{s.title}</button>
        ))}
      </div>
      <div className="card history">
        <p className="cc"><Icon name="history_edu" /> “{h.complaint}”</p>
        <p>{h.hpi}</p>
        <dl className="kv">{h.tests.map((t) => <Fragment key={t.label}><dt>{t.label}</dt><dd>{t.value}</dd></Fragment>)}</dl>
      </div>
      {showX ? (
        <Radiograph caption="Pre-operative IOPA, paralleling technique" />
      ) : (
        <button className="btn ghost full" data-testid="view-iopa" onClick={() => { setShowX(true); patch('case', { viewedIopa: true }); }}><Icon name="radiology" /> Take the pre-op IOPA</button>
      )}
      <div className="label">Pulpal diagnosis <Tip src="AAE">AAE terminology: normal pulp, reversible pulpitis, symptomatic or asymptomatic irreversible pulpitis, pulp necrosis, previously treated.</Tip></div>
      <div className="opts">
        {(Object.keys(PULP_LABELS) as PulpDiagnosis[]).map((k) => (
          <button key={k} className={`opt${c.pulpChoice === k ? ' on' : ''}`} onClick={() => patch('case', { pulpChoice: k })} data-pulp={k}>{PULP_LABELS[k]}</button>
        ))}
      </div>
      <div className="label">Apical diagnosis</div>
      <div className="opts">
        {(Object.keys(APICAL_LABELS) as ApicalDiagnosis[]).map((k) => (
          <button key={k} className={`opt${c.apicalChoice === k ? ' on' : ''}`} onClick={() => patch('case', { apicalChoice: k })} data-apical={k}>{APICAL_LABELS[k]}</button>
        ))}
      </div>
      <button className="btn primary full" data-testid="confirm" disabled={!c.pulpChoice || !c.apicalChoice} onClick={() => onComplete(gradeCase(c))}>
        <Icon name="fact_check" /> Confirm diagnosis
      </button>
    </div>
  );
}
