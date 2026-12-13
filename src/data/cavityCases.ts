/**
 * Teaching cases for the cavity-prep module: a tooth, a carious lesion and a short history.
 * Lesion sizes are modelled teaching geometry, not textbook values; the numbers the
 * preparation is graded against live in data/cavityPrep.ts.
 *
 * Tooth-local frame (mm): origin at the CEJ centre, +z occlusal/incisal, +x mesial, +y buccal/labial.
 */
import type { V3 } from '../core/types';
import type { CavityClass, Material } from './cavityPrep';

export type Axis = '+x' | '-x' | '+y' | '-y' | '-z';
export type CaseKind = 'occlusal' | 'pit' | 'proximalPost' | 'proximalAnt' | 'cervical';

export interface LesionSpec {
  /** direction the lesion runs into the tooth from its entry point */
  n: Axis;
  /** the two other coordinates of the entry point (x,y for -z; y,z for ±x; x,z for ±y). 'groove' = on the central groove */
  at: [number | 'groove', number | 'groove'];
  /** enamel lesion radius at the surface and at the DEJ */
  rs: number;
  rd: number;
  /** dentin lesion: ellipsoid radii along tooth x, y, z */
  R: V3;
  /** ellipsoid centre depth below the DEJ, along n */
  dentinDepth: number;
  /** Class IV: tooth lost or undermined at the incisal angle (axis-aligned box, tooth-local) */
  loss?: { min: V3; max: V3 };
}

export interface CavityCase {
  id: string;
  cls: CavityClass;
  kind: CaseKind;
  fdi: number;
  title: string;
  surface: string;
  lesion: LesionSpec;
  /** direction the bur travels into the tooth (unit, tooth-local) */
  burDir: V3;
  approach: string;
  history: string;
  findings: string;
  /** material indication for this case */
  materials: Record<Material, { ok: boolean; allowed: boolean; why: string }>;
}

const POST_BOTH = (extra = ''): CavityCase['materials'] => ({
  amalgam: { ok: true, allowed: true, why: `Amalgam suits a stress-bearing posterior surface when esthetics is not the priority. ${extra}`.trim() },
  composite: { ok: true, allowed: true, why: `Composite allows a smaller, caries-driven preparation and bonds to enamel. ${extra}`.trim() },
});
const ANT_COMPOSITE = (amalgamWhy: string, allowed = true): CavityCase['materials'] => ({
  amalgam: { ok: false, allowed, why: amalgamWhy },
  composite: { ok: true, allowed: true, why: 'Composite is the material of choice on an anterior tooth: tooth-coloured and bonded, so the preparation stays small.' },
});

