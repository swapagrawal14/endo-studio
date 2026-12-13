import { describe, expect, it } from 'vitest';
import { band, letter, totalScore, weighted, demoResult } from './scoring';

describe('scoring maths', () => {
  it('weights criteria', () => {
    expect(weighted([{ w: 1, v: 1 }, { w: 1, v: 0 }])).toBe(50);
    expect(weighted([{ w: 3, v: 1 }, { w: 1, v: 0 }])).toBe(75);
    expect(weighted([{ w: 1, v: 2 }])).toBe(100);
  });
  it('bands', () => {
    expect(band(0.7, 0.5, 1, 1)).toBe(1);
    expect(band(1.5, 0.5, 1, 1)).toBeCloseTo(0.5);
    expect(band(-1, 0.5, 1, 1)).toBe(0);
  });
  it('totals and letters', () => {
    const steps = [{ id: 'a', weight: 1 }, { id: 'b', weight: 3 }] as any;
    expect(totalScore(steps, { a: { score: 100, feedback: [] }, b: { score: 60, feedback: [] } })).toBe(70);
    expect(letter(92).grade).toBe('A+');
    expect(letter(40).grade).toBe('D');
  });
  it('caps demonstrations', () => {
    expect(demoResult({ score: 100, feedback: [] }).score).toBe(60);
  });
});
