import type { StepPanelProps } from '../core/types';
import { fb } from '../core/scoring';

/** Placeholder used by a step folder until its Panel is built. */
export function StubPanel({ stepId, onComplete }: StepPanelProps & { stepId: string }) {
  return (
    <div className="stack">
      <p className="muted">This step ({stepId}) is under construction.</p>
      <button className="btn primary" onClick={() => onComplete({ score: 0, feedback: [fb('info', 'Step not built yet.')] })}>
        Skip for now
      </button>
    </div>
  );
}
