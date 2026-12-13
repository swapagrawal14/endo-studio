import { describe, expect, it } from 'vitest';
import { canalDiameter, moistureAfter, pointReading, seatCone, type CanalGeom, type Prep } from './fit';
import { coneScore, gradeConeFit, type ConeFitCanal } from './grade';

// a typical mandibular molar distal canal: reference cusp to orifice 7 mm, foramen 20.5, apex 21
const g: CanalGeom = { orificeLen: 7, canalLen: 20.5, apexLen: 21 };
const prep: Prep = { wl: 20, size: 30, taper: 0.06 };
const cone = (size: number, taper = 0.02, markLen = prep.wl, trimMm = 0) => ({ size, taper, markLen, trimMm });

function canal(over: Partial<ConeFitCanal> = {}): ConeFitCanal {
  const choice = cone(30);
  const seat = seatCone(g, prep, choice);
  return { id: 'D', label: 'Distal', geom: g, prep, points: 4, lastPoint: 'dry', cone: { choice, seat }, tugChecked: true, reading: seat.status, ...over };
}

describe('cone fit model', () => {
  it('a matched cone seats at WL with apical tug-back', () => {
    const s = seatCone(g, prep, cone(30));
    expect(s.status).toBe('ok');
    expect(s.tipLen).toBeCloseTo(20, 1);
    expect(s.tugBack).toBe(true);
    expect(s.binding).toBe('apical');
  });
  it('a cone one size larger stops short of WL', () => {
    const s = seatCone(g, prep, cone(35));
    expect(s.status).toBe('short');
    expect(prep.wl - s.tipLen).toBeGreaterThan(0.5);
  });
  it('an undersized cone reaches the mark but has no tug-back, and goes long without the mark', () => {
    const marked = seatCone(g, prep, cone(20));
    expect(marked.status).toBe('ok');
    expect(marked.tugBack).toBe(false);
    const unmarked = seatCone(g, prep, cone(20, 0.02, prep.wl + 3));
    expect(unmarked.status).toBe('long');
  });
  it('trimming the tip of a loose cone restores the fit', () => {
    // #25 .02 is loose in a #30 prep; trimming 2.5 mm makes the tip ~#30
    const s = seatCone(g, prep, cone(25, 0.02, prep.wl, 2.5));
    expect(s.tugBack).toBe(true);
    expect(s.status).toBe('ok');
  });
  it('a cone more tapered than the preparation binds coronally (false tug-back)', () => {
    const s = seatCone(g, { ...prep, taper: 0.04 }, cone(30, 0.06));
    expect(s.binding).toBe('coronal');
    expect(s.status).toBe('short');
    expect(s.tugBack).toBe(false);
  });
  it('a fine cone forced against a ledge buckles', () => {
    const s = seatCone(g, { ...prep, ledge: true }, cone(20));
    expect(s.status).toBe('buckled');
    const big = seatCone(g, { ...prep, ledge: true }, cone(30));
    expect(big.status).toBe('short');
  });
  it('preparing past the constriction loses the apical stop', () => {
    const over: Prep = { ...prep, wl: 20.5 };
    expect(canalDiameter(20.4, g, prep)).toBeCloseTo(0.22, 2);
    // the MAF-sized cone still stops at the prepared diameter, but a smaller one slips through the open foramen
    expect(seatCone(g, over, cone(30, 0.02, 23)).tipLen).toBeCloseTo(20.5, 1);
    const s = seatCone(g, over, cone(25, 0.02, 23));
    expect(s.status).toBe('long');
    expect(s.pastApex).toBe(true);
  });
  it('paper points: wet, wet, damp, dry; blood when WL is past the foramen', () => {
    expect([1, 2, 3, 4].map((n) => pointReading(n, prep.wl, g))).toEqual(['wet', 'wet', 'damp', 'dry']);
    expect(moistureAfter(4)).toBeLessThan(0.1);
    expect(pointReading(3, 21, g)).toBe('bloody');
  });
});

describe('cone fit grading', () => {
  it('full marks for the textbook sequence', () => {
    expect(gradeConeFit({ canals: [canal()], xrayTaken: true }).score).toBe(100);
  });
  it('no radiograph costs the film marks and is flagged', () => {
    const r = gradeConeFit({ canals: [canal()], xrayTaken: false });
    expect(r.score).toBe(80);
    expect(r.feedback[0].level).toBe('error');
  });
  it('a wet canal is penalised', () => {
    expect(gradeConeFit({ canals: [canal({ points: 1, lastPoint: 'wet' })], xrayTaken: true }).score).toBe(80);
  });
  it('long, buckled and short cones score low; a misread film loses the reading marks', () => {
    const longChoice = cone(20, 0.02, prep.wl + 3);
    const longSeat = seatCone(g, prep, longChoice);
    expect(coneScore(canal({ cone: { choice: longChoice, seat: longSeat } }))).toBeLessThanOrEqual(0.2);
    const b = seatCone(g, { ...prep, ledge: true }, cone(20));
    const buckled = canal({ prep: { ...prep, ledge: true }, cone: { choice: cone(20), seat: b }, reading: 'ok' });
    const r = gradeConeFit({ canals: [buckled], xrayTaken: true });
    expect(r.score).toBeLessThan(50);
    expect(r.feedback.some((f) => /buckled/.test(f.text))).toBe(true);
  });
  it('averages across canals', () => {
    const r = gradeConeFit({ canals: [canal(), canal({ id: 'M', cone: undefined, tugChecked: false })], xrayTaken: true });
    expect(r.score).toBeGreaterThan(50);
    expect(r.score).toBeLessThan(100);
  });
});
