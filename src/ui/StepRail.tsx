import { useApp } from '../core/store';
import type { StepDef } from '../core/types';
import { Icon } from './Icon';

export function StepRail({ steps }: { steps: StepDef[] }) {
  const stepIndex = useApp((s) => s.stepIndex);
  const maxReached = useApp((s) => s.maxReached);
  const results = useApp((s) => s.results);
  const goto = useApp((s) => s.goto);
  return (
    <nav className="rail" aria-label="Procedure steps">
      {steps.map((s, i) => {
        const r = results[s.id];
        const state = i === stepIndex ? 'active' : r ? 'done' : i <= maxReached ? 'open' : 'locked';
        return (
          <button
            key={s.id}
            className={`rail-step ${state}`}
            disabled={state === 'locked'}
            onClick={() => goto(i)}
            aria-current={i === stepIndex ? 'step' : undefined}
            data-step={s.id}
          >
            <span className="rail-ico"><Icon name={r ? 'check' : s.icon} fill={!!r} /></span>
            <span className="rail-txt">
              <small>{String(i + 1).padStart(2, '0')}</small>
              <b>{s.title}</b>
            </span>
            {r && <span className={`rail-score ${r.score >= 80 ? 'good' : r.score >= 60 ? 'warn' : 'bad'}`}>{r.score}</span>}
          </button>
        );
      })}
    </nav>
  );
}
