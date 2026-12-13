/**
 * Pure grading for cleaning and shaping. No React, no three.js: plain data in, StepResult out.
 * `analyseCanal` is also used live by the Panel to update the canal record while the learner works.
 */
import type { Feedback, ShapingFileUse, ShapingSlice, StepResult } from '../../../../core/types';
import { fb, weighted, clamp01 } from '../../../../core/scoring';
import { ROTARY_WL_ORDER, SHAPING, isoGap, isoIndex, isoStep } from '../../../../data/shaping';

export type Technique = NonNullable<ShapingSlice['technique']>;

export interface CanalInput {
  id: string;
  label: string;
  /** working length from the reference point (mm) */
  wl: number;
  /** reference point to the major foramen along the canal (mm) */
  foramenLen: number;
  curvatureDeg: number;
  mafRange: [number, number];
  /** the file that truly binds first at WL */
  iafTrue: number;
  /** the first binding file the learner gauged */
  iafChosen?: number;
  files: ShapingFileUse[];
}

export interface CanalOutcome {
  reachedWL: boolean;
  maf?: number;
  expectedMaf: number;
  skipped: number[];
  overWLMm: number;
  pastForamen: boolean;
  ledge: boolean;
  zip: boolean;
  transportationMm: number;
  separationRisk: number;
  separated: boolean;
  recapFrac: number;
  irrigFrac: number;
  patternScore: number;
  shaped?: { size: number; taper: number };
  feedback: Feedback[];
  score: number;
}

const isSteel = (f: ShapingFileUse) => (f.kind ?? 'K') !== 'rotary';
const r2 = (x: number) => Math.round(x * 100) / 100;

/** diameter (mm) of the prepared canal at length L from the reference: envelope of every instrument used */
export function preparedDiameterAt(files: ShapingFileUse[], L: number): number {
  let d = 0;
  for (const f of files) {
    if (f.toLength < L) continue;
    const fromTip = Math.min(f.toLength - L, SHAPING.bladeLengthMm.v);
    d = Math.max(d, f.size / 100 + f.taper * fromTip);
  }
  return d;
}

/** prepared shape summary written to the canal record: apical size plus effective taper */
export function summariseShape(files: ShapingFileUse[], wl: number, maf: number): { size: number; taper: number } {
  const s = SHAPING.taperSampleShortMm.v;
  const dApex = Math.max(maf / 100, preparedDiameterAt(files, wl - SHAPING.atWLToleranceMm.v));
  const dUp = preparedDiameterAt(files, wl - s);
  const [lo, hi] = SHAPING.effectiveTaperRange.v;
  const taper = Math.max(lo, Math.min(hi, (dUp - dApex) / s));
  return { size: maf, taper: Math.round(taper * 100) / 100 };
}

