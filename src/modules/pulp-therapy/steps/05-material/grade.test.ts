import { describe, expect, it } from 'vitest';
import type { ProcKind } from '../../../../data/pulpCases';
import { idealMat } from '../../ideal';
import { gradeMaterial } from './grade';

const PROCS: ProcKind[] = ['ipc', 'dpc', 'pulpotomyPrimary', 'pulpotomyCvek', 'pulpotomyFull', 'pulpectomyPrimary', 'apexification'];

describe('material choice', () => {
  it.each(PROCS)('textbook %s scores 100', (p) => expect(gradeMaterial(p, idealMat(p)).score).toBe(100));
  it('Biodentine needs no separate base', () => {
    expect(gradeMaterial('dpc', { ...idealMat('dpc'), material: 'biodentine', base: 'none' }).score).toBe(100);
  });
  it('primary pulpotomy ranking follows AAPD: MTA > ferric sulfate > formocresol > Ca(OH)2', () => {
    const s = (material: any, extra = {}) => gradeMaterial('pulpotomyPrimary', { ...idealMat('pulpotomyPrimary'), material, ...extra }).score;
    const fs = s('ferricSulfate', { contact: 15, base: 'zoe' });
    const fc = s('formocresol', { contact: 5, base: 'zoe' });
    expect(s('mta')).toBeGreaterThan(fs);
    expect(fs).toBeGreaterThan(fc);
    expect(fc).toBeGreaterThan(s('caoh', { layerMm: 1.5 }));
  });
  it('ferric sulfate over a permanent pulp is wrong', () => {
    expect(gradeMaterial('pulpotomyCvek', { ...idealMat('pulpotomyCvek'), material: 'ferricSulfate', base: 'zoe' }).score).toBeLessThan(50);
  });
  it('gutta-percha in a primary pulpectomy fails; ZOE extrusion costs more than iodoform extrusion', () => {
    expect(gradeMaterial('pulpectomyPrimary', { ...idealMat('pulpectomyPrimary'), material: 'gp' }).score).toBeLessThan(50);
    const zoe = gradeMaterial('pulpectomyPrimary', { ...idealMat('pulpectomyPrimary'), fillMm: 1.5 }).score;
    const iod = gradeMaterial('pulpectomyPrimary', { ...idealMat('pulpectomyPrimary'), material: 'caohIodoform', fillMm: 1.5 }).score;
    expect(iod).toBeGreaterThan(zoe);
  });
  it('apexification plug: 3-5 mm', () => {
    expect(gradeMaterial('apexification', { ...idealMat('apexification'), layerMm: 1 }).score).toBeLessThan(100);
    expect(gradeMaterial('apexification', { ...idealMat('apexification'), layerMm: 5 }).score).toBe(100);
  });
});
