import { describe, expect, it } from 'vitest';
import type { CanalGeom, Prep } from '../08-cone-fit/fit';
import { accessoryNeeded, backfillNeeded, computeFill, extensionClass, pluggerLimitShort, spreaderReach, type ObtGlobal } from './model';
import { gradeObturation, sealerScore, started, techniqueScore, type ObtCanalInput } from './grade';
import { fillSpan } from './live';

// mandibular molar distal canal: cusp to orifice 7 mm, foramen 20.5, radiographic apex 21; WL 20
const geom: CanalGeom = { orificeLen: 7, canalLen: 20.5, apexLen: 21 };
const prep: Prep = { wl: 20, size: 30, taper: 0.06 };
const cone = { size: 30, taper: 0.02, length: 20, tugBack: true };
const LAT: ObtGlobal = { sealer: 'epoxy', application: 'cone', amount: 'thin', technique: 'lateral' };
const WARM: ObtGlobal = { sealer: 'epoxy', application: 'cone', amount: 'thin', technique: 'warmVertical' };

function lateral(over: Partial<ObtCanalInput> = {}, run: Partial<NonNullable<ObtCanalInput['lateral']>> = {}): ObtCanalInput {
  const need = accessoryNeeded({ geom, prep }, 1.5);
  return { id: 'D', label: 'Distal', geom, prep, dry: true, cone, lateral: { firstSpreaderShort: 1.5, accessory: need, seared: true, vertical: true, ...run }, reading: 'ideal', voidsSeen: false, ...over };
}
function warm(run: Partial<NonNullable<ObtCanalInput['warm']>> = {}, over: Partial<ObtCanalInput> = {}): ObtCanalInput {
  return { id: 'D', label: 'Distal', geom, prep, dry: true, cone, warm: { downpackShort: 4.5, hold: true, increments: [{ mm: 4.25, compacted: true }, { mm: 4.25, compacted: true }], ...run }, reading: 'ideal', voidsSeen: false, ...over };
}

describe('obturation model', () => {
  it('lateral: the spreader backs out 1.5 mm per accessory cone until it no longer passes the coronal third', () => {
    // canal 13 mm from orifice to WL; coronal third starts 8.67 mm short of WL
    expect(accessoryNeeded({ geom, prep }, 1.5)).toBe(5);
    expect(spreaderReach(1.5, 5)).toBeCloseTo(9, 5);
  });
  it('lateral textbook run: 1 mm short of the apex, no voids, dense', () => {
    const f = computeFill(lateral(), LAT);
    expect(f.shortOfApex).toBeCloseTo(1, 2);
    expect(extensionClass(f.shortOfApex)).toBe('ideal');
    expect(f.voids).toBe(0);
    expect(f.density).toBe(1);
    expect(f.coronalComplete).toBe(true);
  });
  it('lateral: stopping accessory cones early and skipping vertical condensation leave voids', () => {
    const f = computeFill(lateral({}, { accessory: 1, vertical: false }), LAT);
    expect(f.voids).toBeGreaterThanOrEqual(3);
    expect(f.density).toBeLessThan(0.75);
  });
  it('lateral: a spreader wedged at WL drives the cone long (flush fill)', () => {
    const f = computeFill(lateral({}, { firstSpreaderShort: 0.3 }), LAT);
    expect(f.shortOfApex).toBeCloseTo(0.5, 2);
  });
  it('warm: the plugger cannot reach 4-5 mm in a .02 preparation', () => {
    expect(pluggerLimitShort({ ...prep, taper: 0.02 })).toBeCloseTo(10, 5);
    expect(pluggerLimitShort(prep)).toBeCloseTo(3.33, 2);
    const f = computeFill(warm({}, { prep: { ...prep, taper: 0.02 } }), WARM);
    expect(f.downpackReached).toBeCloseTo(10, 5);
    expect(f.voids).toBeGreaterThan(0);
  });
  it('warm textbook run: down-pack 4.5 mm, hold, two compacted increments to the orifice', () => {
    expect(backfillNeeded({ geom, prep }, 4.5)).toBeCloseTo(8.5, 5);
    const f = computeFill(warm(), WARM);
    expect(f.voids).toBe(0);
    expect(f.coronalComplete).toBe(true);
    expect(f.sealerPuff).toBe(false);
    expect(extensionClass(f.shortOfApex)).toBe('ideal');
  });
  it('warm: no hold, an 8 mm increment and an uncompacted one each add a void', () => {
    const f = computeFill(warm({ hold: false, increments: [{ mm: 8, compacted: true }, { mm: 0.5, compacted: false }] }), WARM);
    expect(f.voids).toBe(3);
  });
  it('warm: a down-pack deeper than 3 mm drives the fill apically and puffs sealer', () => {
    const wide: Prep = { ...prep, size: 50 };
    const ok = computeFill(warm({}, { prep: wide }), { ...WARM, amount: 'moderate' });
    const deep = computeFill(warm({ downpackShort: 1 }, { prep: wide }), { ...WARM, amount: 'moderate' });
    expect(deep.lengthMm - ok.lengthMm).toBeCloseTo(0.8, 2);
    expect(deep.sealerPuff).toBe(true);
    expect(ok.sealerPuff).toBe(false);
  });
  it('a master cone past the apex gives an overfill', () => {
    const f = computeFill(lateral({ cone: { ...cone, length: 21.6 } }), LAT);
    expect(extensionClass(f.shortOfApex)).toBe('over');
    expect(f.overfillMm).toBeCloseTo(0.6, 2);
    expect(f.sealerPuff).toBe(true);
  });
  it('a short master cone gives an underfill', () => {
    const f = computeFill(lateral({ cone: { ...cone, length: 18 } }), LAT);
    expect(extensionClass(f.shortOfApex)).toBe('under');
    expect(f.underfillMm).toBeCloseTo(1, 2);
  });
  it('a wet canal leaves a void with epoxy but not with a bioceramic sealer', () => {
    expect(computeFill(lateral({ dry: false }), LAT).voids).toBe(1);
    expect(computeFill(lateral({ dry: false }), { ...LAT, sealer: 'bioceramic' }).voids).toBe(0);
  });
  it('fill span: lateral grows coronally, warm starts as an apical plug', () => {
    const half = fillSpan(lateral({}, { accessory: 2, seared: false, vertical: false }), LAT)!;
    expect(half.from).toBeCloseTo(20 - spreaderReach(1.5, 2), 5);
    expect(fillSpan(lateral(), LAT)!.from).toBe(7);
    const plug = fillSpan(warm({ increments: [] }), WARM)!;
    expect(plug.from).toBeCloseTo(15.5, 5);
    expect(fillSpan(warm(), WARM)!.from).toBeCloseTo(7, 5);
  });
});

