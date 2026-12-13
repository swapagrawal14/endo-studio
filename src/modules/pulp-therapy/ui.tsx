import { useEffect } from 'react';
import { useApp } from '../../core/store';
import type { ReactNode } from 'react';

/** Option grid: one choice from a list. */
export function Choice<T extends string>({ options, value, onPick, labels, testid }: { options: readonly T[]; value?: T; onPick: (v: T) => void; labels: Record<T, ReactNode>; testid?: string }) {
  return (
    <div className="opts">
      {options.map((o) => (
        <button key={o} className={`opt${value === o ? ' on' : ''}`} onClick={() => onPick(o)} data-testid={testid ? `${testid}-${o}` : undefined}>{labels[o]}</button>
      ))}
    </div>
  );
}

/** A yes/no checklist item. */
export function Check({ on, onToggle, children, testid }: { on: boolean; onToggle: () => void; children: ReactNode; testid?: string }) {
  return (
    <button className={`opt${on ? ' on' : ''}`} aria-pressed={on} onClick={onToggle} data-testid={testid}>
      <span>{on ? '✓ ' : ''}{children}</span>
    </button>
  );
}

/** Labelled slider with its value. */
export function Slider({ label, value, min, max, step, unit, onChange, testid }: { label: ReactNode; value: number; min: number; max: number; step: number; unit: string; onChange: (v: number) => void; testid?: string }) {
  return (
    <div className="field">
      <div className="label" style={{ margin: 0 }}>{label} <span className="val">{value > 0 && min < 0 ? '+' : ''}{value.toFixed(step < 1 ? 1 : 0)} {unit}</span></div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} aria-label={typeof label === 'string' ? label : undefined} data-testid={testid} />
    </div>
  );
}

/** Steps that teach inside the tooth open the cutaway; the others close it. */
export function useCutaway(on: boolean) {
  useEffect(() => { useApp.getState().setView({ cutaway: on }); }, [on]);
}
