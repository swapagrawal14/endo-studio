/**
 * Anatomy data for all 32 permanent teeth (FDI).
 *
 * Tooth-local frame (mm): origin at the centre of the CEJ, +z occlusal/incisal,
 * +x mesial, +y buccal/labial. Left-side teeth use the same data mirrored at render time.
 *
 * Crown and root dimensions: Wheeler's Dental Anatomy table of mean measurements.
 * Canal configurations and prevalence: Vertucci 1984 and Cohen's Pathways of the Pulp
 * (chapter "Tooth morphology, isolation and access"). Orifice positions follow the
 * Krasner & Rankow laws of the chamber floor. Positions of roots, orifices and cusps are
 * our modelled placement from those descriptions (see REVIEW.md), not measured values.
 */
import type {
  AccessShape, CanalSpec, CanalVariant, Cited, CrownDims, RootSpec, ToothClass, ToothSpec, V3, V2,
} from '../core/types';

const W = (v: CrownDims, note?: string): Cited<CrownDims> => ({ v, src: 'WHEELER', loc: 'Table of mean crown/root measurements', note });

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */

const root = (id: string, label: string, start: V3, apex: V3, halfWidth: V2, curve?: V2): RootSpec => ({ id, label, start, apex, halfWidth, curve });

/**
 * Build a canal centreline. The canal drops from its orifice to where its root leaves the trunk,
 * then follows the root. Any offset of the apex from straight-below gives an apical-third curve.
 * The terminus (apical foramen / constriction region) sits 0.5 mm coronal to the anatomic apex
 * (Kuttler 1955: foramen deviates from the apex by ~0.5 mm on average).
 */
export function canalPath(orifice: V3, r: RootSpec, offset: V2 = [0, 0]): V3[] {
  const pts: V3[] = [];
  const s: V3 = [r.start[0] + (orifice[0] - r.start[0]) * 0.65, r.start[1] + (orifice[1] - r.start[1]) * 0.65, r.start[2]];
  const end: V3 = [r.apex[0] + offset[0], r.apex[1] + offset[1], r.apex[2] + 0.5];
  const cv = r.curve ?? [0, 0];
  pts.push(orifice);
  pts.push([(orifice[0] + s[0]) / 2, (orifice[1] + s[1]) / 2, (orifice[2] + s[2]) / 2]);
  const N = 9;
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const bend = Math.pow(u, 2.4);
    pts.push([
      s[0] + (end[0] - s[0]) * u + cv[0] * bend,
      s[1] + (end[1] - s[1]) * u + cv[1] * bend,
      s[2] + (end[2] - s[2]) * u,
    ]);
  }
  return pts;
}

const canal = (
  id: string, label: string, r: RootSpec, orifice: V3,
  o: { offset?: V2; rO?: number; rA?: number; maf: [number, number]; hidden?: boolean },
): CanalSpec => ({
  id, label, rootId: r.id, orifice,
  path: canalPath(orifice, r, o.offset ?? [orifice[0] - r.start[0], orifice[1] - r.start[1]].map((v) => v * 0.15) as V2),
  rOrifice: o.rO ?? 0.45, rApex: o.rA ?? 0.13, curvatureDeg: 0, mafRange: o.maf, hidden: o.hidden,
});

/** Merge two canal paths apically (Vertucci type II: two orifices, one foramen). */
function mergeApically(a: CanalSpec, b: CanalSpec, from = 0.6): CanalSpec {
  const n = b.path.length;
  const path = b.path.map((p, i): V3 => {
    const u = i / (n - 1);
    if (u < from) return p;
    const k = Math.min(1, (u - from) / (1 - from));
    const q = a.path[Math.min(i, a.path.length - 1)];
    const e = k * k * (3 - 2 * k);
    return [p[0] + (q[0] - p[0]) * e, p[1] + (q[1] - p[1]) * e, p[2] + (q[2] - p[2]) * e];
  });
  return { ...b, path };
}

/** Vertucci type III / V helpers: split or join a single canal. */
function splitApically(base: CanalSpec, idA: string, idB: string, dy: number, from = 0.55): [CanalSpec, CanalSpec] {
  const mk = (id: string, s: number): CanalSpec => {
    const n = base.path.length;
    const path = base.path.map((p, i): V3 => {
      const u = i / (n - 1);
      const k = u < from ? 0 : Math.min(1, (u - from) / (1 - from));
      return [p[0], p[1] + s * dy * Math.sin(k * Math.PI * 0.5), p[2]];
    });
    return { ...base, id, label: id === idA ? `${base.label} (buccal branch)` : `${base.label} (lingual branch)`, path, rApex: base.rApex * 0.9 };
  };
  return [mk(idA, 1), mk(idB, -1)];
}

function oneTwoOne(base: CanalSpec, dy: number): [CanalSpec, CanalSpec] {
  const mk = (id: string, label: string, s: number): CanalSpec => {
    const n = base.path.length;
    const path = base.path.map((p, i): V3 => {
      const u = i / (n - 1);
      const k = u < 0.2 || u > 0.85 ? 0 : Math.sin(((u - 0.2) / 0.65) * Math.PI);
      return [p[0], p[1] + s * dy * k, p[2]];
    });
    return { ...base, id, label, path, rOrifice: base.rOrifice, rApex: base.rApex };
  };
  return [mk('La', 'Labial', 1), mk('Li', 'Lingual', -1)];
}

