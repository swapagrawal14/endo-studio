import type { StepPanelProps } from '../../../../core/types';
import { useApp } from '../../../../core/store';
import { Icon } from '../../../../ui/Icon';
import { demoRegistry } from '../../../../core/testHooks';
import { demoResult } from '../../../../core/scoring';
import { ProcBanner } from '../../ProcBanner';
import { usePulp } from '../../state';
import { idealIso } from '../../ideal';
import { Check } from '../../ui';
import { gradeIsolation } from './grade';

export function Panel({ onComplete }: StepPanelProps) {
  const a = usePulp((s) => s.iso);
  const set = usePulp((s) => s.set);
  const commit = usePulp((s) => s.commit);
  const patchApp = useApp((s) => s.patch);
  const finish = (demo: boolean) => {
    const ans = demo ? idealIso() : a;
    if (demo) set('iso', ans);
    patchApp('isolation', { damPlaced: ans.dam, sealed: ans.dam });
    commit('iso');
    const r = gradeIsolation(ans);
    onComplete(demo ? demoResult(r) : r);
  };
  demoRegistry['pt-iso'] = () => finish(true);
  return (
    <div className="stack">
      <ProcBanner />
      <div className="label">Before you enter the tooth</div>
      <div className="opts">
        <Check on={a.la} onToggle={() => set('iso', { la: !a.la })} testid="la">Local anaesthesia</Check>
        <Check on={a.dam} onToggle={() => { set('iso', { dam: !a.dam }); patchApp('isolation', { damPlaced: !a.dam }); }} testid="dam">Rubber dam</Check>
        <Check on={a.disinfect} onToggle={() => set('iso', { disinfect: !a.disinfect })} testid="disinfect">Disinfect tooth and dam</Check>
      </div>
      <button className="btn primary full" data-testid="confirm" onClick={() => finish(false)}><Icon name="shield" /> Isolation done</button>
    </div>
  );
}
