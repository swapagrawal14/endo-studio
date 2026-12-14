import { describe, expect, it } from 'vitest';
import { freshProcedure } from '../../core/store';
import { obturationOverlay } from './overlay';

describe('post-operative film overlay', () => {
  it('marks the caries as excavated, with or without the final restoration', () => {
    const proc = freshProcedure(36);
    expect(obturationOverlay(proc).cariesRemoved).toBe(true);
    expect(obturationOverlay(proc, true).cariesRemoved).toBe(true);
  });
});
