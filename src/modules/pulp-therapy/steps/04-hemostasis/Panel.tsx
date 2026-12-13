import type { StepPanelProps } from '../../../../core/types';
import { PT } from '../../../../data/pulpTherapy';
import { PROC_LABELS } from '../../../../data/pulpCases';
import { Icon } from '../../../../ui/Icon';
import { Tip } from '../../../../ui/Tip';
import { haptic } from '../../../../ui/haptics';
import { demoRegistry } from '../../../../core/testHooks';
import { demoResult } from '../../../../core/scoring';
import { ProcBanner } from '../../ProcBanner';
import { AGENT_LABELS, family, hemostasisLimit } from '../../procedures';
import { usePulp, useCurrentCase, type HemoAgent } from '../../state';
import { idealHemo } from '../../ideal';
import { useCutaway } from '../../ui';
import { Choice, Slider } from '../../ui';
import { POINTS_TO_DRY, bleedingStopped, gradeHemostasis } from './grade';

const AGENTS = Object.keys(AGENT_LABELS) as HemoAgent[];

export function Panel({ onComplete }: StepPanelProps) {
  useCutaway(true);
  const c = useCurrentCase();
  const proc = c.answer;
  const fam = family(proc);
  const a = usePulp((s) => s.hemo);
  const set = usePulp((s) => s.set);
  const commit = usePulp((s) => s.commit);
  const setEscalated = usePulp((s) => s.setEscalated);
  const lim = hemostasisLimit(proc);
  const stopped = bleedingStopped(c, a.minutes);
  const finish = (demo: boolean) => {
    const ans = demo ? idealHemo(proc, c) : a;
    if (demo) set('hemo', ans);
    setEscalated(ans.decision === 'escalate');
    commit('hemo');
    const r = gradeHemostasis(proc, c, ans);
    onComplete(demo ? demoResult(r) : r);
  };
  demoRegistry['pt-hemo'] = () => finish(true);
  const esc = c.escalateTo && c.escalateTo !== 'extraction' ? PROC_LABELS[c.escalateTo] : 'Extraction';

  if (fam === 'ipc') return (
    <div className="stack">
      <ProcBanner />
      <div className="card"><p>Caries removed. Over the pulp: leathery, slightly discoloured dentin. No pink blush, no bleeding point.</p></div>
      <Choice options={['noExposure', 'exposure'] as const} value={a.ipcCheck} onPick={(v) => set('hemo', { ipcCheck: v })} labels={{ noExposure: 'No exposure: go on to the liner', exposure: 'Treat as an exposure: direct cap' }} testid="ipc" />
      <button className="btn primary full" data-testid="confirm" disabled={!a.ipcCheck} onClick={() => finish(false)}><Icon name="check" /> Confirm</button>
    </div>
  );

  if (fam === 'canal') return (
    <div className="stack">
      <ProcBanner />
      <div className="label">Dry the canals</div>
      <div className="card"><p>Paper points used: <b>{a.paperPoints}</b> · {a.paperPoints >= POINTS_TO_DRY ? 'last one came out dry' : a.paperPoints ? 'still wet' : 'canals wet after irrigation'}</p></div>
      <button className="btn ghost full" data-testid="paper-point" onClick={() => { haptic(8); set('hemo', { paperPoints: a.paperPoints + 1 }); }}><Icon name="opacity" /> Insert a paper point</button>
      <div className="label">Inter-appointment dressing <Tip src="COHEN" loc={PT.caohDressingWeeks.loc}>{PT.caohDressingWeeks.note}</Tip></div>
      <Choice options={['none', 'caoh', 'formocresol'] as const} value={a.dressing} onPick={(v) => set('hemo', { dressing: v })} labels={{ none: 'None, fill today', caoh: 'Calcium hydroxide', formocresol: 'Formocresol pellet' }} testid="dressing" />
      {a.dressing === 'caoh' && <Slider label="Dressing left for" value={a.dressingWeeks} min={0} max={12} step={1} unit="weeks" onChange={(v) => set('hemo', { dressingWeeks: v })} testid="weeks" />}
      <button className="btn primary full" data-testid="confirm" disabled={!a.dressing} onClick={() => finish(false)}><Icon name="check" /> Confirm</button>
    </div>
  );

  return (
    <div className="stack">
      <ProcBanner />
      <div className="label">Haemostatic agent <Tip src={proc === 'pulpotomyPrimary' ? 'MCDONALD' : 'AAE_VPT'}>{proc === 'pulpotomyPrimary' ? PT.hemostasisPrimaryAgent.v : PT.hemostasisAgentPermanent.v}</Tip></div>
      <Choice options={AGENTS} value={a.agent} onPick={(v) => set('hemo', { agent: v })} labels={AGENT_LABELS} testid="agent" />
      <div className={`card${stopped ? '' : ' warn'}`} data-testid="bleed-status">
        <p><Icon name="bloodtype" /> {a.minutes === 0 ? 'Bright red bleeding from the pulp wound.' : stopped ? `Bleeding stopped after ${a.minutes} min.` : `Still bleeding after ${a.minutes} min.`}</p>
        <p className="muted"><Icon name="timer" /> Limit ≈ {lim.min} min <Tip src={lim.src}>{proc === 'pulpotomyPrimary' ? PT.hemostasisMaxMinPrimary.note : PT.hemostasisMaxMinPermanent.note}</Tip></p>
      </div>
      <button className="btn ghost full" data-testid="press" disabled={!a.agent} onClick={() => { haptic(10); set('hemo', { minutes: a.minutes + 1 }); }}><Icon name="timer" /> Hold the pellet 1 more minute</button>
      <div className="label">Decision</div>
      <Choice options={['proceed', 'escalate'] as const} value={a.decision} onPick={(v) => set('hemo', { decision: v })} labels={{ proceed: 'Haemostasis achieved: place the material', escalate: `Not controlled: change to ${esc}` }} testid="decision" />
      <button className="btn primary full" data-testid="confirm" disabled={!a.decision} onClick={() => finish(false)}><Icon name="check" /> Confirm</button>
    </div>
  );
}
