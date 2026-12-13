/**
 * Teeth for the pulp-therapy and MTA modules: the eight primary molars and three immature
 * permanent teeth (open apex). They are registered into the shared TEETH table on import, so the
 * voxel tooth, renderer and radiograph generator work on them unchanged.
 *
 * Primary crown and root dimensions: Wheeler's table of mean measurements of the primary teeth.
 * Form differences from permanent teeth (thin enamel, large pulp horns, constricted cervix, flared
 * ribbon-shaped roots, successor bud between the roots): Pinkham 6e and McDonald & Avery 11e,
 * chapters on the morphology of the primary teeth. Root, orifice, cusp and bud positions are our
 * modelled placement from those descriptions (see REVIEW.md), not measured values.
 */
import type { CanalSpec, CanalVariant, Cited, CrownDims, RootSpec, ToothSpec, V2, V3 } from '../core/types';
import { canalPath, registerTeeth, TEETH } from './teeth';

/* ------------------------------------------------------------------ */
/* Cited form factors                                                  */
/* ------------------------------------------------------------------ */

export const PRIMARY_FORM = {
  enamelThicknessMm: {
    v: 1.0, src: 'MCDONALD', loc: 'Morphology of the primary teeth',
    note: 'Primary enamel is thin (about 1 mm) and of fairly uniform depth; permanent molar enamel is about 2-2.5 mm at the cusps.',
  } as Cited<number>,
  enamelScale: {
    v: 0.45, src: 'MCDONALD', loc: 'Morphology of the primary teeth',
    note: 'Our model: the permanent enamel profile (max ~2.2 mm at the cusps) scaled by 0.45 gives ~1 mm.',
  } as Cited<number>,
  hornScale: {
    v: 1.3, src: 'PINKHAM', loc: 'Differences between primary and permanent teeth',
    note: 'Pulp horns are higher and larger relative to crown size, the mesial horns most of all (mesiobuccal horn of primary molars most at risk). 1.3x horn size is our modelled factor.',
  } as Cited<number>,
  dentinThinner: {
    v: 'Dentin between the pulp and the DEJ is thinner than in permanent teeth, so caries reaches the pulp sooner',
    src: 'MCDONALD', loc: 'Morphology of the primary teeth',
  } as Cited<string>,
  cervicalConstriction: {
    v: 'Marked cervical constriction with a prominent buccal cervical ridge (most pronounced mesiobuccally on the first molars)',
    src: 'PINKHAM', loc: 'Differences between primary and permanent teeth',
  } as Cited<string>,
  rootsFlared: {
    v: 'Roots are long and slender relative to the crown and flare widely from a short trunk to make room for the successor bud',
    src: 'PINKHAM', loc: 'Differences between primary and permanent teeth',
  } as Cited<string>,
  ribbonCanals: {
    v: 'Canals are ribbon-shaped (flat mesiodistally, broad buccolingually) with lateral and accessory canals, many opening into the furcation',
    src: 'MCDONALD', loc: 'Pulp therapy: anatomy of primary root canals',
    note: 'Accessory canals in the furcation floor explain why primary molar failures show up first as a furcal radiolucency.',
  } as Cited<string>,
  successorRelation: {
    v: 'The crown of the permanent premolar develops between and below the roots of the primary molar; physiological root resorption starts near the bud',
    src: 'PINKHAM', loc: 'Development of the dentition',
  } as Cited<string>,
} as const;

/* ------------------------------------------------------------------ */
/* Builders                                                            */
/* ------------------------------------------------------------------ */

const W = (v: CrownDims): Cited<CrownDims> => ({ v, src: 'WHEELER', loc: 'Table of measurements of the primary teeth', note: 'Mean values (G. V. Black via Wheeler). Please verify against your edition.' });
const root = (id: string, label: string, start: V3, apex: V3, halfWidth: V2): RootSpec => ({ id, label, start, apex, halfWidth });
const canal = (id: string, label: string, r: RootSpec, orifice: V3, rO: number, rA: number, maf: [number, number], offset?: V2): CanalSpec => ({
  id, label, rootId: r.id, orifice, path: canalPath(orifice, r, offset ?? [0, 0]), rOrifice: rO, rApex: rA, curvatureDeg: 0, mafRange: maf,
});

interface PrimaryTemplate {
  name: string;
  successor: string;
  crown: Cited<CrownDims>;
  rootLength: number;
  roots: RootSpec[];
  canals: (r: RootSpec[]) => CanalSpec[];
  chamber: { floorZ: number; roofZ: number; halfMD: number; halfBL: number };
  cusps: { id: string; at: V3; r: number }[];
  trunk: number;
  bud: { center: V3; radii: V3 };
}

