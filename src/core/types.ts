/**
 * Shared types for Endo Studio.
 *
 * Every procedure module, step folder, renderer and grader imports its types
 * from here. Keep this file the single source of truth for cross-folder shapes.
 * Step-private types stay inside the step folder.
 */
import type { ComponentType } from 'react';
import type { SourceId } from '../data/citations';

/* ------------------------------------------------------------------ */
/* Citations                                                           */
/* ------------------------------------------------------------------ */

/** A clinical or anatomical value together with where it came from. */
export interface Cited<T> {
  v: T;
  src: SourceId;
  /** Chapter / table / section hint. Page numbers differ by edition, so we cite sections. */
  loc?: string;
  /** Anything a reviewer should know (range, edition differences, our simplification). */
  note?: string;
}

/* ------------------------------------------------------------------ */
/* Anatomy                                                             */
/* ------------------------------------------------------------------ */

export type Arch = 'maxillary' | 'mandibular';
export type ToothClass =
  | 'centralIncisor'
  | 'lateralIncisor'
  | 'canine'
  | 'firstPremolar'
  | 'secondPremolar'
  | 'firstMolar'
  | 'secondMolar'
  | 'thirdMolar';

/** Tooth-local frame, millimetres. Origin = centre of the CEJ. +z = occlusal/incisal,
 *  +x = mesial, +y = buccal/labial. Roots run to negative z. */
export type V3 = [number, number, number];
export type V2 = [number, number];

export interface CrownDims {
  /** cervical line (CEJ) to cusp tip / incisal edge */
  length: number;
  mdCrown: number;
  mdCervix: number;
  blCrown: number;
  blCervix: number;
}

export interface RootSpec {
  id: string; // 'MB' | 'DB' | 'P' | 'M' | 'D' | 'B' | 'single' ...
  label: string;
  /** centre of the root where it leaves the trunk (x,y) at z = start */
  start: V3;
  /** anatomic apex */
  apex: V3;
  /** half-widths at the start of the free root: [mesiodistal, buccolingual] */
  halfWidth: V2;
  /** apical-third curvature: lateral deflection (mm, tooth-local x,y) added at the apex */
  curve?: V2;
}

export interface CanalSpec {
  id: string; // 'MB1' | 'MB2' | 'DB' | 'P' | 'MB' | 'ML' | 'D' | 'MM' | 'DL' | 'DB' | 'B' | 'L' | 'C' ...
  label: string;
  rootId: string;
  /** orifice on the chamber floor */
  orifice: V3;
  /** control points from orifice to apical terminus (last point = foramen) */
  path: V3[];
  /** radius at orifice and at the apical terminus (mm) */
  rOrifice: number;
  rApex: number;
  /** Schneider angle of the canal (degrees). Drives ledge / zip / separation risk. */
  curvatureDeg: number;
  /** Recommended master apical file (ISO size) range for this canal. */
  mafRange: [number, number];
  /** True when this canal is hard to find (MB2, MM, DL) - used for hints and scoring weight. */
  hidden?: boolean;
}

export interface CanalVariant {
  id: string;
  label: string;
  /** Vertucci or descriptive type, shown in UI */
  vertucci?: string;
  prevalence: Cited<string>;
  canals: CanalSpec[];
  /** optional root override (e.g. single-rooted max 1st premolar) */
  roots?: RootSpec[];
  isDefault?: boolean;
}

export type AccessShape = 'triangle' | 'trapezoid' | 'rhomboid' | 'oval' | 'ovalBL' | 'triangleLingual' | 'ovalIncisal';

export interface AccessSpec {
  shape: Cited<AccessShape>;
  surface: 'occlusal' | 'lingual' | 'palatal';
  /** where the bur first enters, in tooth-local mm */
  entry: V3;
  /** outline vertices on the occlusal / lingual plane (tooth-local x,y or x,z for anteriors), computed by the anatomy builder */
  description: string;
}

export interface ToothSpec {
  fdi: number;
  arch: Arch;
  side: 'right' | 'left';
  cls: ToothClass;
  name: string;
  universal: number;
  crown: Cited<CrownDims>;
  rootLength: Cited<number>;
  /** average total tooth length used to pre-estimate working length */
  avgLength: Cited<number>;
  roots: RootSpec[];
  variants: CanalVariant[];
  access: AccessSpec;
  /** chamber: floor z (≈ CEJ) and roof z, plus pulp horn heights */
  chamber: Cited<{ floorZ: number; roofZ: number; halfMD: number; halfBL: number }>;
  /** cusp tips in tooth-local coordinates (empty for incisors) */
  cusps: { id: string; at: V3; r: number }[];
  /** root trunk length (CEJ to furcation) for multirooted teeth */
  trunk?: Cited<number>;
  isAnterior: boolean;
  /** neighbour FDI numbers, mesial and distal (null at midline / end of arch) */
  neighbours: [number | null, number | null];
  /** Optional form factors for primary teeth (pulp-therapy module). Absent = permanent tooth. */
  primary?: { enamelScale: number; hornScale: number };
}

