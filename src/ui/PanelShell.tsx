import { useEffect, useRef, useState } from 'react';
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
  // mobile sheet: drag the grip up or down, tap it to cycle, or use the explicit expand / collapse buttons
  const bigger = () => setSheet(sheet === 'min' ? 'half' : 'full');
  const smaller = () => setSheet(sheet === 'full' ? 'half' : 'min');
  const drag = useRef<{ y: number; moved: boolean } | null>(null);
  const dragged = useRef(false);
  const onComplete = (r: StepResult) => {
    complete(step.id, r);
    setResult(r);
    haptic(r.score >= 80 ? [10, 40, 10] : 25);
  };
  const Panel = step.Panel;
  const last = index === total - 1;
  return (
    <aside className={`panel sheet-${sheet}`} data-step={step.id}>
      <div
        className="sheet-grip"
        onPointerDown={(e) => { drag.current = { y: e.clientY, moved: false }; dragged.current = false; }}
        onPointerMove={(e) => { if (drag.current && Math.abs(e.clientY - drag.current.y) > 12) drag.current.moved = true; }}
        onPointerUp={(e) => {
          const d = drag.current; drag.current = null;
          if (!d || !d.moved) return;
          dragged.current = true;
          const dy = e.clientY - d.y;
          if (dy < -24) bigger(); else if (dy > 24) smaller();
        }}
        onPointerCancel={() => { drag.current = null; }}
      >
        <button className="sheet-handle" aria-label="Resize panel" onClick={() => { if (dragged.current) { dragged.current = false; return; } setSheet(sheet === 'half' ? 'full' : sheet === 'full' ? 'min' : 'half'); }}>
          <span />
        </button>
        <div className="sheet-btns">
          <button className="sheet-btn" onClick={smaller} disabled={sheet === 'min'} aria-label="Collapse panel"><Icon name="expand_more" /></button>
          <button className="sheet-btn" onClick={bigger} disabled={sheet === 'full'} aria-label="Expand panel"><Icon name="expand_less" /></button>
        </div>
      </div>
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