/* ------------------------------------------------------------------ */
/* Per-class templates                                                 */
/* ------------------------------------------------------------------ */

interface ClassTemplate {
  name: string;
  crown: Cited<CrownDims>;
  rootLength: Cited<number>;
  roots: RootSpec[];
  variants: (roots: RootSpec[]) => CanalVariant[];
  accessShape: AccessShape;
  accessNote: string;
  chamber: { floorZ: number; roofZ: number; halfMD: number; halfBL: number };
  cusps: { id: string; at: V3; r: number }[];
  trunk?: number;
  anterior: boolean;
}

const ACC = (v: AccessShape, note: string): Cited<AccessShape> => ({ v, src: 'GROSSMAN', loc: 'Access cavity preparation, tooth-by-tooth outlines', note });

/** Single-rooted anterior root */
const antRoot = (len: number, hw: V2, labialTilt = 0.2, curve: V2 = [0, 0]): RootSpec[] => [root('R', 'Root', [0, 0, -1], [0, labialTilt, -len], hw, curve)];

const MAX: Record<ToothClass, ClassTemplate> = {
  centralIncisor: {
    name: 'Maxillary central incisor',
    crown: W({ length: 10.5, mdCrown: 8.5, mdCervix: 7.0, blCrown: 7.0, blCervix: 6.0 }),
    rootLength: { v: 13, src: 'WHEELER' },
    roots: antRoot(13, [3.2, 2.9], 0.2, [-0.35, 0.2]),
    variants: (r) => [{
      id: 'I', label: '1 canal', vertucci: 'Type I', isDefault: true,
      prevalence: { v: '~100% one canal', src: 'VERTUCCI' },
      canals: [canal('C', 'Canal', r[0], [0, 0, 0], { rO: 0.7, rA: 0.2, maf: [40, 60] })],
    }],
    accessShape: 'triangleLingual', accessNote: 'Triangular on the palatal surface, base towards the incisal edge, to include both pulp horns.',
    chamber: { floorZ: -1, roofZ: 5.5, halfMD: 2.4, halfBL: 1.1 }, cusps: [], anterior: true,
  },
  lateralIncisor: {
    name: 'Maxillary lateral incisor',
    crown: W({ length: 9.0, mdCrown: 6.5, mdCervix: 5.0, blCrown: 6.0, blCervix: 5.0 }),
    rootLength: { v: 13, src: 'WHEELER' },
    roots: [root('R', 'Root', [0, 0, -1], [0, 0.2, -13], [2.4, 2.5], [-1.7, -0.4])], // distal (and palatal) apical curve is common
    variants: (r) => [{
      id: 'I', label: '1 canal', vertucci: 'Type I', isDefault: true,
      prevalence: { v: '~100% one canal; apical third often curves distally/palatally', src: 'VERTUCCI' },
      canals: [canal('C', 'Canal', r[0], [0, 0, 0], { rO: 0.6, rA: 0.17, maf: [35, 50] })],
    }],
    accessShape: 'triangleLingual', accessNote: 'Triangular to oval on the palatal surface, slightly smaller than the central incisor.',
    chamber: { floorZ: -1, roofZ: 4.5, halfMD: 1.8, halfBL: 1.0 }, cusps: [], anterior: true,
  },
  canine: {
    name: 'Maxillary canine',
    crown: W({ length: 10.0, mdCrown: 7.5, mdCervix: 5.5, blCrown: 8.0, blCervix: 7.0 }),
    rootLength: { v: 17, src: 'WHEELER' },
    roots: antRoot(17, [2.7, 3.4], 0.2, [-0.6, 0]),
    variants: (r) => [{
      id: 'I', label: '1 canal', vertucci: 'Type I', isDefault: true,
      prevalence: { v: '~100% one canal, oval buccolingually', src: 'VERTUCCI' },
      canals: [canal('C', 'Canal', r[0], [0, 0, 0], { rO: 0.75, rA: 0.2, maf: [40, 55] })],
    }],
    accessShape: 'ovalIncisal', accessNote: 'Oval, elongated incisogingivally on the palatal surface (no MD pulp horns to include).',
    chamber: { floorZ: -1, roofZ: 5.5, halfMD: 1.3, halfBL: 1.7 }, cusps: [{ id: 'cusp', at: [0, 0.6, 10], r: 1.2 }], anterior: true,
  },
  firstPremolar: {
    name: 'Maxillary first premolar',
    crown: W({ length: 8.5, mdCrown: 7.0, mdCervix: 5.0, blCrown: 9.0, blCervix: 8.0 }),
    rootLength: { v: 14, src: 'WHEELER' },
    roots: [root('B', 'Buccal', [0, 1.9, -5], [0, 2.4, -14], [1.6, 1.5], [-0.55, 0.25]), root('P', 'Palatal', [0, -1.9, -5], [0, -2.4, -13.5], [1.6, 1.5], [-0.45, -0.2])],
    trunk: 5,
    variants: (r) => [
      {
        id: '2R2C', label: '2 roots, 2 canals (B, P)', vertucci: 'Type IV', isDefault: true,
        prevalence: { v: '2 canals in ~90%; two separate roots in ~55-60%', src: 'VERTUCCI', note: 'Cohen gives 2 roots ~57%, 1 root ~39%, 3 roots ~6%.' },
        canals: [canal('B', 'Buccal', r[0], [0, 1.7, 0], { maf: [30, 40] }), canal('P', 'Palatal', r[1], [0, -1.7, 0], { maf: [30, 40] })],
      },
      {
        id: '1R2C', label: '1 root, 2 canals', vertucci: 'Type IV',
        prevalence: { v: '~39% single root (most still have 2 canals)', src: 'COHEN', loc: 'Maxillary first premolar' },
        roots: [root('R', 'Root', [0, 0, -1], [0, 0.4, -14], [2.2, 3.4])],
        canals: (() => { const rr = root('R', 'Root', [0, 0, -1], [0, 0.4, -14], [2.2, 3.4]); return [canal('B', 'Buccal', rr, [0, 1.7, 0], { offset: [0, 0.9], maf: [30, 40] }), canal('P', 'Palatal', rr, [0, -1.7, 0], { offset: [0, -0.9], maf: [30, 40] })]; })(),
      },
      {
        id: '3R3C', label: '3 roots (MB, DB, P)', vertucci: '3 canals',
        prevalence: { v: '~6% three roots ("mini-molar")', src: 'COHEN', loc: 'Maxillary first premolar' },
        roots: [root('MB', 'Mesiobuccal', [1.2, 1.8, -5], [1.4, 2.4, -13], [1.0, 1.1]), root('DB', 'Distobuccal', [-1.2, 1.8, -5], [-1.4, 2.4, -13], [1.0, 1.1]), root('P', 'Palatal', [0, -1.9, -5], [0, -2.6, -13.5], [1.5, 1.4])],
        canals: (() => {
          const mb = root('MB', 'Mesiobuccal', [1.2, 1.8, -5], [1.4, 2.4, -13], [1.0, 1.1]);
          const db = root('DB', 'Distobuccal', [-1.2, 1.8, -5], [-1.4, 2.4, -13], [1.0, 1.1]);
          const p = root('P', 'Palatal', [0, -1.9, -5], [0, -2.6, -13.5], [1.5, 1.4]);
          return [canal('MB', 'Mesiobuccal', mb, [1.0, 1.6, 0], { maf: [25, 30], rO: 0.35 }), canal('DB', 'Distobuccal', db, [-1.0, 1.6, 0], { maf: [25, 30], rO: 0.35 }), canal('P', 'Palatal', p, [0, -1.7, 0], { maf: [30, 40] })];
        })(),
      },
    ],
    accessShape: 'ovalBL', accessNote: 'Oval, buccolingually elongated, centred on the central groove between the cusp tips.',
    chamber: { floorZ: -0.5, roofZ: 2.6, halfMD: 1.3, halfBL: 2.6 },
    cusps: [{ id: 'B', at: [0, 2.3, 8.5], r: 2.3 }, { id: 'P', at: [0, -2.4, 7.6], r: 2.2 }], anterior: false,
  },
  secondPremolar: {
    name: 'Maxillary second premolar',
    crown: W({ length: 8.5, mdCrown: 7.0, mdCervix: 5.0, blCrown: 9.0, blCervix: 8.0 }, 'Wheeler lists crown length 8.5 for both maxillary premolars (some editions 8.0 for the second).'),
    rootLength: { v: 14, src: 'WHEELER' },
    roots: [root('R', 'Root', [0, 0, -1], [0, 0.2, -14], [2.2, 3.5], [-0.6, 0])],
    variants: (r) => {
      const b = canal('B', 'Buccal', r[0], [0, 1.4, 0], { offset: [0, 0.3], maf: [30, 40] });
      const p = canal('P', 'Palatal', r[0], [0, -1.4, 0], { offset: [0, -0.3], maf: [30, 40] });
      return [
        {
          id: 'I', label: '1 canal', vertucci: 'Type I', isDefault: true,
          prevalence: { v: '~48-75% one canal (ribbon-shaped)', src: 'VERTUCCI', note: 'Vertucci: type I 48%, type II 22%, type IV 11%.' },
          canals: [canal('C', 'Canal (ribbon)', r[0], [0, 0, 0], { rO: 0.6, maf: [35, 45] })],
        },
        { id: 'II', label: '2 canals joining (2-1)', vertucci: 'Type II', prevalence: { v: '~22%', src: 'VERTUCCI' }, canals: [b, mergeApically(b, p, 0.55)] },
        { id: 'IV', label: '2 separate canals', vertucci: 'Type IV', prevalence: { v: '~11%', src: 'VERTUCCI' }, canals: [canal('B', 'Buccal', r[0], [0, 1.4, 0], { offset: [0, 0.8], maf: [25, 35] }), canal('P', 'Palatal', r[0], [0, -1.4, 0], { offset: [0, -0.8], maf: [25, 35] })] },
      ];
    },
    accessShape: 'ovalBL', accessNote: 'Oval, buccolingually elongated; a single ribbon canal sits centrally under the central groove.',
    chamber: { floorZ: -0.5, roofZ: 2.6, halfMD: 1.2, halfBL: 2.5 },
    cusps: [{ id: 'B', at: [0, 2.3, 8.3], r: 2.3 }, { id: 'P', at: [0, -2.3, 8.0], r: 2.3 }], anterior: false,
  },
  firstMolar: {
    name: 'Maxillary first molar',
    crown: W({ length: 7.5, mdCrown: 10.0, mdCervix: 8.0, blCrown: 11.0, blCervix: 10.0 }),
    rootLength: { v: 13, src: 'WHEELER', note: 'Buccal roots 12 mm, palatal 13 mm.' },
    roots: [
      root('MB', 'Mesiobuccal', [2.4, 2.4, -4], [2.5, 3.0, -12], [1.25, 2.1], [-2.3, 0]),
      root('DB', 'Distobuccal', [-2.4, 2.4, -4], [-3.2, 2.8, -11.5], [1.2, 1.45], [0.7, 0]),
      root('P', 'Palatal', [0.2, -2.6, -4], [0, -4.6, -13], [1.8, 1.7], [0, 0.9]),
    ],
    trunk: 4,
    variants: (r) => {
      const mb1 = canal('MB1', 'Mesiobuccal 1', r[0], [2.3, 1.9, 0], { maf: [25, 35], offset: [0, 0.35], rO: 0.38 });
      const mb2 = canal('MB2', 'Mesiobuccal 2', r[0], [1.5, 0.4, 0], { maf: [25, 30], offset: [0, -0.35], rO: 0.28, rA: 0.11, hidden: true });
      const db = canal('DB', 'Distobuccal', r[1], [-1.9, 2.0, 0], { maf: [25, 35], rO: 0.4 });
      const p = canal('P', 'Palatal', r[2], [0.3, -2.4, 0], { maf: [35, 50], rO: 0.7, rA: 0.2 });
      return [
        { id: '4C', label: '4 canals (MB1, MB2, DB, P)', isDefault: true, prevalence: { v: 'MB2 found in roughly 56-96% depending on method (higher with magnification/CBCT)', src: 'COHEN', loc: 'Maxillary first molar' }, canals: [mb1, mb2, db, p] },
        { id: '3C', label: '3 canals (MB, DB, P)', prevalence: { v: 'Minority once MB2 is searched for with magnification', src: 'COHEN' }, canals: [{ ...mb1, id: 'MB', label: 'Mesiobuccal', offset: undefined } as CanalSpec, db, p] },
      ];
    },
    accessShape: 'triangle', accessNote: 'Triangular (base buccal, apex palatal); becomes rhomboidal when MB2 is included. Kept in the mesial two-thirds; oblique ridge preserved where possible.',
    chamber: { floorZ: 0, roofZ: 2.0, halfMD: 2.8, halfBL: 3.0 },
    cusps: [{ id: 'MB', at: [2.6, 2.9, 7.4], r: 2.6 }, { id: 'DB', at: [-2.4, 2.9, 6.9], r: 2.4 }, { id: 'MP', at: [2.1, -2.7, 7.5], r: 2.9 }, { id: 'DP', at: [-2.7, -2.8, 6.4], r: 2.2 }],
    anterior: false,
  },
  secondMolar: {
    name: 'Maxillary second molar',
    crown: W({ length: 7.0, mdCrown: 9.0, mdCervix: 7.0, blCrown: 11.0, blCervix: 10.0 }),
    rootLength: { v: 12, src: 'WHEELER', note: 'Buccal 11 mm, palatal 12 mm.' },
    roots: [
      root('MB', 'Mesiobuccal', [2.0, 2.3, -3.5], [2.0, 2.7, -11], [1.15, 1.9], [-1.3, 0]),
      root('DB', 'Distobuccal', [-2.0, 2.3, -3.5], [-2.6, 2.4, -10.5], [1.1, 1.35], [0.45, 0]),
      root('P', 'Palatal', [0, -2.3, -3.5], [-0.2, -3.8, -12], [1.7, 1.6], [0, 0.7]),
    ],
    trunk: 3.5,
    variants: (r) => {
      const mb = canal('MB', 'Mesiobuccal', r[0], [1.9, 1.6, 0], { maf: [25, 35], rO: 0.38 });
      const db = canal('DB', 'Distobuccal', r[1], [-1.4, 1.9, 0], { maf: [25, 35] });
      const p = canal('P', 'Palatal', r[2], [0.1, -2.2, 0], { maf: [35, 50], rO: 0.65, rA: 0.19 });
      const mb2 = canal('MB2', 'Mesiobuccal 2', r[0], [1.3, 0.3, 0], { maf: [25, 30], rO: 0.26, rA: 0.11, hidden: true, offset: [0, -0.3] });
      return [
        { id: '3C', label: '3 canals (MB, DB, P)', isDefault: true, prevalence: { v: 'Most common; MB2 less frequent than in the first molar', src: 'COHEN', loc: 'Maxillary second molar' }, canals: [mb, db, p] },
        { id: '4C', label: '4 canals (with MB2)', prevalence: { v: 'MB2 reported in roughly a third or more', src: 'COHEN', note: 'Reported range is wide; please confirm the figure your syllabus uses.' }, canals: [{ ...mb, id: 'MB1', label: 'Mesiobuccal 1' }, mb2, db, p] },
      ];
    },
    accessShape: 'triangle', accessNote: 'Flattened triangle; MB, DB and P orifices lie closer together, almost in a line.',
    chamber: { floorZ: 0, roofZ: 1.9, halfMD: 2.4, halfBL: 2.8 },
    cusps: [{ id: 'MB', at: [2.3, 2.9, 6.9], r: 2.5 }, { id: 'DB', at: [-2.2, 2.8, 6.4], r: 2.2 }, { id: 'MP', at: [1.6, -2.7, 7.0], r: 3.0 }, { id: 'DP', at: [-2.4, -2.6, 5.8], r: 2.0 }],
    anterior: false,
  },
  thirdMolar: {
    name: 'Maxillary third molar',
    crown: W({ length: 6.5, mdCrown: 8.5, mdCervix: 6.5, blCrown: 10.0, blCervix: 9.5 }),
    rootLength: { v: 11, src: 'WHEELER' },
    roots: [
      root('MB', 'Mesiobuccal', [1.6, 1.9, -3], [1.4, 2.0, -10.5], [1.2, 1.7], [-0.9, 0]),
      root('DB', 'Distobuccal', [-1.6, 1.9, -3], [-1.6, 1.8, -10], [1.1, 1.3]),
      root('P', 'Palatal', [0, -2.0, -3], [-0.2, -2.6, -11], [1.6, 1.5]),
    ],
    trunk: 3,
    variants: (r) => [{
      id: '3C', label: '3 canals (MB, DB, P)', isDefault: true,
      prevalence: { v: 'Highly variable; roots often fused', src: 'COHEN', loc: 'Maxillary third molar' },
      canals: [canal('MB', 'Mesiobuccal', r[0], [1.6, 1.5, 0], { maf: [25, 35] }), canal('DB', 'Distobuccal', r[1], [-1.3, 1.6, 0], { maf: [25, 35] }), canal('P', 'Palatal', r[2], [0, -1.9, 0], { maf: [35, 45], rO: 0.6 })],
    }],
    accessShape: 'triangle', accessNote: 'Triangular, often compressed; access is limited by the mouth opening and the tooth\'s distal position.',
    chamber: { floorZ: 0, roofZ: 1.8, halfMD: 2.1, halfBL: 2.5 },
    cusps: [{ id: 'MB', at: [2.0, 2.5, 6.4], r: 2.3 }, { id: 'DB', at: [-2.0, 2.4, 5.9], r: 2.0 }, { id: 'P', at: [0.5, -2.4, 6.4], r: 3.0 }],
    anterior: false,
  },
};

