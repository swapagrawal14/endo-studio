import { describe, expect, it } from 'vitest';
import type { IrrigationEvent } from '../../../../core/types';
import {
  analyseIrrigation, closestLooseShortMm, deliveryRisk, gradeIrrigation, idealNeedleBand, idealProtocol, needleBinds,
  type IrrCanalInput,
} from './grade';

const F2 = { size: 25, taper: 0.08 };
const canal = (events: IrrigationEvent[], prep = F2, id = 'MB'): IrrCanalInput => ({
  id, label: id, wl: 20.5, prep, assumed: { wl: false, shape: false }, events: events.map((e) => ({ ...e, canalId: id })),
});
const ev = (p: Partial<IrrigationEvent>): IrrigationEvent => ({
  irrigant: 'naocl', conc: 3, volumeMl: 5, depthShortOfWL: 1, needle: 'sideVented30', activation: 'none', bound: false, pressure: 'gentle', ...p,
});
const levels = (o: { feedback: { level: string; text: string }[] }, level: string) => o.feedback.filter((f) => f.level === level).map((f) => f.text).join(' | ');

describe('irrigation needle geometry', () => {
  it('a 30G needle is loose 1 mm short of a 25/.08 preparation', () => {
    expect(needleBinds(F2, 'sideVented30', 1)).toBe(false);
    expect(closestLooseShortMm(F2, 'sideVented30')).toBe(1);
    expect(idealNeedleBand(F2, 'sideVented30')).toEqual([1, 2]);
  });
  it('binds when placed too deep in a narrow preparation', () => {
    const narrow = { size: 25, taper: 0.02 };
    expect(needleBinds(narrow, 'sideVented30', 1.5)).toBe(true);
    expect(closestLooseShortMm(narrow, 'sideVented30')).toBe(4);
    expect(idealNeedleBand(narrow, 'sideVented30')).toEqual([4, 4]);
  });
  it('a 27G open-ended needle stays further back', () => {
    expect(closestLooseShortMm(F2, 'openEnded27')).toBeGreaterThan(closestLooseShortMm(F2, 'sideVented30'));
  });
});

describe('hypochlorite accident risk', () => {
  it('a loose needle, gentle pressure, 1-2 mm short carries no risk', () => {
    expect(deliveryRisk(ev({ depthShortOfWL: 1.5 }))).toBe(0);
  });
  it('a bound needle with forceful pressure reaches 1.0', () => {
    expect(deliveryRisk(ev({ bound: true, pressure: 'forceful' }))).toBeGreaterThanOrEqual(1);
  });
  it('forcing at WL is an accident even with a loose needle', () => {
    expect(deliveryRisk(ev({ depthShortOfWL: 0, pressure: 'forceful', needle: 'openEnded27' }))).toBeGreaterThanOrEqual(1);
  });
  it('a binding needle alone is risky but not yet an accident', () => {
    const r = deliveryRisk(ev({ bound: true }));
    expect(r).toBeGreaterThan(0.5);
    expect(r).toBeLessThan(1);
  });
});

describe('irrigation grading', () => {
  it('the textbook protocol scores full marks', () => {
    const c = canal(idealProtocol({ id: 'MB', prep: F2 }));
    const o = analyseIrrigation(c);
    expect(levels(o, 'error')).toBe('');
    expect(levels(o, 'warn')).toBe('');
    expect(o.score).toBe(100);
    expect(o.naoclMl).toBe(7);
  });
  it('the textbook protocol adapts the needle depth to a narrow canal and stays loose', () => {
    const narrow = { size: 25, taper: 0.02 };
    const p = idealProtocol({ id: 'MB', prep: narrow });
    expect(p.every((e) => !needleBinds(narrow, e.needle, e.depthShortOfWL))).toBe(true);
    const o = analyseIrrigation(canal(p, narrow));
    expect(o.score).toBe(100);
    expect(levels(o, 'info')).toMatch(/too narrow/);
  });
  it('NaOCl straight into chlorhexidine flags the precipitate', () => {
    const o = analyseIrrigation(canal([ev({}), ev({ irrigant: 'edta', conc: 17, volumeMl: 1, minutes: 1 }), ev({ volumeMl: 2 }), ev({ irrigant: 'chx', conc: 2, volumeMl: 2 })]));
    expect(o.precipitate).toBe(true);
    expect(levels(o, 'error')).toMatch(/precipitate/);
    expect(o.parts.order).toBeLessThan(0.5);
  });
  it('a saline rinse between NaOCl and chlorhexidine prevents it', () => {
    const o = analyseIrrigation(canal([ev({}), ev({ irrigant: 'saline', conc: 0.9, volumeMl: 2 }), ev({ irrigant: 'chx', conc: 2, volumeMl: 2 })]));
    expect(o.precipitate).toBe(false);
    expect(levels(o, 'good')).toMatch(/saline rinse before chlorhexidine/);
  });
  it('EDTA straight into chlorhexidine is a warning', () => {
    const o = analyseIrrigation(canal([ev({}), ev({ irrigant: 'edta', conc: 17, volumeMl: 1, minutes: 1 }), ev({ irrigant: 'chx', conc: 2, volumeMl: 2 })]));
    expect(o.edtaChx).toBe(true);
    expect(o.precipitate).toBe(false);
  });
  it('skipping EDTA and activation loses marks but is not an error', () => {
    const o = analyseIrrigation(canal([ev({ volumeMl: 6 })]));
    expect(levels(o, 'error')).toBe('');
    expect(levels(o, 'warn')).toMatch(/EDTA/);
    expect(levels(o, 'warn')).toMatch(/not activated/);
    expect(o.score).toBeLessThan(80);
  });
  it('no NaOCl at all is an error', () => {
    const o = analyseIrrigation(canal([ev({ irrigant: 'saline', conc: 0.9 })]));
    expect(o.parts.order).toBe(0);
    expect(levels(o, 'error')).toMatch(/no sodium hypochlorite/);
  });
  it('a bound needle with forceful pressure is a hypochlorite accident and caps the step', () => {
    const r = gradeIrrigation([canal([ev({ bound: true, pressure: 'forceful', depthShortOfWL: 0.5 }), ev({ irrigant: 'edta', conc: 17, volumeMl: 1, minutes: 1, activation: 'ultrasonic' })])]);
    expect(r.outcomes.MB.accident).toBe(true);
    expect(r.score).toBeLessThanOrEqual(40);
    expect(r.feedback.map((f) => f.text).join(' ')).toMatch(/hypochlorite accident/i);
    expect(r.feedback.map((f) => f.text).join(' ')).toMatch(/Management/);
  });
  it('a needle too far back is flagged for missing the apical third', () => {
    const o = analyseIrrigation(canal([ev({ depthShortOfWL: 5 })]));
    expect(levels(o, 'warn')).toMatch(/too far back/);
    expect(o.parts.needle).toBeLessThan(0.8);
  });
  it('too little NaOCl and over-long EDTA are flagged', () => {
    const o = analyseIrrigation(canal([ev({ volumeMl: 2 }), ev({ irrigant: 'edta', conc: 17, volumeMl: 1, minutes: 12 })]));
    expect(levels(o, 'warn')).toMatch(/at least 5 ml/);
    expect(levels(o, 'error')).toMatch(/erodes/);
  });
  it('an unirrigated canal scores zero and the step averages canals', () => {
    const r = gradeIrrigation([canal(idealProtocol({ id: 'MB', prep: F2 })), canal([], F2, 'D')]);
    expect(r.outcomes.D.score).toBe(0);
    expect(r.score).toBe(50);
  });
});
