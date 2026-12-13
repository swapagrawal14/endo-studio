import { describe, expect, it } from 'vitest';
import { gradeIsolation } from './grade';

describe('pulp therapy isolation', () => {
  it('rubber dam carries most of the marks', () => {
    expect(gradeIsolation({ la: true, dam: true, disinfect: true }).score).toBe(100);
    expect(gradeIsolation({ la: true, dam: false, disinfect: true }).score).toBe(40);
  });
});
