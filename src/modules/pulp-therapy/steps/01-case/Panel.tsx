import { Fragment, useEffect, useState } from 'react';
import type { StepPanelProps } from '../../../../core/types';
import { useApp } from '../../../../core/store';
import { getSession, resetCarve } from '../../../../anatomy/session';
import { DX_LABELS, PROC_LABELS, casesFor, type PulpDx } from '../../../../data/pulpCases';
import { getTooth } from '../../../../data/teeth';
import { Tip } from '../../../../ui/Tip';
import { Icon } from '../../../../ui/Icon';
import { demoRegistry } from '../../../../core/testHooks';
import { demoResult } from '../../../../core/scoring';
import { PulpXray } from '../../PulpXray';
import { usePulp, useCurrentCase } from '../../state';
import { idealCase } from '../../ideal';
import { useCutaway } from '../../ui';
import { Choice } from '../../ui';
import { gradeCase } from './grade';

const CASES = casesFor('pulp-therapy');
const DX = Object.keys(DX_LABELS) as PulpDx[];

/** Point the shared store (3D tooth, radiograph) at the case's tooth, on a fresh voxel grid. */
export function loadCaseTooth(tooth: number) {
  const app = useApp.getState();
  if (app.proc.case.fdi !== tooth) app.setTooth(tooth);
  resetCarve(getSession(tooth));
  useApp.getState().bumpGrid();
}

export function Panel({ onComplete }: StepPanelProps) {
  useCutaway(false);
  const c = useCurrentCase();
  const a = usePulp((s) => s.case);
  const set = usePulp((s) => s.set);
  const setCase = usePulp((s) => s.setCase);
  const commit = usePulp((s) => s.commit);
  const [showX, setShowX] = useState(false);
  useEffect(() => { loadCaseTooth(c.tooth); }, [c.tooth]);
  const t = getTooth(c.tooth);
  const pick = (id: string) => { setCase(id); setShowX(false); };
  const finish = (demo: boolean) => {
    const ans = demo ? idealCase(c) : a;
    if (demo) set('case', ans);
    commit('case');
    const r = gradeCase(c, ans);
    onComplete(demo ? demoResult(r) : r);
  };
  demoRegistry['pt-case'] = () => finish(true);
  return (
    <div className="stack">
      <div className="label">Patient <Tip src="AAPD">Cases follow the AAPD pulp therapy guideline indications: pulp status from history, clinical signs and the radiograph decides the procedure.</Tip></div>
      <div className="opts">
        {CASES.map((k) => (
          <button key={k.id} className={`opt${k.id === c.id ? ' on' : ''}`} onClick={() => pick(k.id)} data-case={k.id}>
            <span>{k.title}<small>{getTooth(k.tooth).fdi} · {k.age} y</small></span>
          </button>
        ))}
      </div>
      <div className="card history">
        <p className="cc"><Icon name="history_edu" /> “{c.complaint}”</p>
        <p>{c.hpi}</p>
        <dl className="kv">
          <dt>Tooth</dt><dd>{t.fdi} {t.name}{t.primary ? ' (primary)' : c.tooth > 1000 ? ' (immature, open apex)' : ''}</dd>
          {c.tests.map((x) => <Fragment key={x.label}><dt>{x.label}</dt><dd>{x.value}</dd></Fragment>)}
        </dl>
      </div>
      {showX ? (
        <PulpXray caption="Pre-operative IOPA" />
      ) : (
        <button className="btn ghost full" data-testid="view-iopa" onClick={() => { setShowX(true); set('case', { viewedXray: true }); }}><Icon name="radiology" /> Take the pre-op IOPA</button>
      )}
      <div className="label">Pulpal diagnosis</div>
      <Choice options={DX} value={a.dxChoice} onPick={(v) => set('case', { dxChoice: v })} labels={DX_LABELS} testid="dx" />
      <div className="label">Treatment <Tip src="AAPD">AAPD wording: indirect pulp treatment, direct pulp cap, pulpotomy, pulpectomy; for immature permanent teeth, apexogenesis (root formation) and apexification (root end closure).</Tip></div>
      <Choice options={c.offered} value={a.procChoice} onPick={(v) => set('case', { procChoice: v })} labels={PROC_LABELS} testid="proc" />
      <button className="btn primary full" data-testid="confirm" disabled={!a.procChoice || !a.dxChoice} onClick={() => finish(false)}>
        <Icon name="fact_check" /> Confirm plan
      </button>
    </div>
  );
}