const T: Record<string, PrimaryTemplate> = {
  mand2: {
    name: 'Mandibular second primary molar', successor: 'mandibular second premolar',
    crown: W({ length: 5.5, mdCrown: 9.9, mdCervix: 7.2, blCrown: 8.7, blCervix: 6.4 }),
    rootLength: 9.8,
    roots: [root('M', 'Mesial', [3.2, 0, -1.8], [4.8, 0, -9.8], [0.9, 2.5]), root('D', 'Distal', [-3.1, 0, -1.8], [-4.6, 0, -9.3], [0.9, 2.3])],
    canals: (r) => [
      canal('MB', 'Mesiobuccal', r[0], [2.5, 1.3, -0.2], 0.4, 0.15, [25, 30], [0, 0.6]),
      canal('ML', 'Mesiolingual', r[0], [2.4, -1.3, -0.2], 0.4, 0.15, [25, 30], [0, -0.6]),
      canal('D', 'Distal (ribbon)', r[1], [-2.4, 0, -0.2], 0.65, 0.2, [30, 35]),
    ],
    chamber: { floorZ: -0.2, roofZ: 1.0, halfMD: 3.0, halfBL: 2.4 },
    cusps: [{ id: 'MB', at: [2.9, 2.4, 5.4], r: 2.0 }, { id: 'DB', at: [0, 2.6, 5.3], r: 2.0 }, { id: 'D', at: [-3.3, 1.8, 5.0], r: 1.5 }, { id: 'ML', at: [2.6, -2.2, 5.6], r: 2.1 }, { id: 'DL', at: [-2.1, -2.2, 5.4], r: 2.0 }],
    trunk: 1.5,
    bud: { center: [0, 0, -8.6], radii: [3.1, 3.4, 2.9] },
  },
  mand1: {
    name: 'Mandibular first primary molar', successor: 'mandibular first premolar',
    crown: W({ length: 6.0, mdCrown: 7.7, mdCervix: 6.5, blCrown: 7.0, blCervix: 5.3 }),
    rootLength: 7.7,
    roots: [root('M', 'Mesial', [2.6, 0, -1.8], [3.9, 0, -7.7], [0.8, 2.1]), root('D', 'Distal', [-2.5, 0, -1.8], [-3.7, 0, -7.3], [0.8, 1.9])],
    canals: (r) => [
      canal('MB', 'Mesiobuccal', r[0], [2.0, 1.1, -0.2], 0.38, 0.14, [25, 30], [0, 0.5]),
      canal('ML', 'Mesiolingual', r[0], [1.9, -1.1, -0.2], 0.38, 0.14, [25, 30], [0, -0.5]),
      canal('D', 'Distal (ribbon)', r[1], [-1.9, 0, -0.2], 0.6, 0.2, [30, 35]),
    ],
    chamber: { floorZ: -0.2, roofZ: 1.3, halfMD: 2.4, halfBL: 1.9 },
    cusps: [{ id: 'MB', at: [2.2, 2.0, 5.9], r: 1.8 }, { id: 'DB', at: [-1.6, 2.0, 5.4], r: 1.5 }, { id: 'ML', at: [1.8, -1.9, 5.7], r: 1.7 }, { id: 'DL', at: [-1.8, -1.7, 5.2], r: 1.4 }],
    trunk: 1.5,
    bud: { center: [0, 0, -7.0], radii: [2.6, 2.9, 2.5] },
  },
  max2: {
    name: 'Maxillary second primary molar', successor: 'maxillary second premolar',
    crown: W({ length: 5.7, mdCrown: 8.2, mdCervix: 6.4, blCrown: 10.0, blCervix: 8.3 }),
    rootLength: 11.7,
    roots: [
      root('MB', 'Mesiobuccal', [1.8, 2.2, -1.8], [3.0, 4.4, -11.0], [0.8, 1.5]),
      root('DB', 'Distobuccal', [-1.8, 2.2, -1.8], [-2.8, 4.0, -10.0], [0.8, 1.3]),
      root('P', 'Palatal', [0, -2.4, -1.8], [0, -5.0, -11.4], [1.1, 1.2]),
    ],
    canals: (r) => [
      canal('MB', 'Mesiobuccal (ribbon)', r[0], [1.7, 1.6, -0.2], 0.42, 0.15, [25, 30]),
      canal('DB', 'Distobuccal', r[1], [-1.7, 1.6, -0.2], 0.38, 0.14, [25, 30]),
      canal('P', 'Palatal', r[2], [0, -1.8, -0.2], 0.55, 0.2, [30, 35]),
    ],
    chamber: { floorZ: -0.2, roofZ: 1.1, halfMD: 2.5, halfBL: 3.0 },
    cusps: [{ id: 'MB', at: [2.2, 2.6, 5.6], r: 2.0 }, { id: 'DB', at: [-1.9, 2.6, 5.2], r: 1.8 }, { id: 'MP', at: [1.6, -2.6, 5.7], r: 2.4 }, { id: 'DP', at: [-2.2, -2.6, 4.8], r: 1.6 }],
    trunk: 1.5,
    bud: { center: [0, 0, -9.8], radii: [2.5, 2.9, 2.5] },
  },
  max1: {
    name: 'Maxillary first primary molar', successor: 'maxillary first premolar',
    crown: W({ length: 5.1, mdCrown: 7.3, mdCervix: 5.2, blCrown: 8.5, blCervix: 6.9 }),
    rootLength: 10.0,
    roots: [
      root('MB', 'Mesiobuccal', [1.5, 1.8, -1.6], [2.6, 3.6, -9.6], [0.75, 1.3]),
      root('DB', 'Distobuccal', [-1.5, 1.8, -1.6], [-2.4, 3.2, -8.6], [0.75, 1.2]),
      root('P', 'Palatal', [0, -2.0, -1.6], [0, -4.4, -9.8], [1.0, 1.1]),
    ],
    canals: (r) => [
      canal('MB', 'Mesiobuccal', r[0], [1.4, 1.3, -0.2], 0.38, 0.14, [25, 30]),
      canal('DB', 'Distobuccal', r[1], [-1.4, 1.3, -0.2], 0.35, 0.14, [25, 30]),
      canal('P', 'Palatal', r[2], [0, -1.5, -0.2], 0.5, 0.18, [30, 35]),
    ],
    chamber: { floorZ: -0.2, roofZ: 1.0, halfMD: 2.0, halfBL: 2.5 },
    cusps: [{ id: 'MB', at: [1.8, 2.1, 5.0], r: 1.8 }, { id: 'DB', at: [-1.6, 2.1, 4.6], r: 1.5 }, { id: 'MP', at: [1.2, -2.2, 5.0], r: 2.2 }],
    trunk: 1.4,
    bud: { center: [0, 0, -8.6], radii: [2.2, 2.6, 2.2] },
  },
};

