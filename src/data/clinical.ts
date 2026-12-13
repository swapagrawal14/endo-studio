/**
 * Every clinical number Endo Studio grades against lives here, each with its source.
 * Edit a value here and the whole app (UI text, grading, tests) follows.
 * REVIEW.md lists each one for clinician sign-off.
 */
import type { Cited } from '../core/types';

export const CLINICAL = {
  /* ---------------- Working length ---------------- */
  wlShortOfRadiographicApex: {
    v: [0.5, 1.0] as [number, number], src: 'GROSSMAN', loc: 'Working length determination',
    note: 'Working length 0.5-1 mm short of the radiographic apex (apical constriction region).',
  } as Cited<[number, number]>,
  foramenFromApex: { v: 0.5, src: 'KUTTLER', note: 'Mean distance of the major foramen from the anatomic apex ~0.5 mm (modelled).' } as Cited<number>,
  apexLocatorTarget: { v: 0.5, src: 'COHEN', loc: 'Electronic apex locators', note: 'Read to the 0.5 mark / "APEX" then withdraw to the constriction; our reading is distance to the foramen.' } as Cited<number>,
  wlTolerance: { v: 0.5, src: 'COHEN', note: 'Grading band: within ±0.5 mm of the target zone counts as acceptable (our grading choice).' } as Cited<number>,

  /* ---------------- Access ---------------- */
  chamberFloorAtCEJ: { v: true, src: 'KRASNER', note: 'Law of the CEJ: the chamber floor is at the level of the CEJ.' } as Cited<boolean>,
  floorGougeLimitMm: { v: 0.5, src: 'COHEN', loc: 'Access cavity errors', note: 'Any visible gouging of the floor is an error; >0.5 mm is graded as a gouge (our threshold).' } as Cited<number>,
  remainingFurcationDentinMm: { v: 1.0, src: 'COHEN', note: 'Less than ~1 mm between floor and furcation surface graded as near-perforation (our threshold).' } as Cited<number>,
  tempSealMinMm: { v: 3.5, src: 'GROSSMAN', loc: 'Temporary restorations', note: 'At least 3.5-4 mm of temporary material (e.g. Cavit) for a reliable seal.' } as Cited<number>,

  /* ---------------- Negotiation & shaping ---------------- */
  scoutFileSizes: { v: [8, 10, 15] as number[], src: 'COHEN', loc: 'Cleaning and shaping: glide path', note: 'Small stainless-steel K-files (#08-#10, then #15) for scouting and glide path.' } as Cited<number[]>,
  glidePathMinSize: { v: 15, src: 'COHEN', loc: 'Glide path', note: 'A reproducible glide path to at least #15 before rotary NiTi.' } as Cited<number>,
  isoTaper: { v: 0.02, src: 'ISO3630', note: 'Standard hand files: 0.02 mm/mm taper, D16 = D0 + 0.32 mm.' } as Cited<number>,
  mafAboveFirstBinding: { v: 3, src: 'GROSSMAN', loc: 'Cleaning and shaping', note: 'Enlarge the apical portion at least three sizes larger than the first file that binds.' } as Cited<number>,
  stepBackIncrementMm: { v: 1.0, src: 'GROSSMAN', loc: 'Step-back technique', note: 'Each larger file 1 mm shorter than the previous (or 0.5 mm in curved canals).' } as Cited<number>,
  stepBackFiles: { v: 3, src: 'GROSSMAN', note: 'Usually 3-4 files stepped back after the MAF.' } as Cited<number>,
  recapitulateWith: { v: 'MAF or a smaller file to WL with irrigation', src: 'GROSSMAN' } as Cited<string>,
  steelCurveLimitDeg: { v: 20, src: 'SCHNEIDER', note: 'Moderate curvature 10-25°, severe >25° (Schneider). Above ~20° large stiff steel files tend to ledge/zip (our grading threshold).' } as Cited<number>,
  sizeJumpForLedge: { v: 1, src: 'COHEN', note: 'Skipping an ISO size at WL in a curved canal raises ledge risk (graded).' } as Cited<number>,

  /* ---------------- Irrigation ---------------- */
  naoclConc: { v: [0.5, 5.25] as [number, number], src: 'GROSSMAN', loc: 'Irrigants', note: '0.5-5.25%; 2.5-5.25% common in practice.' } as Cited<[number, number]>,
  edtaConc: { v: 17, src: 'COHEN', loc: 'Irrigation: chelators', note: '17% EDTA for about 1 minute to remove the smear layer.' } as Cited<number>,
  edtaMinutes: { v: 1, src: 'COHEN' } as Cited<number>,
  chxConc: { v: 2, src: 'COHEN', note: '2% chlorhexidine as a final rinse (optional). Never mix directly with NaOCl: rinse with saline/water first to avoid the brown precipitate (para-chloroaniline).' } as Cited<number>,
  needleShortOfWL: { v: [1, 2] as [number, number], src: 'COHEN', loc: 'Irrigation safety', note: 'Needle 1-2 mm short of WL, loose in the canal, gentle pressure.' } as Cited<[number, number]>,
  needle30GOuterMm: { v: 0.31, src: 'ISO3630', note: '30-gauge needle outer diameter ~0.31 mm (ISO 9626 needle tubing).' } as Cited<number>,
  minNaoclMlPerCanal: { v: 2, src: 'COHEN', note: 'Copious irrigation between every file; we grade ≥ 2 ml per canal between files and ≥ 5 ml total per canal (our threshold).' } as Cited<number>,

  /* ---------------- Obturation ---------------- */
  spreaderShortOfWL: { v: [1, 2] as [number, number], src: 'GROSSMAN', loc: 'Lateral condensation', note: 'The spreader should reach within 1-2 mm of WL alongside the master cone.' } as Cited<[number, number]>,
  downpackShortOfWL: { v: [4, 5] as [number, number], src: 'COHEN', loc: 'Warm vertical compaction / continuous wave', note: 'Down-pack plugger to within ~4-5 mm of WL. Please confirm the figure your department teaches.' } as Cited<[number, number]>,
  masterConeTugBack: { v: 'Cone fits to WL (or within 0.5 mm) with tug-back', src: 'GROSSMAN', loc: 'Master cone selection' } as Cited<string>,
  acceptableObturationShortMm: { v: [0, 2] as [number, number], src: 'GROSSMAN', note: 'Filling 0-2 mm short of the radiographic apex is acceptable; >2 mm short = underfill, past the apex = overfill.' } as Cited<[number, number]>,

  /* ---------------- Restoration ---------------- */
  posteriorCuspalCoverage: { v: true, src: 'COHEN', loc: 'Restoration of the endodontically treated tooth', note: 'Posterior endodontically treated teeth benefit from cuspal coverage (onlay/crown).' } as Cited<boolean>,
  orificeBarrierMm: { v: [2, 3] as [number, number], src: 'COHEN', note: '2-3 mm intra-orifice barrier (e.g. glass ionomer / resin) improves the coronal seal.' } as Cited<[number, number]>,
  postOnlyIfNeeded: { v: true, src: 'COHEN', note: 'A post is for retaining a core when coronal structure is insufficient; it does not strengthen the tooth.' } as Cited<boolean>,
} as const;

