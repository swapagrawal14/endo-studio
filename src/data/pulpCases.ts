/**
 * Case histories for the pulp-therapy and MTA modules. Indications follow the AAPD pulp therapy
 * guideline, McDonald & Avery, the AAE position statement on vital pulp therapy and the AAE
 * regenerative-procedure considerations. Patient details are invented teaching cases.
 */
import type { SourceId } from './citations';

export type ProcKind =
  | 'ipc' | 'dpc'
  | 'pulpotomyPrimary' | 'pulpotomyCvek' | 'pulpotomyFull'
  | 'pulpectomyPrimary'
  | 'apexification' | 'perforation' | 'regen';

/** AAPD guideline wording (Pulp therapy for primary and immature permanent teeth). */
export const PROC_LABELS: Record<ProcKind, string> = {
  ipc: 'Indirect pulp treatment (indirect pulp cap)',
  dpc: 'Direct pulp cap',
  pulpotomyPrimary: 'Pulpotomy (primary tooth)',
  pulpotomyCvek: 'Partial pulpotomy for traumatic exposure (Cvek pulpotomy)',
  pulpotomyFull: 'Complete pulpotomy (apexogenesis)',
  pulpectomyPrimary: 'Pulpectomy (primary tooth)',
  apexification: 'Apexification (root end closure) with an MTA apical barrier',
  perforation: 'Perforation repair with MTA',
  regen: 'Regenerative endodontics (revascularization)',
};

/** Pulpal diagnosis in the terms the AAPD guideline uses for case selection. */
export type PulpDx = 'normal' | 'reversible' | 'irreversible' | 'necrosis';
export const DX_LABELS: Record<PulpDx, string> = {
  normal: 'Normal pulp',
  reversible: 'Reversible pulpitis',
  irreversible: 'Irreversible pulpitis',
  necrosis: 'Pulp necrosis',
};

export interface PulpCase {
  id: string;
  module: 'pulp-therapy' | 'mta';
  title: string;
  /** key into the TEETH table (primary FDI, or 1011/1021/1036 for immature teeth) */
  tooth: number;
  age: number;
  complaint: string;
  hpi: string;
  tests: { label: string; value: string }[];
  /** radiograph findings */
  xray: { caries: 'none' | 'deep' | 'exposure'; lesionMm: number; furcal: boolean; fracture: boolean; perforation: boolean; resorptionFrac: number; restoration: 'none' | 'amalgam' | 'composite' };
  /** minutes of pellet pressure the bleeding needs to stop (simulation); 99 = will not stop */
  bleedMin: number;
  /** exposure diameter seen in the prep step (mm), 0 = none */
  exposureMm: number;
  answer: ProcKind;
  /** pulpal diagnosis, with partial credit for a defensible neighbour */
  dx: PulpDx;
  dxPartial?: Partial<Record<PulpDx, number>>;
  /** procedures offered in the case step, with partial credit for defensible alternatives */
  offered: ProcKind[];
  partial?: Partial<Record<ProcKind, number>>;
  /** the final restoration will need a post (rules out regeneration; drives the restoration step) */
  needsPost?: boolean;
  /** what to do if bleeding will not stop */
  escalateTo?: ProcKind | 'extraction';
  teaching: string;
  src: SourceId;
}