/** Successor (permanent premolar) bud per primary tooth, tooth-local mm. Modelled placement. */
export interface SuccessorBud { name: string; center: V3; radii: V3 }
export const SUCCESSORS: Record<number, SuccessorBud> = {};

const PRIMARY_UNIVERSAL: Record<number, string> = { 54: 'B', 55: 'A', 64: 'I', 65: 'J', 74: 'L', 75: 'K', 84: 'S', 85: 'T' };

function buildPrimary(fdi: number): ToothSpec {
  const q = Math.floor(fdi / 10), n = fdi % 10;
  const arch = q === 5 || q === 6 ? 'maxillary' : 'mandibular';
  const side = q === 5 || q === 8 ? 'right' : 'left';
  const t = T[(arch === 'maxillary' ? 'max' : 'mand') + (n === 5 ? '2' : '1')];
  const canals = t.canals(t.roots);
  const variant: CanalVariant = {
    id: 'P', label: `${canals.length} canals (primary)`, isDefault: true,
    prevalence: { v: 'Usual configuration of this primary molar', src: 'MCDONALD', loc: 'Pulp therapy: anatomy of primary root canals' },
    canals,
  };
  SUCCESSORS[fdi] = { name: t.successor, ...t.bud };
  return {
    fdi, arch, side, cls: n === 5 ? 'secondMolar' : 'firstMolar',
    name: t.name,
    universal: 0,
    crown: t.crown,
    rootLength: { v: t.rootLength, src: 'WHEELER', loc: 'Table of measurements of the primary teeth' },
    avgLength: { v: +(t.crown.v.length + t.rootLength).toFixed(1), src: 'WHEELER', note: 'Crown + root length; for orientation only.' },
    roots: t.roots,
    variants: [variant],
    access: {
      shape: { v: n === 5 ? 'rhomboid' : 'trapezoid', src: 'MCDONALD', loc: 'Pulpotomy technique', note: 'The whole roof is removed, so the outline follows the chamber.' },
      surface: 'occlusal', entry: [0, 0, t.crown.v.length - 1.0],
      description: `Remove the entire roof of the chamber; universal letter ${PRIMARY_UNIVERSAL[fdi]}.`,
    },
    chamber: { v: t.chamber, src: 'MCDONALD', note: 'Chamber proportionally large with high horns; floor near the CEJ. Modelled values.' },
    cusps: t.cusps,
    trunk: { v: t.trunk, src: 'PINKHAM', note: 'Short root trunk: the furcation is close to the CEJ (modelled).' },
    isAnterior: false,
    neighbours: [q * 10 + n - 1, n === 5 ? null : q * 10 + 5],
    primary: { enamelScale: PRIMARY_FORM.enamelScale.v, hornScale: PRIMARY_FORM.hornScale.v },
  };
}

