import { describe, expect, it } from 'vitest';
import { clampFits, gradeIsolation } from './grade';

describe('isolation grading', () => {
  it('matches clamps to teeth', () => {
    expect(clampFits('W8A', 'firstMolar')).toBe(true);
    expect(clampFits('2A', 'firstMolar')).toBe(false);
    expect(clampFits('9', 'centralIncisor')).toBe(true);
  });
  it('scores a complete isolation at 100', () => {
    expect(gradeIsolation({ clampId: 'W8A', ligature: true, damPlaced: true, sealed: true }, 'firstMolar').score).toBe(100);
  });
  it('loses most marks without a ligature or dam', () => {
    expect(gradeIsolation({ clampId: 'W8A', ligature: false, damPlaced: false, sealed: false }, 'firstMolar').score).toBe(35);
  });
});