export function analyseCanal(c: CanalInput, technique: Technique): CanalOutcome {
  const tol = SHAPING.atWLToleranceMm.v;
  const overTol = SHAPING.overWLToleranceMm.v;
  const curved = c.curvatureDeg >= SHAPING.moderateCurveDeg.v;
  const sharp = c.curvatureDeg >= SHAPING.steelCurveLimitDeg.v;
  const severe = c.curvatureDeg >= SHAPING.severeCurveDeg.v;
  const stiff = SHAPING.steelStiffFromSize.v;
  const files = c.files;
  const atWL = (f: ShapingFileUse) => f.toLength >= c.wl - tol;
  const P = c.label;
  const out: Feedback[] = [];
  const expectedMaf = isoStep(c.iafTrue, SHAPING.mafAboveFirstBinding.v);

  if (!files.length) {
    return {
      reachedWL: false, expectedMaf, skipped: [], overWLMm: 0, pastForamen: false, ledge: false, zip: false, transportationMm: 0,
      separationRisk: 0, separated: false, recapFrac: 0, irrigFrac: 0, patternScore: 0, score: 0,
      feedback: [fb('error', `${P}: not shaped. Every canal must be cleaned and shaped to working length.`, 'GROSSMAN')],
    };
  }

  /* ---- working length control ---- */
  const reachedWL = files.some(atWL);
  const overWLMm = Math.max(0, ...files.map((f) => f.toLength - c.wl));
  const pastForamen = files.some((f) => f.toLength > c.foramenLen);

  /* ---- ISO sequence at WL (hand files, including the rotary glide path) ---- */
  const skipped: number[] = [];
  let maxAtWL: number | undefined;
  for (const f of files) {
    if (!atWL(f)) continue;
    if (!isSteel(f)) {
      // rotary finishing files set the apical size; shaping files (progressive taper) do not
      if (f.fileId.startsWith('F') && isoIndex(f.size) >= 0 && (maxAtWL === undefined || f.size > maxAtWL)) maxAtWL = f.size;
      continue;
    }
    const from = maxAtWL ?? (f.size > c.iafTrue ? c.iafTrue : undefined);
    if (from !== undefined && f.size > from && isoGap(from, f.size) > 1) {
      for (let i = isoIndex(from) + 1; i < isoIndex(f.size); i++) skipped.push(isoStep(from, i - isoIndex(from)));
    }
    if (maxAtWL === undefined || f.size > maxAtWL) maxAtWL = f.size;
  }

  /* ---- technique pattern ---- */
  let patternScore = 1;
  let maf = maxAtWL;
  const rotaryUses = files.filter((f) => f.kind === 'rotary');
  let glidePath = true;
  let rotarySkip = false;
  if (technique === 'rotary') {
    const firstRot = files.findIndex((f) => f.kind === 'rotary');
    glidePath = firstRot > 0 && files.slice(0, firstRot).some((f) => isSteel(f) && atWL(f) && f.size >= SHAPING.glidePathMinSize.v);
    const wlIds = rotaryUses.filter((f) => f.fileId !== 'SX' && atWL(f)).map((f) => f.fileId);
    let expect = 0;
    for (const id of wlIds) {
      const i = ROTARY_WL_ORDER.indexOf(id);
      if (i < 0) continue;
      if (i > expect) rotarySkip = true;
      expect = Math.max(expect, i + 1);
    }
    const sxIdx = rotaryUses.findIndex((f) => f.fileId === 'SX');
    const firstWLRot = rotaryUses.findIndex((f) => f.fileId !== 'SX' && atWL(f));
    const sxToWL = rotaryUses.some((f) => f.fileId === 'SX' && f.toLength > c.wl - SHAPING.taperSampleShortMm.v);
    const finish = rotaryUses.filter((f) => atWL(f) && f.fileId.startsWith('F')).map((f) => f.size);
    if (finish.length) maf = Math.max(maf ?? 0, ...finish);
    if (!rotaryUses.length) {
      patternScore = 0.3;
      out.push(fb('warn', `${P}: rotary technique chosen but no rotary file was used.`, 'COHEN'));
    }
    if (!glidePath) out.push(fb('error', `${P}: no glide path. Take a hand K-file to at least #${SHAPING.glidePathMinSize.v} at WL before any rotary NiTi file.`, SHAPING.glidePathMinSize.src, SHAPING.glidePathMinSize.loc));
    else out.push(fb('good', `${P}: reproducible glide path to #${SHAPING.glidePathMinSize.v} before rotary.`, 'COHEN'));
    if (rotarySkip) { patternScore -= 0.4; out.push(fb('error', `${P}: rotary sequence skipped a file. Go S1 → S2 → F1 → F2 in order so no file is overloaded.`, 'COHEN')); }
    if (sxIdx < 0) { patternScore -= 0.15; out.push(fb('warn', `${P}: no coronal pre-flaring (SX). Flaring the coronal third first reduces stress on the apical files.`, 'COHEN')); }
    else if (firstWLRot >= 0 && sxIdx > firstWLRot) { patternScore -= 0.1; out.push(fb('warn', `${P}: flare coronally with SX before taking files to WL (crown-down principle).`, 'COHEN')); }
    if (sxToWL) { patternScore -= 0.3; out.push(fb('error', `${P}: the orifice shaper went deep into the canal. SX is for the coronal third only.`, 'COHEN')); }
    if (!finish.length) { patternScore -= 0.3; out.push(fb('error', `${P}: no finishing file reached WL.`, 'COHEN')); }
  } else if (technique === 'stepBack') {
    const inc = curved ? SHAPING.stepBackIncrementCurvedMm.v : SHAPING.stepBackIncrementMm.v;
    const mafIdx = maf !== undefined ? files.findIndex((f) => isSteel(f) && atWL(f) && f.size === maf) : -1;
    const after = mafIdx >= 0 ? files.slice(mafIdx + 1).filter((f) => isSteel(f) && maf !== undefined && f.size > maf && !atWL(f)) : [];
    let n = 0, badInc = 0, prevLen = c.wl, prevSize = maf ?? 0;
    for (const f of after) {
      if (f.size <= prevSize) continue;
      const d = prevLen - f.toLength;
      if (d <= 0) { badInc++; continue; }
      if (Math.abs(d - inc) > 0.26) badInc++;
      if (isoGap(prevSize, f.size) > 1) badInc++;
      n++; prevLen = f.toLength; prevSize = f.size;
    }
    const need = SHAPING.stepBackFiles.v;
    if (n >= need && !badInc) out.push(fb('good', `${P}: step-back with ${n} files at ${inc} mm increments, recapitulating to WL.`, 'GROSSMAN', 'Step-back technique'));
    else if (n >= need) { patternScore -= 0.2; out.push(fb('warn', `${P}: step back one size at a time, each ${inc} mm shorter than the last${curved ? ' (0.5 mm in a curved canal)' : ''}.`, 'GROSSMAN', 'Step-back technique')); }
    else { patternScore -= n ? 0.3 : 0.5; out.push(fb('warn', `${P}: only ${n} step-back file${n === 1 ? '' : 's'} after the MAF. Use ${need}-4 larger files, each ${inc} mm shorter, to create the taper.`, 'GROSSMAN', 'Step-back technique')); }
  } else if (technique === 'crownDown') {
    const firstWL = files.findIndex(atWL);
    const pre = firstWL < 0 ? files : files.slice(0, firstWL);
    let mono = true;
    for (let i = 1; i < pre.length; i++) if (pre[i].size > pre[i - 1].size || pre[i].toLength < pre[i - 1].toLength - 0.01) mono = false;
    const startBig = pre.length > 0 && pre[0].size >= isoStep(SHAPING.crownDownStartSize.v, -1);
    if (pre.length >= 2 && mono && startBig) out.push(fb('good', `${P}: crown-down: large files coronally, progressively smaller and deeper to WL.`, 'GROSSMAN', 'Crown-down technique'));
    else {
      patternScore -= pre.length < 2 ? 0.5 : 0.3;
      out.push(fb('warn', `${P}: in crown-down, start with a large file (about #${SHAPING.crownDownStartSize.v}) coronally and work each smaller file deeper until WL is reached, then enlarge apically.`, 'GROSSMAN', 'Crown-down technique'));
    }
  }
  patternScore = clamp01(patternScore);

  if (skipped.length) out.push(fb('error', `${P}: skipped ISO size${skipped.length > 1 ? 's' : ''} #${skipped.join(', #')} at WL. Never skip a size: the larger file is forced, ledges and transports.`, 'GROSSMAN', 'Cleaning and shaping'));
  else if (reachedWL && technique !== 'rotary') out.push(fb('good', `${P}: files enlarged one ISO size at a time at WL.`, 'GROSSMAN'));

  /* ---- MAF ---- */
  let mafScore = 0;
  if (maf !== undefined && reachedWL) {
    const gap = isoGap(expectedMaf, maf);
    const inRange = maf >= c.mafRange[0] && maf <= c.mafRange[1];
    mafScore = gap === 0 ? 1 : technique === 'rotary' && inRange ? 1 : Math.abs(gap) === 1 ? 0.6 : 0.2;
    if (mafScore === 1) out.push(fb('good', `${P}: master apical file #${maf}${technique !== 'rotary' ? ` (first binding #${c.iafTrue} + ${SHAPING.mafAboveFirstBinding.v} sizes)` : ''}.`, SHAPING.mafAboveFirstBinding.src, SHAPING.mafAboveFirstBinding.loc));
    else if (gap < 0) out.push(fb('warn', `${P}: apical preparation #${maf} is small. Enlarge to about #${expectedMaf} (first binding file #${c.iafTrue} + ${SHAPING.mafAboveFirstBinding.v} sizes) to clean the apical third.`, SHAPING.mafAboveFirstBinding.src, SHAPING.mafAboveFirstBinding.loc));
    else out.push(fb('warn', `${P}: apical preparation #${maf} is larger than needed (about #${expectedMaf}). Over-enlarging weakens the root and raises transportation risk.`, 'COHEN'));
  }

  /* ---- first binding file ---- */
  let iafScore = 0.5;
  if (c.iafChosen !== undefined) {
    iafScore = c.iafChosen === c.iafTrue ? 1 : 0.3;
    if (c.iafChosen === c.iafTrue) out.push(fb('good', `${P}: first binding file at WL correctly gauged as #${c.iafTrue}.`, 'GROSSMAN'));
    else out.push(fb('warn', `${P}: the first file to bind at WL is #${c.iafTrue}, not #${c.iafChosen}. The MAF is judged from it.`, 'GROSSMAN'));
  }

  /* ---- WL control ---- */
  if (!reachedWL) out.push(fb('error', `${P}: no file reached working length (${c.wl} mm). The apical third stays uncleaned.`, 'GROSSMAN'));
  if (pastForamen) out.push(fb('error', `${P}: instrumented past the foramen (${r2(overWLMm)} mm beyond WL). The apical constriction is destroyed (apical zip / perforation); obturation will extrude.`, 'COHEN', 'Iatrogenic events'));
  else if (overWLMm > overTol) out.push(fb('error', `${P}: a file went ${r2(overWLMm)} mm beyond WL. Check the rubber stop against the reference point every time.`, 'GROSSMAN'));
  else if (reachedWL) out.push(fb('good', `${P}: stayed at working length, never beyond.`, 'GROSSMAN'));

  /* ---- procedural errors ---- */
  let transport = 0;
  for (const f of files) {
    if (!curved) break;
    if (isSteel(f) && f.size >= stiff && f.toLength >= c.wl - tol) {
      const mitig = (f.precurved ? 0.4 : 1) * (f.motion === 'balancedForce' ? 0.4 : 1);
      transport += SHAPING.transportPerStepMm.v * Math.max(1, isoGap(20, f.size)) * (c.curvatureDeg / SHAPING.steelCurveLimitDeg.v) * mitig;
    }
  }
  if (rotaryUses.some((f) => f.fileId === 'SX' && f.toLength > c.wl - SHAPING.taperSampleShortMm.v) && curved) transport += 0.2;
  if (pastForamen && curved) transport += 0.2;
  transport = r2(Math.min(1.5, transport));
  const zip = transport > SHAPING.transportationSignificantMm.v || (pastForamen && curved);
  const forcedSteelInCurve = files.some((f) => isSteel(f) && f.force && f.size >= stiff);
  const ledge = curved && (skipped.length > 0 || forcedSteelInCurve);
  if (ledge) out.push(fb('error', `${P}: ledge formed on the outer wall of the curve (${Math.round(c.curvatureDeg)}°): ${skipped.length ? 'a size was skipped' : 'a stiff file was forced'}. Bypass with a small precurved file.`, 'COHEN', 'Iatrogenic events: ledging'));
  if (zip) out.push(fb('error', `${P}: apical zip and about ${transport} mm transportation. Stiff steel files straighten curves: precurve them and use balanced force.`, SHAPING.transportationSignificantMm.src, SHAPING.transportationSignificantMm.loc));
  else if (transport > 0.1) out.push(fb('warn', `${P}: some transportation (about ${transport} mm). Precurve steel files from #${stiff} up and prefer balanced force in curves.`, 'COHEN'));
  else if (curved && reachedWL) out.push(fb('good', `${P}: the curve (${Math.round(c.curvatureDeg)}°) was kept centred.`, 'COHEN'));

  /* ---- separation risk ---- */
  let risk = 0;
  const hRot = files.filter((f) => f.kind === 'H' && f.motion && f.motion !== 'filing');
  if (hRot.length) {
    risk += 0.6 + (hRot.some((f) => f.force) ? 0.4 : 0);
    out.push(fb('error', `${P}: an H-file was rotated. H-files cut only on the pull stroke; rotating an engaged H-file screws it in and separates it.`, 'GROSSMAN', 'Endodontic instruments: H-type files'));
  }
  const forced = files.filter((f) => f.force);
  if (forced.length) {
    risk += Math.min(0.6, forced.length * (0.25 + (sharp ? 0.15 : 0)));
    out.push(fb('error', `${P}: ${forced.length} file${forced.length > 1 ? 's were' : ' was'} forced apically. Never force: torsional and cyclic stress cause separation.`, 'COHEN', 'Instrument separation'));
  }
  if (files.some((f) => f.kind === 'K' && f.motion === 'reaming') && curved) {
    risk += 0.15;
    out.push(fb('warn', `${P}: full-turn reaming in a curved canal stresses the file. Use watch-winding or balanced force.`, 'COHEN'));
  }
  if (technique === 'rotary' && rotaryUses.length) {
    if (!glidePath) risk += 0.5;
    if (rotarySkip) risk += 0.35;
    if (severe) risk += 0.1;
  }
  risk = r2(clamp01(risk));
  const separated = risk >= 1;
  if (separated) out.push(fb('error', `${P}: file separated in the canal. Stop, take a radiograph and plan a bypass or retrieval.`, 'COHEN', 'Instrument separation'));

  /* ---- recapitulation and irrigation between files ---- */
  const later = files.slice(1);
  const recapFrac = later.length ? later.filter((f) => f.recap).length / later.length : 1;
  const between = files.slice(0, -1);
  const irrigFrac = between.length ? between.filter((f) => f.irrigated).length / between.length : files[0].irrigated ? 1 : 0.5;
  if (recapFrac >= 0.8) out.push(fb('good', `${P}: recapitulated between files.`, SHAPING.stepBackIncrementMm.src));
  else out.push(fb('warn', `${P}: recapitulate with a smaller file (or the MAF) to WL between files (${Math.round(recapFrac * 100)}% done). It keeps the canal patent and stops dentin mud packing.`, 'GROSSMAN', 'Recapitulation'));
  if (irrigFrac >= 0.8) out.push(fb('good', `${P}: irrigated between files.`, 'COHEN'));
  else out.push(fb('warn', `${P}: irrigate with NaOCl after every file (${Math.round(irrigFrac * 100)}% done). Dry instrumentation packs debris and blocks the canal.`, 'COHEN', 'Irrigation'));

  const shaped = reachedWL && maf !== undefined ? summariseShape(files, c.wl, maf) : undefined;
  const wlScore = !reachedWL ? 0 : pastForamen ? 0 : overWLMm > overTol ? 0.4 : 1;
  const errScore = clamp01(1 - (ledge ? 0.5 : 0) - (zip ? 0.5 : transport > 0.1 ? 0.2 : 0));
  const score = weighted([
    { w: 20, v: wlScore },
    { w: 20, v: (skipped.length ? 0.4 : 1) * patternScore },
    { w: 15, v: mafScore },
    { w: 5, v: iafScore },
    { w: 10, v: recapFrac },
    { w: 10, v: irrigFrac },
    { w: 10, v: errScore },
    { w: 10, v: 1 - risk },
  ]);
  return { reachedWL, maf, expectedMaf, skipped, overWLMm: r2(overWLMm), pastForamen, ledge, zip, transportationMm: transport, separationRisk: risk, separated, recapFrac, irrigFrac, patternScore, shaped, feedback: out, score };
}

export function gradeShaping(technique: Technique | undefined, canals: CanalInput[]): StepResult & { outcomes: Record<string, CanalOutcome> } {
  if (!technique) return { score: 0, feedback: [fb('error', 'Choose a technique: step-back, crown-down or rotary NiTi.', 'GROSSMAN')], outcomes: {} };
  const outcomes: Record<string, CanalOutcome> = {};
  for (const c of canals) outcomes[c.id] = analyseCanal(c, technique);
  const list = Object.values(outcomes);
  let score = list.length ? Math.round(list.reduce((s, o) => s + o.score, 0) / list.length) : 0;
  const anySep = list.some((o) => o.separated);
  if (anySep) score = Math.min(score, 50);
  const head: Feedback[] = [];
  const order: Record<Feedback['level'], number> = { error: 0, warn: 1, good: 2, info: 3 };
  const fbAll = list.flatMap((o) => o.feedback).sort((a, b) => order[a.level] - order[b.level]);
  head.push(fb('info', technique === 'stepBack'
    ? 'Step-back: apical preparation first to the MAF, then larger files stepped back to create the taper.'
    : technique === 'crownDown'
      ? 'Crown-down: coronal enlargement first, then progressively deeper, so apical files meet less debris and stress.'
      : 'Rotary NiTi: glide path, coronal flaring, then the shaping and finishing files to WL in sequence.', 'GROSSMAN', 'Cleaning and shaping'));
  return {
    score,
    feedback: [...fbAll, ...head],
    outcomes,
    metrics: {
      technique,
      canals: list.length,
      ledges: list.filter((o) => o.ledge).length,
      zips: list.filter((o) => o.zip).length,
      separated: anySep,
      maxOverWLMm: Math.max(0, ...list.map((o) => o.overWLMm)),
    },
  };
}
