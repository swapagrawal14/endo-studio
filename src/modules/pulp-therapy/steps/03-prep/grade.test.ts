import { describe, expect, it } from 'vitest';
import { getPulpCase, type ProcKind } from '../../../../data/pulpCases';
import { idealPrep } from '../../ideal';
import { gradePrep } from './grade';

const C = (p: ProcKind) => getPulpCase({ ipc: 'ipc-36', dpc: 'dpc-46', pulpotomyPrimary: 'pp-85', pulpotomyCvek: 'cvek-11', pulpotomyFull: 'full-36', pulpectomyPrimary: 'pe-84', apexification: 'apex-11' }[p as string] ?? 'ipc-36');
const PROCS: ProcKind[] = ['ipc', 'dpc', 'pulpotomyPrimary', 'pulpotomyCvek', 'pulpotomyFull', 'pulpectomyPrimary', 'apexification'];

describe('pulp access / caries removal', () => {
  it.each(PROCS)('textbook %s scores 100', (p) => expect(gradePrep(p, C(p), idealPrep(p)).score).toBe(100));
  it('non-selective caries removal in IPT is penalised', () => {
    expect(gradePrep('ipc', C('ipc'), { ...idealPrep('ipc'), removal: 'nonselective' }).score).toBeLessThan(50);
  });
  it('pulpotomy: chamber pulp left or cutting into the canals both lose the level marks', () => {
    const hi = gradePrep('pulpotomyPrimary', C('pulpotomyPrimary'), { ...idealPrep('pulpotomyPrimary'), levelMm: 2 }).score;
    const lo = gradePrep('pulpotomyPrimary', C('pulpotomyPrimary'), { ...idealPrep('pulpotomyPrimary'), levelMm: -2 }).score;
    expect(hi).toBeLessThanOrEqual(60);
    expect(lo).toBeLessThanOrEqual(60);
    expect(gradePrep('pulpotomyPrimary', C('pulpotomyPrimary'), { ...idealPrep('pulpotomyPrimary'), roofRemoved: false }).score).toBe(60);
  });
  it('Cvek: AAPD depth band 1-3 mm', () => {
    const at = (d: number) => gradePrep('pulpotomyCvek', C('pulpotomyCvek'), { ...idealPrep('pulpotomyCvek'), depthMm: d }).score;
    expect(at(1)).toBe(100);
    expect(at(3)).toBe(100);
    expect(at(0.25)).toBeLessThan(100);
    expect(at(6)).toBe(40);
  });
  it('high speed without water is never accepted', () => {
    expect(gradePrep('pulpotomyFull', C('pulpotomyFull'), { ...idealPrep('pulpotomyFull'), instrument: 'highNoWater' }).score).toBe(80);
  });
  it('pulpectomy: WL at the apex and big files are penalised', () => {
    expect(gradePrep('pulpectomyPrimary', C('pulpectomyPrimary'), { ...idealPrep('pulpectomyPrimary'), wlShortMm: 0 }).score).toBeLessThan(100);
    expect(gradePrep('pulpectomyPrimary', C('pulpectomyPrimary'), { ...idealPrep('pulpectomyPrimary'), fileMax: 55 }).score).toBeLessThan(100);
  });
});