/* ------------------------------------------------------------------ */
/* Grading                                                             */
/* ------------------------------------------------------------------ */

export type FeedbackLevel = 'good' | 'warn' | 'error' | 'info';

export interface Feedback {
  level: FeedbackLevel;
  text: string;
  src?: SourceId;
  loc?: string;
}

export interface StepResult {
  /** 0..100 */
  score: number;
  feedback: Feedback[];
  /** true when the learner pressed "show me" and the app performed the step */
  demonstrated?: boolean;
  /** free-form metrics for the report card */
  metrics?: Record<string, number | string | boolean>;
}

/* ------------------------------------------------------------------ */
/* Procedure state slices (one per RCT step).                          */
/* Steps write only their own slice; they may READ earlier slices.     */
/* ------------------------------------------------------------------ */

export type PulpDiagnosis =
  | 'normal'
  | 'reversiblePulpitis'
  | 'symptomaticIrreversiblePulpitis'
  | 'asymptomaticIrreversiblePulpitis'
  | 'pulpNecrosis'
  | 'previouslyTreated';
export type ApicalDiagnosis =
  | 'normalApical'
  | 'symptomaticApicalPeriodontitis'
  | 'asymptomaticApicalPeriodontitis'
  | 'acuteApicalAbscess'
  | 'chronicApicalAbscess';

export interface CaseSlice {
  fdi: number;
  variantId: string;
  scenarioId: string;
  pulpChoice?: PulpDiagnosis;
  apicalChoice?: ApicalDiagnosis;
  viewedIopa: boolean;
}

export interface IsolationSlice {
  clampId?: string;
  ligature: boolean;
  damPlaced: boolean;
  sealed: boolean; // caulking / leak check
}

export interface AccessSlice {
  burId: string;
  /** anterior teeth: bur perpendicular to the lingual surface for entry, then parallel to the long axis */
  angle?: 'entry' | 'axial';
  /** strokes applied (for replay), tooth-local */
  strokes: number;
  /** grading metrics computed from the voxel grid after each stroke batch */
  metrics?: AccessMetrics;
}

export interface AccessMetrics {
  outlineIoU: number; // 0..1 vs ideal outline
  unroofed: number; // 0..1 of chamber roof footprint opened
  straightLine: number; // 0..1 fraction of canals with straight-line access
  perforation: boolean;
  perforationSite?: 'furcation' | 'lateral' | 'cervical';
  gouge: number; // mm of floor gouging (max depth below floor)
  overExtension: number; // 0..1 fraction of removed volume outside ideal outline margin
  removedMm3: number;
}

export interface CanalProgress {
  found: boolean;
  negotiated: boolean;
  /** file size used for negotiation, motion etc. */
  negotiation?: { size: number; motion: 'watchWinding' | 'balancedForce' | 'filing' | 'rotary'; precurved: boolean; forced: boolean; depth?: number };
  /** working length in mm from the reference cusp, as set by the learner */
  wl?: number;
  /** current file depth while measuring (mm from the reference point) */
  wlDepth?: number;
  /** file size used to measure working length */
  wlFile?: number;
  wlRadiographTaken?: boolean;
  /** shaped size/taper at the apex */
  shaped?: { size: number; taper: number };
  ledge?: boolean;
  zip?: boolean;
  transportationMm?: number;
  separated?: boolean;
  dry?: boolean;
  masterCone?: { size: number; taper: number; length: number; tugBack: boolean; trimMm?: number; buckled?: boolean };
  /** `fromMm`: coronal end of the fill (mm from the reference point), e.g. the orifice after searing */
  obturation?: { lengthMm: number; voids: number; overfillMm: number; underfillMm: number; density?: number; sealerPuff?: boolean; fromMm?: number };
}

export interface CanalsSlice {
  canals: Record<string, CanalProgress>;
  /** chamber debrided (pulp extirpated) */
  extirpated: boolean;
  explorerTaps: number;
  missedTaps: number;
  /** working-length radiographs exposed */
  wlExposures?: number;
  /** the apex locator was read down to the 0.5 mark at least once */
  locatorUsed?: boolean;
}

export interface ShapingSlice {
  technique?: 'stepBack' | 'crownDown' | 'rotary';
  /** files in the order used */
  sequence: ShapingFileUse[];
  /** first binding file (ISO size) the learner gauged, per canal */
  iaf?: Record<string, number>;
}

/** One instrument insertion during shaping. The optional fields were added for per-canal grading. */
export interface ShapingFileUse {
  fileId: string;
  size: number;
  taper: number;
  toLength: number;
  recap: boolean;
  irrigated: boolean;
  canalId?: string;
  kind?: 'K' | 'H' | 'rotary';
  motion?: 'watchWinding' | 'balancedForce' | 'filing' | 'reaming' | 'rotary';
  force?: boolean;
  precurved?: boolean;
}