describe('obturation grading', () => {
  it('full marks for a textbook lateral condensation with the film read correctly', () => {
    expect(gradeObturation({ canals: [lateral()], global: LAT, xrayTaken: true }).score).toBe(100);
  });
  it('full marks for a textbook warm vertical', () => {
    expect(gradeObturation({ canals: [warm()], global: WARM, xrayTaken: true }).score).toBe(100);
  });
  it('no post-op film loses the film marks and is flagged', () => {
    const r = gradeObturation({ canals: [lateral()], global: LAT, xrayTaken: false });
    expect(r.score).toBe(90);
    expect(r.feedback.some((f) => f.level === 'error' && /radiograph/.test(f.text))).toBe(true);
  });
  it('a spreader closer than 1 mm to WL is flagged as a fracture risk', () => {
    const r = gradeObturation({ canals: [lateral({ reading: 'flush' }, { firstSpreaderShort: 0.3 })], global: LAT, xrayTaken: true });
    expect(r.feedback.some((f) => /vertical root fracture/.test(f.text))).toBe(true);
    expect(r.score).toBeLessThan(100);
  });
  it('overfill and underfill score low and are errors', () => {
    const over = gradeObturation({ canals: [warm({}, { cone: { ...cone, length: 21.6 }, reading: 'over' })], global: WARM, xrayTaken: true });
    expect(over.feedback.some((f) => f.level === 'error' && /overextended/.test(f.text))).toBe(true);
    expect(over.score).toBeLessThan(70);
    const under = gradeObturation({ canals: [lateral({ cone: { ...cone, length: 17 }, reading: 'under' })], global: LAT, xrayTaken: true });
    expect(under.feedback.some((f) => f.level === 'error' && /underfilled/.test(f.text))).toBe(true);
    expect(under.score).toBeLessThan(70);
  });
  it('misreading the film costs the reading marks', () => {
    const r = gradeObturation({ canals: [lateral({ reading: 'under', voidsSeen: true })], global: LAT, xrayTaken: true });
    expect(r.score).toBe(95);
  });
  it('an untouched canal scores 0; sealer and technique sub-scores', () => {
    const blank: ObtCanalInput = { id: 'M', label: 'Mesial', geom, prep, dry: true, cone };
    expect(started(blank, LAT)).toBe(false);
    const r = gradeObturation({ canals: [lateral(), blank], global: LAT, xrayTaken: true });
    expect(r.score).toBe(50);
    expect(sealerScore({})).toBe(0);
    expect(sealerScore({ ...WARM, sealer: 'bioceramic' })).toBeCloseTo(0.7, 5);
    expect(techniqueScore(lateral({}, { seared: false, vertical: false }), LAT)).toBeCloseTo(2 / 3, 5);
  });
});
