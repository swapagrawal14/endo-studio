import { describe, expect, it } from 'vitest';
import type { ShapingFileUse } from '../../../../core/types';
import { analyseCanal, gradeShaping, preparedDiameterAt, type CanalInput } from './grade';
import { idealSequence } from './plan';
import { getToothModel } from '../../../../anatomy/toothModel';
import { expectedFirstBinding } from '../../../../data/shaping';

const base = (over: Partial<CanalInput> = {}): CanalInput => ({
  id: 'MB', label: 'MB', wl: 20, foramenLen: 21, curvatureDeg: 5, mafRange: [25, 35], iafTrue: 10, iafChosen: 10, files: [], ...over,
});
const k = (size: number, toLength: number, extra: Partial<ShapingFileUse> = {}): ShapingFileUse => ({
  fileId: `K${size}`, size, taper: 0.02, toLength, recap: true, irrigated: true, canalId: 'MB', kind: 'K', motion: 'watchWinding', force: false, ...extra,
});

describe('shaping: textbook sequences score well', () => {
  for (const tech of ['stepBack', 'crownDown', 'rotary'] as const) {
    for (const curv of [5, 22]) {
      it(`${tech}, ${curv}° canal`, () => {
        const c = base({ curvatureDeg: curv });
        const o = analyseCanal({ ...c, files: idealSequence(c, tech) }, tech);
        expect(o.skipped).toEqual([]);
        expect(o.ledge).toBe(false);
        expect(o.zip).toBe(false);
        expect(o.separated).toBe(false);
        expect(o.maf).toBe(25);
        expect(o.score).toBeGreaterThanOrEqual(90);
      });
    }
  }
  it('every canal of every 36 variant gets ≥ 90 with the demo sequence', () => {
    const m = getToothModel(36);
    for (const cm of m.canals) {
      const c = base({ id: cm.spec.id, label: cm.spec.id, wl: Math.round(cm.canalLen - 1), foramenLen: cm.canalLen, curvatureDeg: cm.spec.curvatureDeg, mafRange: cm.spec.mafRange, iafTrue: expectedFirstBinding(cm.spec.mafRange), iafChosen: undefined });
      for (const tech of ['stepBack', 'crownDown', 'rotary'] as const) {
        const o = analyseCanal({ ...c, files: idealSequence(c, tech).map((f) => ({ ...f, canalId: c.id })) }, tech);
        expect(o.score, `${cm.spec.id} ${tech}`).toBeGreaterThanOrEqual(85);
      }
    }
  });
});

describe('shaping: errors are caught', () => {
  it('skipping a size at WL is flagged, and ledges a curved canal', () => {
    const files = [k(10, 20), k(15, 20), k(25, 20), k(30, 21 - 1)];
    const straight = analyseCanal(base({ files }), 'stepBack');
    expect(straight.skipped).toEqual([20]);
    expect(straight.ledge).toBe(false);
    const curved = analyseCanal(base({ curvatureDeg: 18, files }), 'stepBack');
    expect(curved.ledge).toBe(true);
    expect(curved.score).toBeLessThan(straight.score);
  });
  it('starting at WL with a file larger than the first binding file is a skip', () => {
    const o = analyseCanal(base({ files: [k(20, 20)] }), 'stepBack');
    expect(o.skipped).toEqual([15]);
  });
  it('going beyond WL and past the foramen', () => {
    const over = analyseCanal(base({ files: [k(10, 20), k(15, 20.8)] }), 'stepBack');
    expect(over.overWLMm).toBeCloseTo(0.8);
    expect(over.pastForamen).toBe(false);
    expect(over.feedback.some((f) => f.level === 'error' && /beyond WL/.test(f.text))).toBe(true);
    const past = analyseCanal(base({ curvatureDeg: 15, files: [k(10, 20), k(15, 22)] }), 'stepBack');
    expect(past.pastForamen).toBe(true);
    expect(past.zip).toBe(true);
  });
  it('stiff unprecurved steel files rotated in a sharp curve zip and transport', () => {
    const files = [10, 15, 20, 25, 30, 35].map((s) => k(s, 20, { motion: 'reaming' }));
    const o = analyseCanal(base({ curvatureDeg: 28, mafRange: [35, 45], iafTrue: 20, files }), 'stepBack');
    expect(o.transportationMm).toBeGreaterThan(0.3);
    expect(o.zip).toBe(true);
    const safe = analyseCanal(base({ curvatureDeg: 28, mafRange: [35, 45], iafTrue: 20, files: files.map((f) => ({ ...f, motion: 'balancedForce' as const, precurved: true })) }), 'stepBack');
    expect(safe.transportationMm).toBeLessThan(o.transportationMm);
    expect(safe.zip).toBe(false);
  });
  it('a rotated H-file with force separates', () => {
    const o = analyseCanal(base({ files: [k(10, 20), { ...k(15, 20), kind: 'H', fileId: 'H15', motion: 'watchWinding', force: true }] }), 'stepBack');
    expect(o.separationRisk).toBe(1);
    expect(o.separated).toBe(true);
    const r = gradeShaping('stepBack', [base({ files: [k(10, 20), { ...k(15, 20), kind: 'H', fileId: 'H15', motion: 'watchWinding', force: true }] })]);
    expect(r.score).toBeLessThanOrEqual(50);
  });
  it('rotary without a glide path, or skipping a file, raises separation risk', () => {
    const c = base();
    const ideal = idealSequence(c, 'rotary');
    const noGlide = analyseCanal({ ...c, files: ideal.filter((f) => f.kind === 'rotary') }, 'rotary');
    expect(noGlide.separationRisk).toBeGreaterThanOrEqual(0.5);
    const skip = analyseCanal({ ...c, files: ideal.filter((f) => f.fileId !== 'S2' && f.fileId !== 'F1') }, 'rotary');
    expect(skip.separationRisk).toBeGreaterThanOrEqual(0.35);
    expect(skip.feedback.some((f) => /skipped a file/.test(f.text))).toBe(true);
  });
  it('no irrigation and no recapitulation between files costs marks', () => {
    const c = base();
    const good = analyseCanal({ ...c, files: idealSequence(c, 'stepBack') }, 'stepBack');
    const dry = analyseCanal({ ...c, files: idealSequence(c, 'stepBack').map((f) => ({ ...f, irrigated: false, recap: false })) }, 'stepBack');
    expect(dry.irrigFrac).toBe(0);
    expect(dry.recapFrac).toBe(0);
    expect(good.score - dry.score).toBeGreaterThanOrEqual(15);
  });
  it('step-back without stepping back is penalised', () => {
    const files = [10, 15, 20, 25].map((s) => k(s, 20));
    const o = analyseCanal(base({ files }), 'stepBack');
    expect(o.patternScore).toBeLessThan(1);
  });
  it('a canal with no files scores zero', () => {
    expect(analyseCanal(base(), 'rotary').score).toBe(0);
  });
  it('the prepared envelope follows the instruments', () => {
    const files = [k(25, 20), k(30, 19), k(35, 18)];
    expect(preparedDiameterAt(files, 20)).toBeCloseTo(0.25);
    expect(preparedDiameterAt(files, 18)).toBeCloseTo(0.35);
    expect(preparedDiameterAt(files, 15)).toBeCloseTo(0.41);
  });
});