/** ISO 3630-1 colour code for hand files, by size. */
export const ISO_COLOURS: Record<number, { name: string; hex: string }> = {
  6: { name: 'pink', hex: '#f39ac2' },
  8: { name: 'grey', hex: '#9ea3a8' },
  10: { name: 'purple', hex: '#8a4fd1' },
  15: { name: 'white', hex: '#f4f4f2' },
  20: { name: 'yellow', hex: '#f6d43a' },
  25: { name: 'red', hex: '#e2403a' },
  30: { name: 'blue', hex: '#2f6ee0' },
  35: { name: 'green', hex: '#2fa557' },
  40: { name: 'black', hex: '#222222' },
  45: { name: 'white', hex: '#f4f4f2' },
  50: { name: 'yellow', hex: '#f6d43a' },
  55: { name: 'red', hex: '#e2403a' },
  60: { name: 'blue', hex: '#2f6ee0' },
  70: { name: 'green', hex: '#2fa557' },
  80: { name: 'black', hex: '#222222' },
};
export const ISO_SIZES = [6, 8, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 70, 80];

/** Rubber dam clamps offered in the isolation step. */
export const CLAMPS = [
  { id: 'W8A', label: 'W8A (wingless molar)', fits: ['firstMolar', 'secondMolar', 'thirdMolar'], note: 'Molar clamp with retentive, gingivally inclined jaws.' },
  { id: '7', label: '#7 (winged mandibular molar)', fits: ['firstMolar', 'secondMolar', 'thirdMolar'], note: 'Universal mandibular molar clamp.' },
  { id: '2A', label: '#2A (premolar)', fits: ['firstPremolar', 'secondPremolar'], note: 'Premolar clamp.' },
  { id: '9', label: '#9 (butterfly, anterior)', fits: ['centralIncisor', 'lateralIncisor', 'canine'], note: 'Double-bowed anterior clamp for incisors and canines.' },
] as const;
export const CLAMP_SOURCE: Cited<string> = { v: 'Clamp selection by tooth type', src: 'RUBBERDAM', note: 'Clamp numbers follow the common Ivory/Hygenic series; please confirm your kit numbering.' };