const MAND: Record<ToothClass, ClassTemplate> = {
  centralIncisor: {
    name: 'Mandibular central incisor',
    crown: W({ length: 9.0, mdCrown: 5.0, mdCervix: 3.5, blCrown: 6.0, blCervix: 5.3 }),
    rootLength: { v: 12.5, src: 'WHEELER' },
    roots: antRoot(12.5, [1.75, 2.9], 0, [-0.3, 0.3]),
    variants: (r) => incisorVariants(r, [0.6, 0.14], { I: '~70%', II: '~5%', III: '~22%' }),
    accessShape: 'ovalIncisal', accessNote: 'Narrow oval, elongated incisogingivally on the lingual surface; extend towards the incisal edge to reach a lingual canal.',
    chamber: { floorZ: -1, roofZ: 5.0, halfMD: 1.0, halfBL: 1.5 }, cusps: [], anterior: true,
  },
  lateralIncisor: {
    name: 'Mandibular lateral incisor',
    crown: W({ length: 9.5, mdCrown: 5.5, mdCervix: 4.0, blCrown: 6.5, blCervix: 5.8 }),
    rootLength: { v: 14, src: 'WHEELER' },
    roots: antRoot(14, [1.9, 3.1], 0, [-0.35, 0.3]),
    variants: (r) => incisorVariants(r, [0.6, 0.14], { I: '~75%', II: '~5%', III: '~18%' }),
    accessShape: 'ovalIncisal', accessNote: 'Narrow oval, elongated incisogingivally on the lingual surface.',
    chamber: { floorZ: -1, roofZ: 5.3, halfMD: 1.1, halfBL: 1.6 }, cusps: [], anterior: true,
  },
  canine: {
    name: 'Mandibular canine',
    crown: W({ length: 11.0, mdCrown: 7.0, mdCervix: 5.5, blCrown: 7.5, blCervix: 7.0 }),
    rootLength: { v: 16, src: 'WHEELER' },
    roots: antRoot(16, [2.6, 3.4], 0, [-0.5, 0]),
    variants: (r) => {
      const c = canal('C', 'Canal', r[0], [0, 0, 0], { rO: 0.7, rA: 0.18, maf: [40, 50] });
      const la = canal('La', 'Labial', r[0], [0, 1.1, 0], { rO: 0.45, maf: [30, 40], offset: [0, 0.2] });
      const li = canal('Li', 'Lingual', r[0], [0, -1.1, 0], { rO: 0.4, maf: [30, 40], offset: [0, -0.2] });
      return [
        { id: 'I', label: '1 canal', vertucci: 'Type I', isDefault: true, prevalence: { v: '~78%', src: 'VERTUCCI' }, canals: [c] },
        { id: 'II', label: '2 canals joining (2-1)', vertucci: 'Type II', prevalence: { v: '~14%', src: 'VERTUCCI' }, canals: [la, mergeApically(la, li, 0.6)] },
      ];
    },
    accessShape: 'ovalIncisal', accessNote: 'Oval, elongated incisogingivally on the lingual surface.',
    chamber: { floorZ: -1, roofZ: 6.0, halfMD: 1.3, halfBL: 1.8 }, cusps: [{ id: 'cusp', at: [0, 0.3, 11], r: 1.2 }], anterior: true,
  },
  firstPremolar: {
    name: 'Mandibular first premolar',
    crown: W({ length: 8.5, mdCrown: 7.0, mdCervix: 5.0, blCrown: 7.5, blCervix: 6.5 }),
    rootLength: { v: 14, src: 'WHEELER' },
    roots: [root('R', 'Root', [0, 0, -1], [0, 0.2, -14], [2.4, 3.0], [-0.5, 0])],
    variants: (r) => {
      const c = canal('C', 'Canal', r[0], [0, 0.2, 0], { rO: 0.55, maf: [30, 40] });
      const [b, l] = splitApically(c, 'B', 'L', 1.0, 0.5);
      return [
        { id: 'I', label: '1 canal', vertucci: 'Type I', isDefault: true, prevalence: { v: '~70%', src: 'VERTUCCI' }, canals: [c] },
        { id: 'V', label: '1 canal dividing (1-2)', vertucci: 'Type V', prevalence: { v: '~24%', src: 'VERTUCCI', note: 'The split is usually in the middle or apical third; feel for it with a precurved file.' }, canals: [{ ...b, mafRange: [25, 35] }, { ...l, mafRange: [25, 30], hidden: true }] },
      ];
    },
    accessShape: 'ovalBL', accessNote: 'Oval, buccolingually elongated; placed slightly buccal because the crown tilts lingually.',
    chamber: { floorZ: -0.5, roofZ: 3.0, halfMD: 1.2, halfBL: 2.0 },
    cusps: [{ id: 'B', at: [0, 1.6, 8.5], r: 2.6 }, { id: 'L', at: [0, -2.3, 6.0], r: 1.5 }], anterior: false,
  },
  secondPremolar: {
    name: 'Mandibular second premolar',
    crown: W({ length: 8.0, mdCrown: 7.0, mdCervix: 5.0, blCrown: 8.0, blCervix: 7.0 }),
    rootLength: { v: 14.5, src: 'WHEELER' },
    roots: [root('R', 'Root', [0, 0, -1], [0, 0.1, -14.5], [2.4, 3.0], [-0.55, 0])],
    variants: (r) => {
      const c = canal('C', 'Canal', r[0], [0, 0.1, 0], { rO: 0.55, maf: [30, 40] });
      const [b, l] = splitApically(c, 'B', 'L', 0.9, 0.6);
      return [
        { id: 'I', label: '1 canal', vertucci: 'Type I', isDefault: true, prevalence: { v: '~97%', src: 'VERTUCCI' }, canals: [c] },
        { id: 'V', label: '1 canal dividing (1-2)', vertucci: 'Type V', prevalence: { v: '~2.5%', src: 'VERTUCCI' }, canals: [{ ...b, mafRange: [25, 35] }, { ...l, mafRange: [25, 30], hidden: true }] },
      ];
    },
    accessShape: 'ovalBL', accessNote: 'Oval, buccolingually elongated, more centred than the first premolar.',
    chamber: { floorZ: -0.5, roofZ: 2.8, halfMD: 1.2, halfBL: 2.1 },
    cusps: [{ id: 'B', at: [0, 1.8, 8.0], r: 2.4 }, { id: 'L', at: [0, -2.2, 7.0], r: 2.0 }], anterior: false,
  },
  firstMolar: {
    name: 'Mandibular first molar',
    crown: W({ length: 7.5, mdCrown: 11.0, mdCervix: 9.0, blCrown: 10.5, blCervix: 9.0 }),
    rootLength: { v: 14, src: 'WHEELER', note: 'Mesial 14 mm, distal ~13 mm.' },
    roots: [root('M', 'Mesial', [2.6, 0, -3], [2.4, 0, -14], [1.25, 3.4], [-2.4, 0]), root('D', 'Distal', [-2.7, 0, -3], [-3.0, 0, -13], [1.4, 2.9], [-0.6, 0])],
    trunk: 3,
    variants: (r) => {
      const mb = canal('MB', 'Mesiobuccal', r[0], [2.4, 1.7, 0], { maf: [25, 35], offset: [0, 1.0], rO: 0.38 });
      const ml = canal('ML', 'Mesiolingual', r[0], [2.3, -1.7, 0], { maf: [25, 35], offset: [0, -1.0], rO: 0.38 });
      const d = canal('D', 'Distal', r[1], [-2.3, 0.1, 0], { maf: [35, 50], rO: 0.75, rA: 0.2 });
      const db = canal('DB', 'Distobuccal', r[1], [-2.4, 1.3, 0], { maf: [30, 40], offset: [0, 0.8] });
      const dl = canal('DL', 'Distolingual', r[1], [-2.2, -1.4, 0], { maf: [30, 40], offset: [0, -0.8], hidden: true });
      const mm = canal('MM', 'Middle mesial', r[0], [2.5, 0, 0], { maf: [20, 25], rO: 0.22, rA: 0.1, hidden: true, offset: [0, 0.7] });
      return [
        { id: '3C', label: '3 canals (MB, ML, D)', isDefault: true, prevalence: { v: 'Most common configuration', src: 'COHEN', loc: 'Mandibular first molar' }, canals: [mb, ml, d] },
        { id: '4C-DL', label: '4 canals (MB, ML, DB, DL)', prevalence: { v: 'Two distal canals in roughly a third of teeth', src: 'COHEN', note: 'Reported 1/3 or more; please confirm the figure your syllabus uses.' }, canals: [mb, ml, db, dl] },
        { id: '4C-MM', label: '4 canals with middle mesial (MB, MM, ML, D)', prevalence: { v: '~1-15% (middle mesial in the isthmus)', src: 'COHEN', note: 'Pomeranz 1981 classification: fin, confluent, independent.' }, canals: [mb, mm, ml, d] },
      ];
    },
    accessShape: 'trapezoid', accessNote: 'Trapezoidal (wider mesially), extending from the mesial orifices to the distal canal; kept within the mesial two-thirds of the crown.',
    chamber: { floorZ: 0, roofZ: 2.0, halfMD: 3.0, halfBL: 2.6 },
    cusps: [{ id: 'MB', at: [3.3, 2.7, 7.2], r: 2.3 }, { id: 'DB', at: [-0.2, 2.9, 7.0], r: 2.2 }, { id: 'D', at: [-3.7, 2.0, 6.6], r: 1.6 }, { id: 'ML', at: [3.0, -2.5, 7.8], r: 2.4 }, { id: 'DL', at: [-2.4, -2.5, 7.5], r: 2.2 }],
    anterior: false,
  },
  secondMolar: {
    name: 'Mandibular second molar',
    crown: W({ length: 7.0, mdCrown: 10.5, mdCervix: 8.0, blCrown: 10.0, blCervix: 9.0 }),
    rootLength: { v: 13, src: 'WHEELER' },
    roots: [root('M', 'Mesial', [2.4, 0, -3], [2.2, 0, -13], [1.2, 3.2], [-1.9, 0]), root('D', 'Distal', [-2.4, 0, -3], [-2.5, 0, -12.5], [1.3, 2.8], [-0.5, 0])],
    trunk: 3,
    variants: (r) => {
      const mb = canal('MB', 'Mesiobuccal', r[0], [2.2, 1.5, 0], { maf: [25, 35], offset: [0, 0.9] });
      const ml = canal('ML', 'Mesiolingual', r[0], [2.1, -1.5, 0], { maf: [25, 35], offset: [0, -0.9] });
      const d = canal('D', 'Distal', r[1], [-2.1, 0, 0], { maf: [35, 50], rO: 0.7, rA: 0.2 });
      const m = canal('M', 'Mesial', r[0], [2.2, 0, 0], { maf: [30, 40], rO: 0.55 });
      return [
        { id: '3C', label: '3 canals (MB, ML, D)', isDefault: true, prevalence: { v: 'Most common', src: 'COHEN', loc: 'Mandibular second molar' }, canals: [mb, ml, d] },
        { id: '2C', label: '2 canals (M, D)', prevalence: { v: 'Less common; C-shaped canals (not modelled in v1) also occur', src: 'COHEN' }, canals: [m, d] },
      ];
    },
    accessShape: 'trapezoid', accessNote: 'Trapezoidal to rectangular, a little smaller than the first molar.',
    chamber: { floorZ: 0, roofZ: 1.9, halfMD: 2.7, halfBL: 2.4 },
    cusps: [{ id: 'MB', at: [2.6, 2.6, 6.8], r: 2.5 }, { id: 'DB', at: [-2.4, 2.6, 6.5], r: 2.4 }, { id: 'ML', at: [2.5, -2.5, 7.2], r: 2.5 }, { id: 'DL', at: [-2.3, -2.4, 7.0], r: 2.4 }],
    anterior: false,
  },
  thirdMolar: {
    name: 'Mandibular third molar',
    crown: W({ length: 7.0, mdCrown: 10.0, mdCervix: 7.5, blCrown: 9.5, blCervix: 9.0 }),
    rootLength: { v: 11, src: 'WHEELER' },
    roots: [root('M', 'Mesial', [2.1, 0, -3], [1.6, 0, -11], [1.2, 3.0], [-1.5, 0]), root('D', 'Distal', [-2.1, 0, -3], [-2.0, 0, -10.5], [1.3, 2.6], [-0.4, 0])],
    trunk: 3,
    variants: (r) => [{
      id: '3C', label: '3 canals (MB, ML, D)', isDefault: true,
      prevalence: { v: 'Highly variable', src: 'COHEN', loc: 'Mandibular third molar' },
      canals: [canal('MB', 'Mesiobuccal', r[0], [2.0, 1.4, 0], { maf: [25, 35], offset: [0, 0.8] }), canal('ML', 'Mesiolingual', r[0], [1.9, -1.4, 0], { maf: [25, 35], offset: [0, -0.8] }), canal('D', 'Distal', r[1], [-1.9, 0, 0], { maf: [35, 45], rO: 0.65 })],
    }],
    accessShape: 'trapezoid', accessNote: 'Trapezoidal; access often limited by mouth opening.',
    chamber: { floorZ: 0, roofZ: 1.8, halfMD: 2.5, halfBL: 2.3 },
    cusps: [{ id: 'MB', at: [2.4, 2.5, 6.8], r: 2.4 }, { id: 'DB', at: [-2.3, 2.4, 6.4], r: 2.3 }, { id: 'ML', at: [2.3, -2.4, 7.1], r: 2.4 }, { id: 'DL', at: [-2.2, -2.3, 6.8], r: 2.3 }],
    anterior: false,
  },
};