export const CAVITY_CASES: CavityCase[] = [
  {
    id: 'c1-36-occ', cls: 1, kind: 'occlusal', fdi: 36, title: 'Occlusal caries, 36', surface: 'Occlusal (central fossa and fissures)',
    lesion: { n: '-z', at: [0.2, 'groove'], rs: 0.45, rd: 0.9, R: [1.4, 0.9, 0.5], dentinDepth: 0.2 },
    burDir: [0, 0, -1], approach: 'Occlusal, bur parallel to the long axis',
    history: '19-year-old, food lodgement in a lower left back tooth, no pain.',
    findings: 'Stained, sticky central fossa; a shadow under the enamel around the central pit. Bitewing: radiolucency just into dentin.',
    materials: POST_BOTH(),
  },
  {
    id: 'c1-36-bp', cls: 1, kind: 'pit', fdi: 36, title: 'Buccal pit caries, 36', surface: 'Buccal pit',
    lesion: { n: '-y', at: [1.4, 4.3], rs: 0.4, rd: 0.75, R: [0.9, 0.55, 0.9], dentinDepth: 0.25 },
    burDir: [0, -1, 0], approach: 'Buccal, bur perpendicular to the buccal surface',
    history: '24-year-old, routine check-up.',
    findings: 'Explorer catches in a stained buccal pit at the end of the buccal groove; softened walls.',
    materials: POST_BOTH('A buccal pit is not under heavy occlusal load.'),
  },
  {
    id: 'c1-12-lp', cls: 1, kind: 'pit', fdi: 12, title: 'Lingual pit caries, 12', surface: 'Palatal pit (cingulum-fossa junction)',
    lesion: { n: '+y', at: [0, 2.4], rs: 0.35, rd: 0.6, R: [0.7, 0.4, 0.6], dentinDepth: 0.15 },
    burDir: [0, 1, 0], approach: 'Palatal, bur perpendicular to the palatal surface',
    history: '16-year-old, a dark spot behind an upper front tooth.',
    findings: 'Deep, stained palatal pit (foramen caecum) on the lateral incisor; soft at the base.',
    materials: ANT_COMPOSITE('Amalgam is not offered here: on an anterior tooth it shows through and needs a larger, retentive preparation; composite is the material of choice.', false),
  },
  {
    id: 'c2-36-mo', cls: 2, kind: 'proximalPost', fdi: 36, title: 'Mesial caries, 36 (MO)', surface: 'Mesial, below the contact',
    lesion: { n: '-x', at: [0.1, 3.3], rs: 0.9, rd: 0.55, R: [0.45, 1.1, 0.9], dentinDepth: 0.25 },
    burDir: [0, 0, -1], approach: 'Occlusal, through the mesial marginal ridge',
    history: '22-year-old, sensitivity to sweets on the lower left.',
    findings: 'Mesial marginal ridge of 36 looks greyish; bitewing shows a mesial radiolucency into dentin just below the contact with 35.',
    materials: POST_BOTH(),
  },
  {
    id: 'c2-24-do', cls: 2, kind: 'proximalPost', fdi: 24, title: 'Distal caries, 24 (DO)', surface: 'Distal, below the contact',
    lesion: { n: '+x', at: [0.0, 4.0], rs: 0.85, rd: 0.5, R: [0.45, 1.0, 0.85], dentinDepth: 0.2 },
    burDir: [0, 0, -1], approach: 'Occlusal, through the distal marginal ridge',
    history: '28-year-old, food packing between upper left premolars.',
    findings: 'Bitewing: distal radiolucency of 24 into dentin below the contact with 25.',
    materials: POST_BOTH('On a maxillary premolar the patient may prefer composite for esthetics.'),
  },
  {
    id: 'c3-11-m', cls: 3, kind: 'proximalAnt', fdi: 11, title: 'Mesial caries, 11', surface: 'Mesial, below the contact',
    lesion: { n: '-x', at: [-0.4, 3.0], rs: 0.8, rd: 0.5, R: [0.45, 0.7, 0.65], dentinDepth: 0.1 },
    burDir: [0, 1, 0], approach: 'Palatal (lingual) approach, preserving the facial enamel',
    history: '30-year-old, notices a shadow between the upper front teeth.',
    findings: 'Transillumination shows a mesial shadow on 11 below the contact with 21; the incisal angle is sound.',
    materials: ANT_COMPOSITE('Amalgam is not used on a central incisor: it is unesthetic and needs retention grooves and a dovetail.'),
  },
  {
    id: 'c3-13-d', cls: 3, kind: 'proximalAnt', fdi: 13, title: 'Distal caries, 13', surface: 'Distal, below the contact',
    lesion: { n: '+x', at: [-0.4, 4.3], rs: 0.8, rd: 0.5, R: [0.6, 0.95, 1.0], dentinDepth: 0.25 },
    burDir: [0, 1, 0], approach: 'Palatal (lingual) approach',
    history: '45-year-old, high caries rate, poor access for moisture control.',
    findings: 'Distal cavitation on 13 below the contact with 14; the distal of the canine is barely visible from the front.',
    materials: {
      amalgam: { ok: true, allowed: true, why: 'Acceptable only in special situations such as the distal of a canine with poor moisture control; composite is still preferred.' },
      composite: { ok: true, allowed: true, why: 'Composite is preferred on anterior teeth: tooth-coloured, bonded and conservative.' },
    },
  },
  {
    id: 'c4-11-mi', cls: 4, kind: 'proximalAnt', fdi: 11, title: 'Mesio-incisal caries, 11', surface: 'Mesial, incisal angle undermined',
    lesion: { n: '-x', at: [-0.2, 7.5], rs: 0.9, rd: 0.6, R: [0.5, 0.8, 0.8], dentinDepth: 0.1, loss: { min: [2.9, -4, 8.4], max: [6, 4, 12] } },
    burDir: [-1, 0, 0], approach: 'From the proximal / incisal side, through the lost angle',
    history: '35-year-old, the corner of an upper front tooth chipped while eating.',
    findings: 'Large mesial caries on 11; the mesio-incisal angle is undermined and fractured.',
    materials: ANT_COMPOSITE('Amalgam cannot restore an incisal angle: no esthetics, and nothing to retain it at the edge.', false),
  },
  {
    id: 'c5-36-b', cls: 5, kind: 'cervical', fdi: 36, title: 'Cervical caries, 36 buccal', surface: 'Buccal, gingival third',
    lesion: { n: '-y', at: [0.6, 1.4], rs: 1.2, rd: 0.9, R: [1.8, 0.55, 0.75], dentinDepth: 0.2 },
    burDir: [0, -1, 0], approach: 'Buccal, bur perpendicular to the buccal surface',
    history: '55-year-old, gum recession, sensitivity on brushing.',
    findings: 'Soft, brown cervical lesion on the buccal of 36, just above the gingival margin.',
    materials: POST_BOTH('Glass ionomer is also a good choice here (fluoride release); this module compares amalgam and composite.'),
  },
  {
    id: 'c5-33-l', cls: 5, kind: 'cervical', fdi: 33, title: 'Cervical caries, 33 labial', surface: 'Labial, gingival third',
    lesion: { n: '-y', at: [0.2, 1.6], rs: 1.0, rd: 0.75, R: [1.5, 0.45, 0.7], dentinDepth: 0.15 },
    burDir: [0, -1, 0], approach: 'Labial, bur perpendicular to the labial surface',
    history: '40-year-old, a brown line near the gum on a lower canine.',
    findings: 'Shallow cavitated cervical lesion on the labial of 33.',
    materials: ANT_COMPOSITE('Amalgam is unesthetic on a canine labial surface; use composite (or glass ionomer).'),
  },
];

export function getCavityCase(id: string): CavityCase {
  return CAVITY_CASES.find((c) => c.id === id) ?? CAVITY_CASES[0];
}