export const PRIMARY_FDI = [55, 54, 64, 65, 85, 84, 74, 75];

/* ------------------------------------------------------------------ */
/* Immature permanent teeth (open apex)                                */
/* ------------------------------------------------------------------ */

export const IMMATURE_FORM = {
  rootFraction: {
    v: 0.7, src: 'COHEN', loc: 'Apexification / regenerative endodontics: the immature tooth',
    note: 'Root about two-thirds formed with a divergent ("blunderbuss") open apex and thin dentinal walls; 0.7 of the mature root length is our modelled stage.',
  } as Cited<number>,
  apexDiameterMm: {
    v: 2.6, src: 'AAE_REGEN', loc: 'Case selection',
    note: 'Regeneration and apexification cases have wide open apices; AAE regen case selection describes an immature apex (>1 mm is often quoted in studies). 2.6 mm here is a modelled divergent apex.',
  } as Cited<number>,
} as const;

/** Synthetic table keys for immature teeth (spec.fdi stays the real FDI number). */
export const IMMATURE_KEY = { 11: 1011, 21: 1021, 36: 1036 } as const;

function buildImmature(fdi: 11 | 21 | 36): ToothSpec {
  const base = TEETH[fdi];
  const k = IMMATURE_FORM.rootFraction.v;
  const roots = base.roots.map((r): RootSpec => ({ ...r, apex: [r.apex[0] * 0.6, r.apex[1] * 0.6, r.apex[2] * k] }));
  const rA = IMMATURE_FORM.apexDiameterMm.v / 2;
  const anterior = base.isAnterior;
  const canals: CanalSpec[] = anterior
    ? [{ id: 'C', label: 'Canal (wide, open apex)', rootId: roots[0].id, orifice: [0, 0, 0], path: canalPath([0, 0, 0], roots[0]), rOrifice: 1.15, rApex: rA, curvatureDeg: 0, mafRange: [80, 140] }]
    : [
      { id: 'MB', label: 'Mesiobuccal', rootId: 'M', orifice: [2.4, 1.6, 0], path: canalPath([2.4, 1.6, 0], roots[0], [0, 0.6]), rOrifice: 0.6, rApex: 0.6, curvatureDeg: 0, mafRange: [40, 60] },
      { id: 'ML', label: 'Mesiolingual', rootId: 'M', orifice: [2.3, -1.6, 0], path: canalPath([2.3, -1.6, 0], roots[0], [0, -0.6]), rOrifice: 0.6, rApex: 0.6, curvatureDeg: 0, mafRange: [40, 60] },
      { id: 'D', label: 'Distal', rootId: 'D', orifice: [-2.3, 0, 0], path: canalPath([-2.3, 0, 0], roots[1]), rOrifice: 0.95, rApex: 0.9, curvatureDeg: 0, mafRange: [60, 80] },
    ];
  const ch = base.chamber.v;
  return {
    ...base,
    name: `${base.name}`,
    rootLength: { v: +(base.rootLength.v * k).toFixed(1), src: 'COHEN', note: IMMATURE_FORM.rootFraction.note },
    avgLength: { v: +(base.crown.v.length + base.rootLength.v * k).toFixed(1), src: 'COHEN' },
    roots,
    variants: [{ id: 'IMM', label: 'Immature, open apex', isDefault: true, prevalence: { v: 'Root ~2/3 formed (about 8-9 years)', src: 'COHEN' }, canals }],
    chamber: { ...base.chamber, v: { ...ch, roofZ: ch.roofZ + (anterior ? 0.6 : 0.4), halfMD: ch.halfMD + 0.3, halfBL: ch.halfBL + 0.2 }, note: 'Young pulp: larger chamber and horns (modelled).' },
  };
}

const extra: Record<number, ToothSpec> = {};
for (const f of PRIMARY_FDI) extra[f] = buildPrimary(f);
for (const f of [11, 21, 36] as const) extra[IMMATURE_KEY[f]] = buildImmature(f);
registerTeeth(extra);

export const isPrimary = (fdi: number) => Math.floor(fdi / 10) >= 5 && Math.floor(fdi / 10) <= 8;