function incisorVariants(r: RootSpec[], rr: [number, number], prev: { I: string; II: string; III: string }): CanalVariant[] {
  const c = canal('C', 'Canal', r[0], [0, 0, 0], { rO: rr[0], rA: rr[1], maf: [25, 35] });
  const la = canal('La', 'Labial', r[0], [0, 1.0, 0], { rO: 0.4, maf: [25, 30], offset: [0, 0.15] });
  const li = canal('Li', 'Lingual', r[0], [0, -1.0, 0], { rO: 0.35, maf: [25, 30], offset: [0, -0.15] });
  const [a, b] = oneTwoOne(c, 0.9);
  return [
    { id: 'I', label: '1 canal', vertucci: 'Type I', isDefault: true, prevalence: { v: prev.I, src: 'VERTUCCI' }, canals: [c] },
    { id: 'II', label: '2 canals joining (2-1)', vertucci: 'Type II', prevalence: { v: prev.II, src: 'VERTUCCI', note: 'The lingual canal is the one most often missed; extend access incisally.' }, canals: [la, { ...mergeApically(la, li, 0.65), hidden: true }] },
    { id: 'III', label: '1-2-1 (splits, rejoins)', vertucci: 'Type III', prevalence: { v: prev.III, src: 'VERTUCCI' }, canals: [{ ...a, mafRange: [25, 30] }, { ...b, mafRange: [20, 25], hidden: true }] },
  ];
}

