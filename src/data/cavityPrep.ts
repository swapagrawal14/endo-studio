/**
 * Cavity preparation (G.V. Black Class I-V): every clinical number the cavity-prep module grades
 * against, each with its source. REVIEW.md lists each one for clinician sign-off.
 *
 * Sturdevant numbers are quoted from the amalgam and composite preparation chapters; section
 * names are given instead of page numbers because pages differ between editions.
 */
import type { Cited } from '../core/types';

export const CAVITY = {
  /* ---------------- Amalgam: depth ---------------- */
  amalgamPulpalIntoDentinMm: {
    v: [0.1, 0.2] as [number, number], src: 'STURDEVANT', loc: 'Class I amalgam: initial tooth preparation',
    note: 'Pulpal floor about 0.1-0.2 mm inside the DEJ (initial depth ~1.5-2 mm from the central fissure, judged by the 245 bur head length).',
  } as Cited<[number, number]>,
  amalgamInitialDepthMm: {
    v: [1.5, 2] as [number, number], src: 'STURDEVANT', loc: 'Class I amalgam: initial tooth preparation',
    note: 'Initial depth 1.5-2 mm measured at the central fissure; about half to two-thirds of the 245 bur head.',
  } as Cited<[number, number]>,
  amalgamDepthAcceptMm: {
    v: [0.05, 0.6] as [number, number], src: 'STURDEVANT',
    note: 'Our grading band around the textbook 0.1-0.2 mm: full marks from 0.05 to 0.6 mm into dentin, falling to zero 0.5 mm beyond either edge.',
  } as Cited<[number, number]>,
  amalgamAxialIntoDentinMm: {
    v: 0.5, src: 'STURDEVANT', loc: 'Class II amalgam: proximal box; Class III and V amalgam: axial depth',
    note: 'Axial wall about 0.5 mm inside the DEJ. Some texts give 0.2 mm for a Class II box when no caries extends deeper. Please confirm the figure your department teaches.',
  } as Cited<number>,
  amalgamRootAxialDepthMm: {
    v: 0.75, src: 'STURDEVANT', loc: 'Class V amalgam: axial depth',
    note: 'Where the margin is on root surface (cementum), axial depth about 0.75 mm total.',
  } as Cited<number>,
  axialAcceptMm: {
    v: [0.1, 0.9] as [number, number], src: 'STURDEVANT',
    note: 'MODELLED grading band for the axial wall: full marks from 0.1 to 0.9 mm into dentin (covers both the 0.2 mm and the 0.5 mm teaching), falling to zero 0.5 mm beyond.',
  } as Cited<[number, number]>,
  amalgamPitIntoDentinMm: {
    v: [0.1, 0.2] as [number, number], src: 'MARZOUK', loc: 'Class I: facial and lingual pit preparations',
    note: 'Facial / lingual pit: same pulpal depth rule as the occlusal Class I (just into dentin). Please confirm.',
  } as Cited<[number, number]>,
  amalgamMinThicknessMm: {
    v: 1.5, src: 'STURDEVANT', loc: 'Amalgam: resistance form',
    note: 'Amalgam needs ~1.5-2 mm bulk in occlusal areas to resist fracture (low edge strength).',
  } as Cited<number>,

  /* ---------------- Amalgam: outline ---------------- */
  isthmusIdealFractionICD: {
    v: 0.25, src: 'STURDEVANT', loc: 'Class I amalgam: outline form',
    note: 'Faciolingual isthmus as narrow as possible, ideally not wider than one-quarter of the intercuspal distance.',
  } as Cited<number>,
  isthmusLimitFractionICD: {
    v: 1 / 3, src: 'MARZOUK', loc: 'Class I cavity: outline form',
    note: 'Marzouk allows 1/4 to 1/3 of the intercuspal distance; wider than 1/3 weakens the cusps (graded as an error).',
  } as Cited<number>,
  isthmusMinMm: {
    v: 0.8, src: 'STURDEVANT', loc: 'Burs for tooth preparation',
    note: 'The narrowest practical isthmus is the head diameter of a No. 245 bur (0.8 mm).',
  } as Cited<number>,
  marginalRidgeMolarMm: {
    v: 1.6, src: 'STURDEVANT', loc: 'Class I amalgam: outline form (mesial and distal walls)',
    note: 'Leave about 1.6 mm of tooth between the preparation and the proximal surface of a molar.',
  } as Cited<number>,
  marginalRidgePremolarMm: {
    v: 1.2, src: 'STURDEVANT', loc: 'Class I amalgam: outline form (mesial and distal walls)',
    note: 'About 1.2 mm for premolars.',
  } as Cited<number>,
  cavosurfaceAmalgamDeg: {
    v: 90, src: 'STURDEVANT', loc: 'Amalgam: cavosurface margin',
    note: 'Butt joint (90°) margin: amalgam is brittle at thin edges, so no bevel on amalgam margins.',
  } as Cited<number>,

  /* ---------------- Class II: proximal box ---------------- */
  proximalClearanceMm: {
    v: [0.2, 0.5] as [number, number], src: 'STURDEVANT', loc: 'Class II amalgam: proximal box',
    note: 'Facial and lingual proximal walls just clear the contact with the adjacent tooth (0.2-0.5 mm).',
  } as Cited<[number, number]>,
  gingivalClearanceMm: {
    v: 0.5, src: 'STURDEVANT', loc: 'Class II amalgam: proximal box (gingival floor)',
    note: 'Gingival floor (seat) about 0.5 mm gingival to the contact, so the margin can be cleaned and the matrix fits.',
  } as Cited<number>,
  clearanceOverMm: {
    v: 1.2, src: 'STURDEVANT',
    note: 'Our threshold: a proximal wall more than 1.2 mm past the contact is graded as over-extended.',
  } as Cited<number>,

  /* ---------------- Composite ---------------- */
  compositeBevelClassIIIMm: {
    v: [0.5, 1] as [number, number], src: 'STURDEVANT', loc: 'Class III composite: bevel',
    note: 'Where the facial enamel margin is involved: 45° bevel 0.5-1 mm wide.',
  } as Cited<[number, number]>,
  compositeBevelClassIVMm: {
    v: [0.5, 2] as [number, number], src: 'STURDEVANT', loc: 'Class IV composite: bevel',
    note: 'Facial bevel 0.5-2 mm wide (wider where esthetics and retention need it).',
  } as Cited<[number, number]>,
  compositeBevelClassVMm: {
    v: [0.5, 1] as [number, number], src: 'STURDEVANT', loc: 'Class V composite: bevel',
    note: 'Bevel the enamel (incisal/occlusal) margin 0.5-1 mm; no bevel on a root-surface (cementum) margin.',
  } as Cited<[number, number]>,
  posteriorCompositeNoOcclusalBevel: {
    v: true, src: 'STURDEVANT', loc: 'Class I and II composite',
    note: 'Occlusal bevels are not indicated for posterior composites (thin composite at the margin chips under load).',
  } as Cited<boolean>,
  compositeUnderminedEnamelOk: {
    v: true, src: 'STURDEVANT', loc: 'Composite: conservative preparation',
    note: 'Composite is bonded, so undermined enamel may be retained where it is not under occlusal stress; amalgam needs it removed.',
  } as Cited<boolean>,
  compositeConservative: {
    v: 'Outline set by the extent of the caries; no extension for prevention', src: 'STURDEVANT', loc: 'Composite: tooth preparation',
  } as Cited<string>,

  /* ---------------- Pulp protection & caries ---------------- */
  rdtSafeMm: {
    v: 0.5, src: 'MURRAY',
    note: 'Below ~0.5 mm remaining dentin thickness, pulp injury rises sharply; graded as a high-risk preparation.',
  } as Cited<number>,
  rdtNoLinerMm: {
    v: 2, src: 'STURDEVANT', loc: 'Pulp protection',
    note: 'About 2 mm of remaining dentin protects the pulp without a liner or base.',
  } as Cited<number>,
  cariesCompleteRemoval: {
    v: 'Remove all soft (infected) carious dentin from the walls and the DEJ', src: 'STURDEVANT', loc: 'Final tooth preparation: removal of remaining caries',
    note: 'Near the pulp, selective removal leaving firm affected dentin is acceptable; this simulator grades removal of the soft carious dentin it shows.',
  } as Cited<string>,
  unsupportedEnamelAmalgam: {
    v: 'No unsupported enamel at amalgam margins', src: 'STURDEVANT', loc: 'Amalgam: resistance form',
    note: 'Enamel rods without dentin support fracture under load and leave a ditched margin.',
  } as Cited<string>,

  /* ---------------- Burs ---------------- */
  bur245: { v: { diameter: 0.8, length: 3 }, src: 'STURDEVANT', loc: 'Burs for tooth preparation', note: 'No. 245 carbide: pear-shaped, 0.8 mm head diameter, 3 mm head length.' } as Cited<{ diameter: number; length: number }>,
  bur330: { v: { diameter: 0.8, length: 1.5 }, src: 'STURDEVANT', loc: 'Burs for tooth preparation', note: 'No. 330 carbide: small pear, 0.8 mm diameter, 1.5 mm length; for conservative preparations.' } as Cited<{ diameter: number; length: number }>,
  burRound2: { v: 1.0, src: 'STURDEVANT', loc: 'Burs for tooth preparation', note: 'Round bur / round diamond ~1 mm head for small, caries-driven composite openings.' } as Cited<number>,
  burRound4: { v: 1.4, src: 'STURDEVANT', loc: 'Removal of remaining caries', note: 'No. 4 round carbide (1.4 mm) at low speed to excavate soft carious dentin.' } as Cited<number>,

  /* ---------------- Walls ---------------- */
  amalgamWallConvergence: {
    v: 'Facial and lingual walls converge occlusally', src: 'STURDEVANT', loc: 'Class I amalgam: primary retention form',
    note: 'A pear bur (245 / 330) held parallel to the long axis leaves facial and lingual walls that converge slightly occlusally; Class V and pit walls run perpendicular to the surface, with retention from grooves.',
  } as Cited<string>,
  amalgamWallConvergenceDeg: {
    v: [1, 8] as [number, number], src: 'STURDEVANT',
    note: 'MODELLED band: full marks for 1-8° of occlusal convergence per wall, falling to zero 4° beyond either edge. The text says "slight"; it gives no number.',
  } as Cited<[number, number]>,
  amalgamPerpWallDeg: {
    v: [-5, 5] as [number, number], src: 'STURDEVANT', loc: 'Class V amalgam: outline and walls',
    note: 'MODELLED band for pit and Class V amalgam walls, measured against the bur axis: walls run perpendicular to the external surface (about 0°); more than 5° either way loses marks, to zero 5° further.',
  } as Cited<[number, number]>,
  pearBurTaperDeg: {
    v: 3, src: 'STURDEVANT', loc: 'Burs for tooth preparation',
    note: 'MODELLED: the sides of the 245 / 330 head converge toward the shank; we use 3° per side.',
  } as Cited<number>,
  compositeWallsNotGraded: {
    v: true, src: 'STURDEVANT', loc: 'Composite: tooth preparation',
    note: 'A bonded composite needs no convergent walls or retention grooves for a small lesion, so wall angles are shown but not graded for composite.',
  } as Cited<boolean>,

  /* ---------------- Simulator model (our choices, not textbook values) ---------------- */
  burSinkHighSpeedMmS: { v: 1.2, src: 'STURDEVANT', note: 'MODELLED: how fast a high-speed bur sinks while held still (mm/s).' } as Cited<number>,
  burSinkLowSpeedMmS: { v: 0.6, src: 'STURDEVANT', note: 'MODELLED: low-speed round bur sink rate (mm/s).' } as Cited<number>,
  cariesLeftToleranceMm3: { v: 0.05, src: 'STURDEVANT', note: 'MODELLED: up to 0.05 mm³ of soft carious dentin left counts as fully excavated (one voxel is 0.0156 mm³).' } as Cited<number>,
  rdtModerateMm: { v: 1, src: 'MURRAY', note: 'MODELLED display band: 0.5-1 mm RDT shown as moderate risk (liner advised); not graded.' } as Cited<number>,

  /* ---------------- Grading tolerances (our choices, not textbook values) ---------------- */
  outlineToleranceMm: { v: 0.35, src: 'STURDEVANT', note: 'Our tolerance: cutting within 0.35 mm outside the ideal outline is not counted as over-extension.' } as Cited<number>,
  neighbourDamageMm3: { v: 0.02, src: 'STURDEVANT', loc: 'Class II: protecting the adjacent tooth', note: 'Our threshold: any measurable cut (> 0.02 mm³) into the adjacent tooth is graded as iatrogenic damage.' } as Cited<number>,
  unsupportedEnamelMm2: { v: 0.4, src: 'STURDEVANT', note: 'Our threshold: more than ~0.4 mm² of enamel margin without dentin support is flagged.' } as Cited<number>,
} as const;

export type CavityClass = 1 | 2 | 3 | 4 | 5;
export type Material = 'amalgam' | 'composite';

export const CLASS_INFO: Record<CavityClass, { roman: string; title: string; where: string }> = {
  1: { roman: 'I', title: 'Class I', where: 'Pits and fissures: occlusal surfaces of premolars and molars, the facial and lingual pits of molars, and the lingual pits of maxillary incisors.' },
  2: { roman: 'II', title: 'Class II', where: 'Proximal surfaces of premolars and molars.' },
  3: { roman: 'III', title: 'Class III', where: 'Proximal surfaces of incisors and canines, not involving the incisal angle.' },
  4: { roman: 'IV', title: 'Class IV', where: 'Proximal surfaces of incisors and canines, involving the incisal angle.' },
  5: { roman: 'V', title: 'Class V', where: 'Gingival third of the facial or lingual surface of any tooth.' },
};
export const BLACK_SRC: Cited<string> = { v: "G.V. Black's classification of cavities", src: 'STURDEVANT', loc: 'Classification of tooth preparations' };