export interface IrrigationEvent {
  irrigant: 'naocl' | 'edta' | 'saline' | 'chx';
  conc: number;
  volumeMl: number;
  depthShortOfWL: number;
  needle: 'sideVented30' | 'openEnded27';
  activation: 'none' | 'manualDynamic' | 'sonic' | 'ultrasonic';
  bound: boolean;
  minutes?: number;
  /** syringe pressure (added for hypochlorite-accident grading) */
  pressure?: 'gentle' | 'forceful';
  /** canal the irrigant was delivered into (added for per-canal irrigation grading) */
  canalId?: string;
}

export interface IrrigationSlice {
  events: IrrigationEvent[];
}

export interface ObturationSlice {
  sealer?: 'zoe' | 'epoxy' | 'bioceramic' | 'calciumHydroxide';
  technique?: 'lateral' | 'warmVertical';
  accessoryCones: number;
  spreaderDepthShortOfWL?: number;
  downpackShortOfWL?: number;
  seared: boolean;
  /** how the sealer was placed and how much */
  sealerApplication?: 'cone' | 'lentulo' | 'file';
  sealerAmount?: 'thin' | 'moderate' | 'excess';
  /** lateral: vertical condensation of the seared mass at the orifice */
  verticalAtOrifice?: boolean;
  /** warm vertical: apical pressure held while the down-pack cools; backfill completed to the orifice */
  holdPressure?: boolean;
  backfilled?: boolean;
}

export interface RestorationSlice {
  choice?: 'composite' | 'amalgamCore' | 'onlay' | 'crown' | 'postCoreCrown' | 'temporaryOnly';
  orificeBarrier: boolean;
  temporaryMm?: number;
  postOpTaken: boolean;
  /** GP and sealer removed from the chamber, walls cleaned */
  chamberCleaned?: boolean;
  barrierMaterial?: 'none' | 'gic' | 'rmgic' | 'flowable' | 'mta';
  barrierMm?: number;
  seal?: 'temporary' | 'definitive';
  /** the cuspal-coverage plan advised after RCT */
  coverage?: 'crown' | 'onlay' | 'none' | 'postCoreCrown';
  /** gutta-percha removed this far below the canal orifices (mm) before the barrier / core */
  gpCutBelowOrificeMm?: number;
}

export interface ProcedureState {
  case: CaseSlice;
  isolation: IsolationSlice;
  access: AccessSlice;
  canals: CanalsSlice;
  shaping: ShapingSlice;
  irrigation: IrrigationSlice;
  obturation: ObturationSlice;
  restoration: RestorationSlice;
}

/* ------------------------------------------------------------------ */
/* Rendering focus ("selective realism")                               */
/* ------------------------------------------------------------------ */

export type LayerMode = 'solid' | 'ghost' | 'hidden' | 'highlight';

export interface SceneFocus {
  enamel: LayerMode;
  pulp: LayerMode;
  canals: LayerMode;
  gingiva: LayerMode;
  bone: LayerMode;
  dam: LayerMode;
  /** show the ghost target (ideal outline etc.) */
  guide?: boolean;
  /** instrument shown in the scene */
  instrument?: InstrumentId | null;
  /** preferred camera preset */
  camera: CameraPreset;
  /** cutaway plane by default */
  cutaway?: boolean;
}

export type CameraPreset = 'hero' | 'occlusal' | 'lingual' | 'buccal' | 'cutaway' | 'apical' | 'dam';

export type InstrumentId =
  | 'airotor'
  | 'dg16'
  | 'kfile'
  | 'rotary'
  | 'syringe'
  | 'paperPoint'
  | 'gpCone'
  | 'spreader'
  | 'plugger'
  | 'clamp'
  | 'mirror'
  | 'lentulo';

/* ------------------------------------------------------------------ */
/* Module / procedure system                                           */
/* ------------------------------------------------------------------ */

export interface StepPanelProps {
  /** called by a step when the learner commits the step */
  onComplete: (r: StepResult) => void;
}

export interface StepDef {
  id: string;
  /** short label for the step rail */
  title: string;
  /** one-line goal shown in the HUD */
  goal: string;
  /** Material Symbols ligature name */
  icon: string;
  /** Weight in the final score (weights are normalised) */
  weight: number;
  focus: SceneFocus;
  Panel: ComponentType<StepPanelProps>;
  /** optional 3D content the step adds to the scene (instrument rigs, guides) */
  Scene?: ComponentType;
  /** short textbook note for the tooltip */
  note: { en: string; hi: string; src: SourceId; loc?: string };
}

export interface ProcedureModule {
  id: string;
  title: string;
  subtitle: string;
  status: 'ready' | 'planned';
  icon: string;
  steps: StepDef[];
  /** planned modules list what they will teach */
  roadmap?: string[];
  /** optional post-op radiograph for the report card (defaults to the RCT obturation film) */
  ReportXray?: ComponentType;
  /** optional tooth/case line under the module title in the top bar (defaults to tooth name and canal variant) */
  TopBarLabel?: ComponentType;
}