export const PULP_CASES: PulpCase[] = [
  {
    id: 'ipc-36', module: 'pulp-therapy', title: 'Deep caries, no exposure', tooth: 36, age: 19,
    complaint: 'Food lodges in my lower left back tooth and it is sensitive to cold.',
    hpi: 'Short, sharp sensitivity to cold that settles within seconds. No spontaneous or night pain.',
    tests: [{ label: 'Cold test', value: 'Brief, not lingering' }, { label: 'EPT', value: 'Responds' }, { label: 'Percussion', value: 'Not tender' }, { label: 'IOPA', value: 'Deep caries close to the mesial horn, normal PDL' }],
    xray: { caries: 'deep', lesionMm: 0, furcal: false, fracture: false, perforation: false, resorptionFrac: 0, restoration: 'none' },
    bleedMin: 0, exposureMm: 0, dx: 'reversible', answer: 'ipc', offered: ['ipc', 'dpc', 'pulpotomyFull'], partial: { dpc: 0.2 },
    teaching: 'Reversible pulpitis with deep caries and no exposure: selective caries removal and indirect pulp capping preserves the pulp. Never expose the pulp on purpose.',
    src: 'AAPD',
  },
  {
    id: 'dpc-46', module: 'pulp-therapy', title: 'Pinpoint exposure during prep', tooth: 46, age: 24,
    complaint: 'Routine filling, no pain.',
    hpi: 'Asymptomatic tooth. During a Class I preparation under rubber dam a pinpoint mechanical exposure occurred in sound dentin.',
    tests: [{ label: 'Cold test (pre-op)', value: 'Normal, brief' }, { label: 'Percussion', value: 'Not tender' }, { label: 'Exposure', value: '≈ 0.5 mm, bright red bleeding, clean field' }],
    xray: { caries: 'deep', lesionMm: 0, furcal: false, fracture: false, perforation: false, resorptionFrac: 0, restoration: 'none' },
    bleedMin: 2, exposureMm: 0.5, dx: 'normal', answer: 'dpc', offered: ['dpc', 'ipc', 'pulpotomyCvek', 'pulpotomyFull'], partial: { pulpotomyCvek: 0.5 },
    escalateTo: 'pulpotomyCvek',
    teaching: 'A small, clean mechanical exposure in a healthy, asymptomatic pulp under isolation is the classic direct pulp cap. MTA or a calcium silicate outperforms Ca(OH)2.',
    src: 'GROSSMAN',
  },
  {
    id: 'pp-85', module: 'pulp-therapy', title: 'Carious exposure, primary molar', tooth: 85, age: 6,
    complaint: 'My daughter says her tooth hurts when she eats sweets.',
    hpi: 'Pain on eating sweets and cold, goes away quickly. No night pain, no swelling.',
    tests: [{ label: 'Mobility', value: 'Physiological' }, { label: 'Soft tissue', value: 'No sinus, no swelling' }, { label: 'Percussion', value: 'Not tender' }, { label: 'IOPA', value: 'Deep caries into the pulp, no furcal radiolucency, successor bud present' }],
    xray: { caries: 'exposure', lesionMm: 0, furcal: false, fracture: false, perforation: false, resorptionFrac: 0, restoration: 'none' },
    bleedMin: 3, exposureMm: 1.5, dx: 'reversible', answer: 'pulpotomyPrimary', offered: ['pulpotomyPrimary', 'dpc', 'pulpectomyPrimary', 'ipc'], partial: { pulpectomyPrimary: 0.3 },
    escalateTo: 'pulpectomyPrimary',
    teaching: 'A carious exposure in a primary molar with no signs of irreversible pulpitis is treated by pulpotomy, not a direct cap. Restore with a stainless steel crown.',
    src: 'AAPD',
  },
  {
    id: 'pp-74-bleed', module: 'pulp-therapy', title: 'Pulpotomy that keeps bleeding', tooth: 74, age: 5,
    complaint: 'Pain while eating on the left side.',
    hpi: 'Food-provoked pain for two weeks. Mother is unsure about night pain. No swelling.',
    tests: [{ label: 'Mobility', value: 'Physiological' }, { label: 'Soft tissue', value: 'Normal' }, { label: 'Percussion', value: 'Not tender' }, { label: 'IOPA', value: 'Deep caries into the pulp, no furcal radiolucency' }],
    xray: { caries: 'exposure', lesionMm: 0, furcal: false, fracture: false, perforation: false, resorptionFrac: 0.1, restoration: 'none' },
    bleedMin: 99, exposureMm: 1.8, dx: 'reversible', dxPartial: { irreversible: 0.5 }, answer: 'pulpotomyPrimary', offered: ['pulpotomyPrimary', 'pulpectomyPrimary', 'dpc'], partial: { pulpectomyPrimary: 0.5 },
    escalateTo: 'pulpectomyPrimary',
    teaching: 'Pulpotomy is the right start, but haemostasis is the diagnostic test of the radicular pulp. Bleeding that does not stop in time means the inflammation extends into the canals: convert to pulpectomy.',
    src: 'MCDONALD',
  },
  {
    id: 'cvek-11', module: 'pulp-therapy', title: 'Complicated crown fracture, 8 y', tooth: 1011, age: 8,
    complaint: 'He fell off his cycle this morning and broke his front tooth.',
    hpi: 'Seen 6 hours after the fall. Sensitive to air. No other injuries, no mobility.',
    tests: [{ label: 'Exposure', value: '≈ 1.5 mm, red, bleeding' }, { label: 'Mobility', value: 'None' }, { label: 'Percussion', value: 'Mild tenderness' }, { label: 'IOPA', value: 'Immature root (open apex), no root fracture' }],
    xray: { caries: 'none', lesionMm: 0, furcal: false, fracture: true, perforation: false, resorptionFrac: 0, restoration: 'none' },
    bleedMin: 3, exposureMm: 1.5, dx: 'normal', dxPartial: { reversible: 0.5 }, answer: 'pulpotomyCvek', offered: ['pulpotomyCvek', 'dpc', 'pulpotomyFull', 'apexification'], partial: { dpc: 0.5, pulpotomyFull: 0.5 },
    escalateTo: 'pulpotomyFull',
    teaching: 'Traumatic exposure of a vital immature incisor: partial (Cvek) pulpotomy keeps the cell-rich coronal pulp and lets the root keep forming (apexogenesis).',
    src: 'CVEK',
  },
  {
    id: 'full-36', module: 'pulp-therapy', title: 'Young molar, carious exposure', tooth: 1036, age: 8,
    complaint: 'Pain in the lower left back tooth while eating.',
    hpi: 'Food-provoked pain, no swelling. Partial pulpotomy was attempted but the wound kept bleeding.',
    tests: [{ label: 'Cold test', value: 'Responds, slightly lingering' }, { label: 'Percussion', value: 'Not tender' }, { label: 'IOPA', value: 'Deep caries into the pulp, roots still forming, normal PDL' }],
    xray: { caries: 'exposure', lesionMm: 0, furcal: false, fracture: false, perforation: false, resorptionFrac: 0, restoration: 'none' },
    bleedMin: 4, exposureMm: 2.5, dx: 'reversible', answer: 'pulpotomyFull', offered: ['pulpotomyFull', 'pulpotomyCvek', 'dpc', 'regen'], partial: { pulpotomyCvek: 0.4 },
    escalateTo: 'apexification',
    teaching: 'In an immature molar, a full (cervical) pulpotomy with a calcium silicate keeps the radicular pulp alive so the roots can mature, instead of committing an immature tooth to RCT.',
    src: 'AAE_VPT',
  },
  {
    id: 'pe-84', module: 'pulp-therapy', title: 'Night pain and gum boil, primary molar', tooth: 84, age: 5,
    complaint: 'He cries at night with tooth pain, and there is a pimple on his gum.',
    hpi: 'Spontaneous night pain last week, now a small sinus tract buccal to the tooth. Tooth is restorable.',
    tests: [{ label: 'Soft tissue', value: 'Sinus tract buccally' }, { label: 'Mobility', value: 'Slight' }, { label: 'Percussion', value: 'Tender' }, { label: 'IOPA', value: 'Small furcal radiolucency, roots < 1/3 resorbed, successor crypt intact' }],
    xray: { caries: 'exposure', lesionMm: 2.5, furcal: true, fracture: false, perforation: false, resorptionFrac: 0.15, restoration: 'none' },
    bleedMin: 2, exposureMm: 2, dx: 'necrosis', dxPartial: { irreversible: 0.6 }, answer: 'pulpectomyPrimary', offered: ['pulpectomyPrimary', 'pulpotomyPrimary', 'dpc'], partial: {},
    escalateTo: 'extraction',
    teaching: 'Spontaneous pain and a sinus tract mean irreversible pulpitis / necrosis: pulpotomy is contraindicated. A restorable primary molar with less than a third of root resorption can have a pulpectomy with a resorbable paste.',
    src: 'AAPD',
  },
  /* ---------------- MTA module ---------------- */
  {
    id: 'apex-11', module: 'pulp-therapy', title: 'Necrotic immature incisor, needs a post', tooth: 1011, age: 9, needsPost: true,
    complaint: 'My son\u2019s front tooth has turned dark and there is a swelling above it.',
    hpi: 'Fell a year ago; the crown fractured to the gingiva and will need a post-retained crown. Grey discoloration, sinus tract labially.',
    tests: [{ label: 'Cold / EPT', value: 'No response' }, { label: 'Percussion', value: 'Slightly tender' }, { label: 'IOPA', value: 'Wide canal, open divergent apex, periapical radiolucency' }],
    xray: { caries: 'none', lesionMm: 4, furcal: false, fracture: false, perforation: false, resorptionFrac: 0, restoration: 'none' },
    bleedMin: 1, exposureMm: 0, dx: 'necrosis', answer: 'apexification', offered: ['apexification', 'regen', 'pulpotomyCvek'], partial: { regen: 0.3 },
    teaching: 'Necrotic immature tooth that will need a post and core: regeneration is not indicated (AAE case selection), so place an apical MTA barrier (single-visit apexification) instead of months of Ca(OH)2.',
    src: 'COHEN',
  },
  {
    id: 'perf-36', module: 'mta', title: 'Furcal perforation during access', tooth: 36, age: 34,
    complaint: 'Root canal in progress.',
    hpi: 'While searching for the distal canal, the bur went through the chamber floor. Sudden bleeding in the centre of the floor; patient felt a sharp sensation. Noticed immediately.',
    tests: [{ label: 'Apex locator', value: 'Reads "apex" at the floor' }, { label: 'Paper point', value: 'Bright blood at the floor' }, { label: 'Perforation', value: '≈ 1.5 mm, furcal, fresh' }],
    xray: { caries: 'none', lesionMm: 0, furcal: false, fracture: false, perforation: true, resorptionFrac: 0, restoration: 'none' },
    bleedMin: 3, exposureMm: 1.5, dx: 'normal', answer: 'perforation', offered: ['perforation', 'apexification', 'regen'], partial: {},
    teaching: 'A fresh furcal perforation: repair it the same day with MTA over a resorbable matrix, keeping the canal orifices protected. Time, size and location decide the prognosis.',
    src: 'COHEN',
  },
  {
    id: 'regen-21', module: 'mta', title: 'Necrotic immature incisor, 8 y', tooth: 1021, age: 8,
    complaint: 'Her front tooth has a pimple on the gum.',
    hpi: 'Trauma 6 months ago, crown intact apart from an enamel-dentin chip. Sinus tract labially. Parent and child keen and reliable.',
    tests: [{ label: 'Cold / EPT', value: 'No response' }, { label: 'Percussion', value: 'Not tender' }, { label: 'IOPA', value: 'Thin walls, open apex, periapical radiolucency' }, { label: 'Allergies', value: 'None known' }],
    xray: { caries: 'none', lesionMm: 3.5, furcal: false, fracture: false, perforation: false, resorptionFrac: 0, restoration: 'composite' },
    bleedMin: 1, exposureMm: 0, dx: 'necrosis', answer: 'regen', offered: ['regen', 'apexification', 'pulpotomyFull'], partial: { apexification: 0.5 },
    teaching: 'Necrotic immature tooth, no post needed, compliant family: regenerative endodontics can give continued root development (length and wall thickness), which apexification cannot.',
    src: 'AAE_REGEN',
  },
];

export function casesFor(moduleId: string): PulpCase[] {
  return PULP_CASES.filter((c) => c.module === moduleId);
}
export function getPulpCase(id: string): PulpCase {
  return PULP_CASES.find((c) => c.id === id) ?? PULP_CASES[0];
}
