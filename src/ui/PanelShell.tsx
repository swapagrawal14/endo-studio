import { useEffect, useState } from 'react';
import { useApp } from '../core/store';
import type { StepDef, StepResult } from '../core/types';
import { Icon } from './Icon';
import { FeedbackList } from './Feedback';
import { ScoreRing } from './ScoreRing';
import { SOURCE_SHORT } from '../data/citations';
import { haptic } from './haptics';

/** The side panel (desktop) / bottom sheet (mobile) that hosts the current step. */
export function PanelShell({ step, index, total }: { step: StepDef; index: number; total: number }) {
  const complete = useApp((s) => s.complete);
  const next = useApp((s) => s.next);
  const setScreen = useApp((s) => s.setScreen);
  const hinglish = useApp((s) => s.hinglish);
  const existing = useApp((s) => s.results[step.id]);
  const [result, setResult] = useState<StepResult | null>(null);
  const [sheet, setSheet] = useState<'half' | 'full' | 'min'>('half');
  useEffect(() => setResult(null), [step.id]);
  const onComplete = (r: StepResult) => {
    complete(step.id, r);
    setResult(r);
    haptic(r.score >= 80 ? [10, 40, 10] : 25);
  };
  const Panel = step.Panel;
  const last = index === total - 1;
  return (
    <aside className={`panel sheet-${sheet}`} data-step={step.id}>
      <button className="sheet-grip" aria-label="Resize panel" onClick={() => setSheet(sheet === 'half' ? 'full' : sheet === 'full' ? 'min' : 'half')}>
        <span />
      </button>
      <div className="panel-head">
        <div className="ph-step">Step {index + 1} of {total}</div>
        <h2>{step.title}</h2>
        <p className="goal">{step.goal}</p>
        <div className={`note${hinglish ? ' hi' : ''}`}>
          <Icon name="lightbulb" fill />
          <span>{hinglish ? step.note.hi : step.note.en} <em className="cite">{SOURCE_SHORT[step.note.src]}</em></span>
        </div>
      </div>
      <div className="panel-body">
        {result ? (
          <div className="result" data-testid="step-result">
            <div className="result-head">
              <ScoreRing score={result.score} size={72} />
              <div>
                <b>{result.score >= 80 ? 'Well done' : result.score >= 60 ? 'Acceptable' : 'Needs work'}</b>
                <span className="muted">{step.title} scored {result.score}/100{result.demonstrated ? ' (demonstrated)' : ''}</span>
              </div>
            </div>
            <FeedbackList items={result.feedback} />
            <div className="row">
              <button className="btn ghost" onClick={() => setResult(null)}><Icon name="replay" /> Review step</button>
              {last ? (
                <button className="btn primary" data-testid="next-step" onClick={() => setScreen('report')}>Report card <Icon name="arrow_forward" /></button>
              ) : (
                <button className="btn primary" data-testid="next-step" onClick={() => next()}>Next step <Icon name="arrow_forward" /></button>
              )}
            </div>
          </div>
        ) : (
          <>
            {existing && <div className="redo-note"><Icon name="history_edu" /> Already scored {existing.score}. Redo it or move on.</div>}
            <Panel onComplete={onComplete} />
          </>
        )}
      </div>
    </aside>
  );
}
