/** Scoring helpers shared by every step grader. Pure functions, unit-tested. */
import type { Feedback, FeedbackLevel, StepDef, StepResult } from './types';
import type { SourceId } from '../data/citations';

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const pct = (x: number) => Math.round(clamp01(x) * 100);

export function fb(level: FeedbackLevel, text: string, src?: SourceId, loc?: string): Feedback {
  return { level, text, src, loc };
}

/** Combine weighted criteria (each 0..1) into a 0..100 score. */
export function weighted(parts: { w: number; v: number }[]): number {
  const W = parts.reduce((s, p) => s + p.w, 0) || 1;
  return Math.round((parts.reduce((s, p) => s + p.w * clamp01(p.v), 0) / W) * 100);
}

/** Linear falloff: 1 inside [lo, hi], dropping to 0 at `soft` beyond either edge. */
export function band(x: number, lo: number, hi: number, soft: number): number {
  if (x >= lo && x <= hi) return 1;
  const d = x < lo ? lo - x : x - hi;
  return clamp01(1 - d / soft);
}

export function totalScore(steps: StepDef[], results: Record<string, StepResult>): number {
  let W = 0, S = 0;
  for (const s of steps) {
    W += s.weight;
    S += s.weight * (results[s.id]?.score ?? 0);
  }
  return W ? Math.round(S / W) : 0;
}

export function letter(score: number): { grade: string; label: string } {
  if (score >= 90) return { grade: 'A+', label: 'Textbook' };
  if (score >= 80) return { grade: 'A', label: 'Excellent' };
  if (score >= 70) return { grade: 'B', label: 'Good, a few slips' };
  if (score >= 55) return { grade: 'C', label: 'Acceptable, revise the flagged steps' };
  return { grade: 'D', label: 'Needs another attempt' };
}

/** A demonstrated step ("Show me") is capped so learners still practise. */
export function demoResult(r: StepResult): StepResult {
  return { ...r, score: Math.min(r.score, 60), demonstrated: true, feedback: [fb('info', 'Demonstrated by the app: score capped at 60. Try it yourself for full marks.'), ...r.feedback] };
}
