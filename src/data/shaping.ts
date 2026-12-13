/**
 * Cleaning and shaping: instruments, techniques and the numbers the shaping step grades against.
 * Every value carries its source. Values marked "our grading model" are teaching simplifications
 * and are listed in REVIEW.md for sign-off.
 */
import type { Cited } from '../core/types';
import { CLINICAL, ISO_SIZES } from './clinical';

/* ---------------- ISO size arithmetic ---------------- */

/** index of an ISO size in the standard series (-1 when not standard) */
export const isoIndex = (size: number) => ISO_SIZES.indexOf(size);
/** the ISO size `n` steps above (or below, n < 0) `size`, clamped to the series */
export function isoStep(size: number, n: number): number {
  const i = isoIndex(size);
  if (i < 0) return size;
  return ISO_SIZES[Math.max(0, Math.min(ISO_SIZES.length - 1, i + n))];
}
/** number of ISO steps from a to b (b > a gives a positive count) */
export const isoGap = (a: number, b: number) => isoIndex(b) - isoIndex(a);

/* ---------------- Hand files ---------------- */

export type HandKind = 'K' | 'H';

export const HAND_FILES: Record<HandKind, { label: string; how: Cited<string>; motions: ('watchWinding' | 'balancedForce' | 'filing' | 'reaming')[] }> = {
  K: {
    label: 'K-file',
    how: {
      v: 'Twisted square or triangular blank. Cuts in rotation and in filing; used with watch-winding, balanced force or quarter-turn-and-pull.',
      src: 'GROSSMAN', loc: 'Endodontic instruments: K-type files',
    },
    motions: ['watchWinding', 'balancedForce', 'filing', 'reaming'],
  },
  H: {
    label: 'H-file (Hedström)',
    how: {
      v: 'Machined from a round blank as stacked cones. Cuts only on the pull (filing) stroke. Never rotate an engaged H-file: it screws in and separates.',
      src: 'GROSSMAN', loc: 'Endodontic instruments: H-type files',
    },
    motions: ['filing'],
  },
};

export const MOTION_LABEL: Record<'watchWinding' | 'balancedForce' | 'filing' | 'reaming' | 'rotary', string> = {
  watchWinding: 'Watch-winding',
  balancedForce: 'Balanced force',
  filing: 'Push-pull filing',
  reaming: 'Reaming (full turns)',
  rotary: 'Continuous rotation',
};

/** hand files offered in the tray (ISO 3630-1 sizes; colours in clinical.ts ISO_COLOURS) */
export const HAND_TRAY_SIZES = [8, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 70, 80];

/* ---------------- Rotary NiTi (generic progressive-taper set) ---------------- */

export interface RotaryFile {
  id: string;
  label: string;
  /** tip diameter in hundredths of a mm (ISO-equivalent) */
  tip: number;
  /** apical taper used for drawing and for the prepared shape */
  taper: number;
  role: 'coronal' | 'shaping' | 'finishing';
  /** where it is meant to go */
  depth: 'coronal' | 'WL';
  ringHex: string;
}

/**
 * A generic progressive-taper rotary sequence (orifice shaper, two shaping files, three finishing files).
 * Brand-neutral on purpose; the dimensions follow the widely taught progressive-taper system
 * described in Cohen's rotary NiTi section. Confirm before naming a brand.
 */
export const ROTARY_SET: Cited<RotaryFile[]> = {
  v: [
    { id: 'SX', label: 'SX orifice shaper', tip: 19, taper: 0.04, role: 'coronal', depth: 'coronal', ringHex: '#c9ced6' },
    { id: 'S1', label: 'S1 shaping', tip: 17, taper: 0.02, role: 'shaping', depth: 'WL', ringHex: '#8a4fd1' },
    { id: 'S2', label: 'S2 shaping', tip: 20, taper: 0.04, role: 'shaping', depth: 'WL', ringHex: '#f4f4f2' },
    { id: 'F1', label: 'F1 finishing 20/.07', tip: 20, taper: 0.07, role: 'finishing', depth: 'WL', ringHex: '#f6d43a' },
    { id: 'F2', label: 'F2 finishing 25/.08', tip: 25, taper: 0.08, role: 'finishing', depth: 'WL', ringHex: '#e2403a' },
    { id: 'F3', label: 'F3 finishing 30/.09', tip: 30, taper: 0.09, role: 'finishing', depth: 'WL', ringHex: '#2f6ee0' },
  ],
  src: 'COHEN', loc: 'Cleaning and shaping: rotary NiTi instruments',
  note: 'Tip sizes and apical tapers are approximate (S1/S2 have progressive tapers along the blade). Our simplified order: glide path, SX coronally, then S1, S2, F1, F2 (F3) to WL.',
};
/** order of rotary files that go to WL; each must follow the previous one without skipping */
export const ROTARY_WL_ORDER = ['S1', 'S2', 'F1', 'F2', 'F3'];

/* ---------------- Technique numbers ---------------- */

