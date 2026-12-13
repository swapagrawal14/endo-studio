/**
 * Pulp-therapy module state. Kept inside the module (not in core ProcedureState) so this module
 * never collides with the RCT slices; the shared store still holds the tooth and the step results.
 */
import { create } from 'zustand';
import { useApp } from '../../core/store';
import { getPulpCase, PULP_CASES, type PulpCase, type ProcKind, type PulpDx } from '../../data/pulpCases';
import type { MaterialId } from '../../data/pulpTherapy';

export type Instrument = 'slowRound' | 'spoon' | 'highDiamond' | 'highNoWater';
export type Removal = 'nonselective' | 'selectiveFirm' | 'selectiveSoft' | 'stepwise';
export type Irrigant = 'naoclDilute' | 'chx' | 'saline' | 'h2o2';
export type HemoAgent = 'naoclPellet' | 'chxPellet' | 'salinePellet' | 'ferricSulfate' | 'dryPressure';
export type RestorationId = 'ssc' | 'composite' | 'amalgam' | 'gicTemp' | 'postCoreCrown';

export interface CaseAnswers { procChoice?: ProcKind; dxChoice?: PulpDx; viewedXray: boolean }
export interface IsoAnswers { la: boolean; dam: boolean; disinfect: boolean }
export interface PrepAnswers {
  /** indirect pulp treatment */
  removal?: Removal;
  periphery: boolean;
  /** direct pulp cap */
  dpcJudge?: 'suitable' | 'unsuitable';
  dpcAction?: 'rinse' | 'enlarge';
  /** pulpotomy: whole roof removed; amputation level in mm relative to the orifices (+ = coronal, pulp left in chamber) */
  roofRemoved: boolean;
  levelMm: number;
  /** partial (Cvek) pulpotomy: depth of pulp removed below the exposure */
  depthMm: number;
  instrument?: Instrument;
  /** canal procedures: working length short of the radiographic apex, largest file, irrigant */
  wlShortMm: number;
  fileMax: number;
  irrigant?: Irrigant;
  minimalInstrumentation?: boolean;
}
export interface HemoAnswers {
  agent?: HemoAgent;
  minutes: number;
  decision?: 'proceed' | 'escalate';
  /** canal procedures */
  paperPoints: number;
  dressing?: 'caoh' | 'none' | 'formocresol';
  dressingWeeks: number;
  /** indirect pulp treatment */
  ipcCheck?: 'noExposure' | 'exposure';
}
export interface MatAnswers {
  material?: MaterialId | 'none';
  layerMm: number;
  /** ferric sulfate seconds / formocresol minutes */
  contact: number;
  base?: MaterialId | 'none';
  /** pulpectomy: end of the paste relative to the working length (+ = past WL) */
  fillMm: number;
  carrier?: 'lentulo' | 'syringe' | 'plugger' | 'handFile';
}
export interface RestAnswers { restoration?: RestorationId; timing?: 'sameVisit' | 'delayed'; recallMonths: number }

export interface PulpState {
  caseId: string;
  escalated: boolean;
  case: CaseAnswers;
  iso: IsoAnswers;
  prep: PrepAnswers;
  hemo: HemoAnswers;
  mat: MatAnswers;
  rest: RestAnswers;
  /** which steps have been committed (drives the 3D scene and the radiograph) */
  done: Record<string, boolean>;
  setCase(id: string): void;
  set<K extends 'case' | 'iso' | 'prep' | 'hemo' | 'mat' | 'rest'>(k: K, v: Partial<PulpState[K]>): void;
  setEscalated(b: boolean): void;
  commit(stepId: string): void;
}

export const freshAnswers = () => ({
  escalated: false,
  case: { viewedXray: false } as CaseAnswers,
  iso: { la: false, dam: false, disinfect: false } as IsoAnswers,
  prep: { periphery: false, roofRemoved: false, levelMm: 1.5, depthMm: 0.5, wlShortMm: 0, fileMax: 25 } as PrepAnswers,
  hemo: { minutes: 0, paperPoints: 0, dressingWeeks: 0 } as HemoAnswers,
  mat: { layerMm: 1, contact: 0, fillMm: -3 } as MatAnswers,
  rest: { recallMonths: 12 } as RestAnswers,
  done: {} as Record<string, boolean>,
});

export const usePulp = create<PulpState>((set) => ({
  caseId: PULP_CASES[0].id,
  ...freshAnswers(),
  setCase: (id) => set({ caseId: id, ...freshAnswers() }),
  set: (k, v) => set((s) => ({ [k]: { ...s[k], ...v } }) as Partial<PulpState>),
  setEscalated: (b) => set({ escalated: b }),
  commit: (stepId) => set((s) => ({ done: { ...s.done, [stepId]: true } })),
}));

/** The procedure the remaining steps follow: the textbook one for the case, or its escalation. */
export function effectiveProc(c: PulpCase, escalated: boolean): ProcKind {
  if (escalated && c.escalateTo && c.escalateTo !== 'extraction') return c.escalateTo;
  return c.answer;
}

export function useCurrentCase(): PulpCase {
  const id = usePulp((s) => s.caseId);
  return getPulpCase(id);
}

/** Effective procedure for the current state (hook). */
export function useProc(): ProcKind {
  const c = useCurrentCase();
  const esc = usePulp((s) => s.escalated);
  return effectiveProc(c, esc);
}

/* "Redo this tooth" and re-opening the module clear the shared results: clear this module's answers too. */
useApp.subscribe((s, prev) => {
  if (s.moduleId === 'pulp-therapy' && Object.keys(s.results).length === 0 && Object.keys(prev.results).length > 0) {
    usePulp.getState().setCase(usePulp.getState().caseId);
  }
});