/* ------------------------------------------------------------------ */
/* FDI expansion                                                       */
/* ------------------------------------------------------------------ */

const CLASS_BY_DIGIT: ToothClass[] = ['centralIncisor', 'lateralIncisor', 'canine', 'firstPremolar', 'secondPremolar', 'firstMolar', 'secondMolar', 'thirdMolar'];

function schneiderAngle(path: V3[]): number {
  // Schneider: line along the coronal canal, line from the point where curvature begins to the apex.
  const a = path[2], b = path[Math.floor(path.length * 0.45)];
  const c = path[Math.floor(path.length * 0.6)], d = path[path.length - 1];
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
  const dot = u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const nu = Math.hypot(u[0], u[1], u[2]), nv = Math.hypot(v[0], v[1], v[2]);
  return Math.round((Math.acos(Math.max(-1, Math.min(1, dot / (nu * nv)))) * 180) / Math.PI);
}

function universalOf(fdi: number): number {
  const q = Math.floor(fdi / 10), n = fdi % 10;
  if (q === 1) return 9 - n;
  if (q === 2) return 8 + n;
  if (q === 3) return 25 - n;
  return 24 + n;
}

function build(fdi: number): ToothSpec {
  const q = Math.floor(fdi / 10), n = fdi % 10;
  const arch = q <= 2 ? 'maxillary' : 'mandibular';
  const side = q === 1 || q === 4 ? 'right' : 'left';
  const cls = CLASS_BY_DIGIT[n - 1];
  const t = (arch === 'maxillary' ? MAX : MAND)[cls];
  const variants = t.variants(t.roots).map((v) => ({
    ...v,
    canals: v.canals.map((c) => ({ ...c, curvatureDeg: schneiderAngle(c.path) })),
  }));
  const mesial = n === 1 ? (q === 1 ? 21 : q === 2 ? 11 : q === 3 ? 41 : 31) : fdi - 1;
  const distal = n === 8 ? null : fdi + 1;
  const crown = t.crown;
  const topZ = crown.v.length;
  const entry: V3 = t.anterior ? [0, -crown.v.blCervix * 0.35, topZ * 0.45] : [0, 0, topZ - 1.2];
  return {
    fdi, arch, side, cls,
    name: t.name,
    universal: universalOf(fdi),
    crown,
    rootLength: t.rootLength,
    avgLength: { v: +(crown.v.length + t.rootLength.v).toFixed(1), src: 'WHEELER', note: 'Crown length + root length from the same table; used only as the pre-operative estimate.' },
    roots: t.roots,
    variants,
    access: {
      shape: ACC(t.accessShape, t.accessNote),
      surface: t.anterior ? (arch === 'maxillary' ? 'palatal' : 'lingual') : 'occlusal',
      entry,
      description: t.accessNote,
    },
    chamber: { v: t.chamber, src: 'KRASNER', note: 'Law of the CEJ: the chamber floor lies at the level of the CEJ; roof height is our modelled value.' },
    cusps: t.cusps,
    trunk: t.trunk ? { v: t.trunk, src: 'COHEN', note: 'Root trunk (CEJ to furcation), modelled.' } : undefined,
    isAnterior: t.anterior,
    neighbours: [mesial, distal],
  };
}

export const FDI_ALL: number[] = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28, 48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38];

export const TEETH: Record<number, ToothSpec> = Object.fromEntries(FDI_ALL.map((f) => [f, build(f)]));

/** Extra teeth outside the 32 permanent ones (primary molars, immature teeth) registered by a module's data file. */
export function registerTeeth(specs: Record<number, ToothSpec>) {
  Object.assign(TEETH, specs);
}

export function getTooth(fdi: number): ToothSpec {
  const t = TEETH[fdi];
  if (!t) throw new Error(`Unknown FDI tooth ${fdi}`);
  return t;
}

export function getVariant(fdi: number, variantId?: string): CanalVariant {
  const t = getTooth(fdi);
  return t.variants.find((v) => v.id === variantId) ?? t.variants.find((v) => v.isDefault) ?? t.variants[0];
}

/** Roots used for a given variant (some variants override the root form). */
export function rootsFor(fdi: number, variantId?: string): RootSpec[] {
  const v = getVariant(fdi, variantId);
  return v.roots ?? getTooth(fdi).roots;
}