export const SHAPING = {
  /** MAF = first binding file + 3 ISO sizes */
  mafAboveFirstBinding: CLINICAL.mafAboveFirstBinding,
  /** step-back increment: 1 mm, 0.5 mm in curved canals */
  stepBackIncrementMm: CLINICAL.stepBackIncrementMm,
  stepBackIncrementCurvedMm: { v: 0.5, src: 'GROSSMAN', loc: 'Step-back technique', note: 'Use 0.5 mm increments in curved canals.' } as Cited<number>,
  stepBackFiles: CLINICAL.stepBackFiles,
  /** a file "at WL" if it reaches within this many mm of WL */
  atWLToleranceMm: { v: 0.25, src: 'COHEN', note: 'Our grading band: a file within 0.25 mm of WL counts as at WL (half the curved-canal step-back increment, so a file stepped back 0.5 mm is not mistaken for a WL file).' } as Cited<number>,
  /** beyond WL tolerance before we call it over-instrumentation */
  overWLToleranceMm: CLINICAL.wlTolerance,
  glidePathMinSize: CLINICAL.glidePathMinSize,
  /** Schneider: straight ≤5°, moderate 10-20°, severe 25-70° */
  moderateCurveDeg: { v: 10, src: 'SCHNEIDER', note: 'Schneider (1971): straight ≤5°, moderate 10-20°, severe 25-70°. We treat ≥10° as curved for ledge risk.' } as Cited<number>,
  severeCurveDeg: { v: 25, src: 'SCHNEIDER', note: 'Severe curvature ≥25° (Schneider 1971).' } as Cited<number>,
  steelCurveLimitDeg: CLINICAL.steelCurveLimitDeg,
  /** stainless-steel files from this size are stiff enough to straighten a curve (zip / transport) */
  steelStiffFromSize: { v: 25, src: 'COHEN', loc: 'Iatrogenic events: canal transportation', note: 'Our grading model: steel files #25 and larger, rotated or not precurved in a curved canal, tend to straighten it (zip, elbow, transportation). Stiffness rises steeply with size.' } as Cited<number>,
  /** precurve steel files in curved canals */
  precurveSteel: { v: true, src: 'COHEN', loc: 'Negotiating curved canals', note: 'Precurve stainless-steel files to match the canal curvature.' } as Cited<boolean>,
  /** apical transportation beyond this is clinically significant */
  transportationSignificantMm: { v: 0.3, src: 'COHEN', loc: 'Canal transportation', note: 'Apical transportation >0.3 mm is associated with poorer seal and outcome (Wu et al. 2000, cited in Cohen). Our transportation estimate itself is a teaching model.' } as Cited<number>,
  /** our teaching model for transportation per stiff file per ISO step above #20, at the steel curve limit */
  transportPerStepMm: { v: 0.06, src: 'COHEN', note: 'Our grading model (not a textbook figure): each ISO step above #20 of an unprecurved, rotated steel file at WL adds ~0.06 mm transportation at 20° curvature, scaled linearly with angle.' } as Cited<number>,
  /** crown-down: the first file is large and works coronally */
  crownDownStartSize: { v: 35, src: 'GROSSMAN', loc: 'Crown-down pressureless technique', note: 'Classic crown-down pressureless: start coronally with a large file (#35) and work progressively smaller files deeper until WL is reached. Departments vary.' } as Cited<number>,
  /** effective taper limits used to summarise the prepared shape */
  effectiveTaperRange: { v: [0.02, 0.1] as [number, number], src: 'ISO3630', note: 'Summary taper written to the canal record is clamped to .02-.10 (our modelling choice).' } as Cited<[number, number]>,
  /** reference point 5 mm short of WL used to summarise the taper of the prepared canal */
  taperSampleShortMm: { v: 5, src: 'ISO3630', note: 'Our modelling choice: the effective taper is measured between WL and 5 mm short of WL.' } as Cited<number>,
  /** default file length when drawing instruments */
  fileLengthMm: { v: 25, src: 'ISO3630', note: 'Hand files come in 21, 25 and 31 mm; we draw 25 mm (31 mm for long canals).' } as Cited<number>,
  /** flute (blade) length D0-D16 */
  bladeLengthMm: { v: 16, src: 'ISO3630', note: 'Cutting blade 16 mm from D0 to D16.' } as Cited<number>,
} as const;

/** first file expected to bind at WL for a canal, derived from its MAF range (MAF = IAF + 3 sizes). */
export function expectedFirstBinding(mafRange: [number, number]): number {
  return Math.max(8, isoStep(mafRange[0], -SHAPING.mafAboveFirstBinding.v));
}
export const FIRST_BINDING_SOURCE: Cited<string> = {
  v: 'Initial apical file derived from the canal\'s MAF range minus three sizes',
  src: 'GROSSMAN', loc: 'Cleaning and shaping',
  note: 'Our model: the first binding file is set so that IAF + 3 sizes equals the low end of the canal\'s mafRange in teeth.ts.',
};
