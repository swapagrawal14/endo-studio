import type { StepPanelProps } from '../../../../core/types';
import { PT } from '../../../../data/pulpTherapy';
import { getTooth } from '../../../../data/teeth';
import { Icon } from '../../../../ui/Icon';
import { Tip } from '../../../../ui/Tip';
import { demoRegistry } from '../../../../core/testHooks';
import { demoResult } from '../../../../core/scoring';
import { ProcBanner } from '../../ProcBanner';
import { PulpXray } from '../../PulpXray';
import { RESTORATION_LABELS } from '../../procedures';
import { usePulp, useCurrentCase, useProc, type RestorationId } from '../../state';
import { idealRest } from '../../ideal';
import { useCutaway } from '../../ui';
import { Choice, Slider } from '../../ui';
import { gradeRestore } from './grade';

const RESTS = Object.keys(RESTORATION_LABELS) as RestorationId[];

export function Panel({ onComplete }: StepPanelProps) {
  useCutaway(false);
  const c = useCurrentCase();
  const proc = useProc();
  const a = usePulp((s) => s.rest);
  const done = usePulp((s) => s.done.restore);
  const set = usePulp((s) => s.set);
  const commit = usePulp((s) => s.commit);
  const t = getTooth(c.tooth);
  const ctx = { anterior: t.isAnterior, needsPost: !!c.needsPost, primaryTooth: !!t.primary };
  const finish = (demo: boolean) => {
    const ans = demo ? idealRest(proc, c) : a;
    if (demo) set('rest', ans);
    commit('restore');
    const r = gradeRestore(proc, ctx, ans);
    onComplete(demo ? demoResult(r) : r);
  };
  demoRegistry['pt-restore'] = () => finish(true);
  return (
    <div className="stack">
      <ProcBanner />
      <div className="label">Restoration <Tip src="AAPD" loc={PT.sealingRestoration.loc}>{PT.sealingRestoration.v}. {t.primary ? PT.sscAfterPulpTherapy.v : ''}</Tip></div>
      <Choice options={RESTS} value={a.restoration} onPick={(v) => set('rest', { restoration: v })} labels={RESTORATION_LABELS} testid="rest" />
      <div className="label">When</div>
      <Choice options={['sameVisit', 'delayed'] as const} value={a.timing} onPick={(v) => set('rest', { timing: v })} labels={{ sameVisit: 'Definitive restoration this visit', delayed: 'Temporary now, definitive later' }} testid="timing" />
      <Slider label={<>First clinical and radiographic review <Tip src="AAPD" loc={PT.recallMonths.loc}>{PT.recallMonths.note}</Tip></>} value={a.recallMonths} min={1} max={24} step={1} unit="months" onChange={(v) => set('rest', { recallMonths: v })} testid="recall" />
      {done && <PulpXray caption="Post-operative IOPA" compact />}
      <button className="btn primary full" data-testid="confirm" disabled={!a.restoration || !a.timing} onClick={() => finish(false)}><Icon name="build" /> Restore</button>
    </div>
  );
}
