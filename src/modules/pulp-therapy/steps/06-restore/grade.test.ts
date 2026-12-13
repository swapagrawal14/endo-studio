import { describe, expect, it } from 'vitest';
import { gradeRestore } from './grade';

const primary = { anterior: false, needsPost: false, primaryTooth: true };
describe('restoration and recall', () => {
  it('SSC after primary pulpotomy', () => {
    expect(gradeRestore('pulpotomyPrimary', primary, { restoration: 'ssc', timing: 'sameVisit', recallMonths: 6 }).score).toBe(100);
    expect(gradeRestore('pulpotomyPrimary', primary, { restoration: 'composite', timing: 'sameVisit', recallMonths: 6 }).score).toBeLessThan(100);
  });
  it('apexification with a post needed', () => {
    expect(gradeRestore('apexification', { anterior: true, needsPost: true, primaryTooth: false }, { restoration: 'postCoreCrown', timing: 'delayed', recallMonths: 6 }).score).toBe(100);
  });
  it('a temporary-only seal and a 2-year recall lose marks', () => {
    expect(gradeRestore('dpc', { anterior: false, needsPost: false, primaryTooth: false }, { restoration: 'gicTemp', timing: 'delayed', recallMonths: 24 }).score).toBeLessThan(40);
  });
});
