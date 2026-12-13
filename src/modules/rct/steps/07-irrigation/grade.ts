/**
 * Irrigation grading: pure functions over the recorded deliveries of each canal.
 * Values come from data/irrigation.ts; the weights and the accident-risk model are our grading
 * choices and are listed in REVIEW.md under "To verify".
 */
import type { Feedback, IrrigationEvent, StepResult } from '../../../../core/types';
import { band, clamp01, fb } from '../../../../core/scoring';
import { IRRIGANTS, IRRIGATION, NEEDLES, type NeedleId } from '../../../../data/irrigation';

export interface Prep { size: number; taper: number }

export interface IrrCanalInput {
  id: string;
  label: string;
  wl: number;
  prep: Prep;
  /** values an earlier step did not record, so a default was used */
  assumed: { wl: boolean; shape: boolean };
  events: IrrigationEvent[];
}

export interface IrrCanalOutcome {
  naoclMl: number;
  edtaMl: number;
  edtaMinutes: number;
  precipitate: boolean;
  edtaChx: boolean;
  bound: boolean;
  accident: boolean;
  maxRisk: number;
  activated: boolean;
  parts: { choice: number; order: number; needle: number; volume: number; activation: number; safety: number };
  score: number;
  feedback: Feedback[];
}

const r1 = (x: number) => Math.round(x * 10) / 10;
const halfUp = (x: number) => Math.ceil(x * 2 - 1e-9) / 2;

/** prepared canal diameter (mm) `mmShort` short of WL; past WL the unprepared constriction is taken as the MAF size */
export function prepDiameterAt(prep: Prep, mmShort: number): number {
  return prep.size / 100 + prep.taper * Math.max(0, mmShort);
}

/** a needle binds when the canal at its tip is narrower than its outer diameter plus a little clearance */
export function needleBinds(prep: Prep, needle: NeedleId, mmShort: number): boolean {
  return prepDiameterAt(prep, mmShort) < NEEDLES[needle].outerMm.v + IRRIGATION.needleClearanceMm.v - 1e-9;
}

/** the closest position to WL (mm short, rounded up to 0.5) where the needle is still loose */
export function closestLooseShortMm(prep: Prep, needle: NeedleId): number {
  const need = NEEDLES[needle].outerMm.v + IRRIGATION.needleClearanceMm.v;
  const d0 = prep.size / 100;
  if (d0 >= need) return 0;
  if (prep.taper <= 0) return Infinity;
  return halfUp((need - d0) / prep.taper);
}

/** the ideal needle band (mm short of WL): 1-2 mm, or as close as the preparation lets it stay loose */
export function idealNeedleBand(prep: Prep, needle: NeedleId): [number, number] {
  const [lo, hi] = IRRIGATION.needleShortOfWL.v;
  const loose = closestLooseShortMm(prep, needle);
  return [Math.max(lo, loose), Math.max(hi, loose)];
}

/** hypochlorite-accident risk of one delivery (0 = safe, ≥1 = extrusion) — our teaching model */
export function deliveryRisk(e: Pick<IrrigationEvent, 'bound' | 'pressure' | 'depthShortOfWL' | 'needle'>): number {
  const w = IRRIGATION.accidentRisk.v;
  let r = 0;
  if (e.bound) r += w.bound;
  if (e.pressure === 'forceful') r += w.forceful;
  if (e.depthShortOfWL <= 0) r += w.atOrBeyondWL;
  else if (e.depthShortOfWL < IRRIGATION.needleShortOfWL.v[0]) r += w.withinOneMm;
  if (!NEEDLES[e.needle].closedTip && e.depthShortOfWL < IRRIGATION.needleShortOfWL.v[1]) r += w.openEndedNearWL;
  return Math.round(r * 100) / 100;
}

export function analyseIrrigation(c: IrrCanalInput): IrrCanalOutcome {
  const P = c.label;
  const out: Feedback[] = [];
  const ev = c.events;
  const naocl = ev.filter((e) => e.irrigant === 'naocl');
  const edta = ev.filter((e) => e.irrigant === 'edta');
  const naoclMl = r1(naocl.reduce((s, e) => s + e.volumeMl, 0));
  const edtaMl = r1(edta.reduce((s, e) => s + e.volumeMl, 0));
  const edtaMinutes = r1(edta.reduce((s, e) => s + (e.minutes ?? 0), 0));

  if (!ev.length) {
    out.push(fb('error', `${P}: not irrigated. Debris, smear layer and bacteria stay in the canal.`, 'GROSSMAN', 'Irrigation'));
    const zero = { choice: 0, order: 0, needle: 0, volume: 0, activation: 0, safety: 1 };
    return { naoclMl, edtaMl, edtaMinutes, precipitate: false, edtaChx: false, bound: false, accident: false, maxRisk: 0, activated: false, parts: zero, score: 0, feedback: out };
  }

  /* ---- irrigant choice and concentration ---- */
  let choice = 1;
  const [cLo, cHi] = IRRIGATION.naoclConc.v;
  if (naocl.some((e) => e.conc < cLo || e.conc > cHi)) {
    choice -= 0.5;
    out.push(fb('error', `${P}: NaOCl outside the ${cLo}-${cHi}% range used in endodontics.`, IRRIGATION.naoclConc.src, IRRIGATION.naoclConc.loc));
  } else if (naocl.length && naocl.every((e) => e.conc < IRRIGATION.naoclCommonConc.v[0])) {
    out.push(fb('info', `${P}: ${naocl[0].conc}% NaOCl dissolves tissue more slowly. Lower concentrations need more volume and contact time.`, IRRIGATION.naoclCommonConc.src, IRRIGATION.naoclCommonConc.loc));
  }
  if (edta.some((e) => e.conc !== IRRIGATION.edtaConc.v)) { choice -= 0.25; out.push(fb('warn', `${P}: use ${IRRIGATION.edtaConc.v}% EDTA.`, IRRIGATION.edtaConc.src, IRRIGATION.edtaConc.loc)); }
  if (ev.some((e) => e.irrigant === 'chx' && e.conc !== IRRIGATION.chxConc.v)) { choice -= 0.25; out.push(fb('warn', `${P}: chlorhexidine is used at ${IRRIGATION.chxConc.v}%.`, IRRIGATION.chxConc.src)); }

  /* ---- order of use ---- */
  let order = 1;
  let precipitate = false, edtaChx = false;
  let last: IrrigationEvent['irrigant'] | null = null;
  for (const e of ev) {
    if ((e.irrigant === 'chx' && last === 'naocl') || (e.irrigant === 'naocl' && last === 'chx')) precipitate = true;
    if (e.irrigant === 'chx' && last === 'edta') edtaChx = true;
    last = e.irrigant;
  }
  if (!naocl.length) {
    order = 0;
    out.push(fb('error', `${P}: no sodium hypochlorite. It is the only irrigant here that dissolves pulp tissue; use it throughout.`, IRRIGANTS.naocl.role.src, IRRIGANTS.naocl.role.loc));
  } else {
    const firstNaocl = ev.findIndex((e) => e.irrigant === 'naocl');
    const firstEdta = ev.findIndex((e) => e.irrigant === 'edta');
    if (firstEdta >= 0 && firstEdta < firstNaocl) {
      order -= 0.2;
      out.push(fb('warn', `${P}: EDTA came before NaOCl. NaOCl first (during and after shaping), then EDTA to lift the smear layer instrumentation left.`, IRRIGANTS.edta.role.src, IRRIGANTS.edta.role.loc));
    }
    if (firstEdta < 0) {
      order -= 0.3;
      out.push(fb('warn', `${P}: no ${IRRIGATION.edtaConc.v}% EDTA. The smear layer stays on the walls and blocks the tubules and sealer.`, IRRIGANTS.edta.role.src, IRRIGANTS.edta.role.loc));
    }
  }
  if (precipitate) {
    order -= 0.6;
    out.push(fb('error', `${P}: NaOCl met chlorhexidine with no saline rinse between. ${IRRIGATION.precipitate.v}`, IRRIGATION.precipitate.src, IRRIGATION.precipitate.loc));
  } else if (ev.some((e) => e.irrigant === 'chx')) {
    out.push(fb('good', `${P}: saline rinse before chlorhexidine, so no precipitate formed.`, IRRIGATION.precipitate.src, IRRIGATION.precipitate.loc));
  }
  if (edtaChx) {
    order -= 0.2;
    out.push(fb('warn', `${P}: ${IRRIGATION.edtaChx.v}`, IRRIGATION.edtaChx.src, IRRIGATION.edtaChx.loc));
  }
  if (naocl.length && !precipitate && order >= 0.99) out.push(fb('good', `${P}: NaOCl, then ${IRRIGATION.edtaConc.v}% EDTA, in the right order.`, 'COHEN', 'Irrigation protocol'));
  order = clamp01(order);

  /* ---- needle: type, depth, binding ---- */
  const [idLo, idHi] = idealNeedleBand(c.prep, 'sideVented30');
  const openEnded = ev.some((e) => !NEEDLES[e.needle].closedTip);
  const typeScore = openEnded ? 0.5 : 1;
  if (openEnded) out.push(fb('warn', `${P}: open-ended needle. It jets irrigant towards the apex; a closed-tip side-vented ${NEEDLES.sideVented30.label} needle is safer.`, 'COHEN', 'Irrigation safety'));
  const depthScores = ev.map((e) => {
    const [lo, hi] = idealNeedleBand(c.prep, e.needle);
    if (e.depthShortOfWL < IRRIGATION.needleShortOfWL.v[0]) return 0.3;
    return band(e.depthShortOfWL, lo, hi, IRRIGATION.needleDepthSoftMm.v);
  });
  const depthScore = depthScores.reduce((s, x) => s + x, 0) / depthScores.length;
  const tooDeep = ev.filter((e) => e.depthShortOfWL < IRRIGATION.needleShortOfWL.v[0]);
  const tooShallow = ev.filter((e, i) => depthScores[i] < 1 && e.depthShortOfWL > idHi);
  const bound = ev.some((e) => e.bound);
  if (tooDeep.length) out.push(fb('error', `${P}: needle ${tooDeep.some((e) => e.depthShortOfWL <= 0) ? 'at or past WL' : 'less than 1 mm short of WL'}. Keep it ${IRRIGATION.needleShortOfWL.v[0]}-${IRRIGATION.needleShortOfWL.v[1]} mm short so irrigant cannot be pushed out of the apex.`, IRRIGATION.needleShortOfWL.src, IRRIGATION.needleShortOfWL.loc));
  if (tooShallow.length) out.push(fb('warn', `${P}: needle too far back (${Math.max(...tooShallow.map((e) => e.depthShortOfWL))} mm short). Fresh irrigant reaches only about ${IRRIGATION.exchangeBeyondTipMm.v} mm past a side-vented tip, so the apical third is not refreshed.`, IRRIGATION.exchangeBeyondTipMm.src, IRRIGATION.exchangeBeyondTipMm.loc));
  if (bound) out.push(fb('error', `${P}: needle bound in the canal. Withdraw until it moves freely before you press the plunger.`, IRRIGATION.needleShortOfWL.src, IRRIGATION.needleShortOfWL.loc));
  if (!tooDeep.length && !tooShallow.length && !bound) out.push(fb('good', `${P}: needle loose, ${idLo === idHi ? idLo : `${idLo}-${idHi}`} mm short of WL.`, IRRIGATION.needleShortOfWL.src, IRRIGATION.needleShortOfWL.loc));
  if (idLo > IRRIGATION.needleShortOfWL.v[1]) out.push(fb('info', `${P}: the preparation (#${c.prep.size}/.${String(Math.round(c.prep.taper * 100)).padStart(2, '0')}) is too narrow for a ${NEEDLES.sideVented30.label} needle to sit loose within 2 mm of WL; it stays loose from ${idLo} mm. A larger apical size or taper improves apical irrigation.`, 'COHEN', 'Irrigation: delivery and fluid dynamics'));
  const needle = 0.3 * typeScore + 0.5 * depthScore + 0.2 * (bound ? 0 : 1);

  /* ---- volume and contact time ---- */
  const naoclTarget = IRRIGATION.naoclMinMlPerCanal.v;
  const naoclVol = clamp01(naoclMl / naoclTarget);
  if (naocl.length && naoclMl < naoclTarget) out.push(fb('warn', `${P}: ${naoclMl} ml NaOCl. Use at least ${naoclTarget} ml per canal in the final irrigation.`, IRRIGATION.naoclMinMlPerCanal.src));
  else if (naocl.length) out.push(fb('good', `${P}: ${naoclMl} ml NaOCl, copious.`, IRRIGATION.naoclMinMlPerCanal.src));
  let edtaVol = 0;
  if (edta.length) {
    const [mLo, mHi] = IRRIGATION.edtaMlPerCanal.v;
    const [tLo, tHi] = IRRIGATION.edtaMinutes.v;
    const ml = band(edtaMl, mLo, mHi, 1);
    const t = band(edtaMinutes, tLo, tHi, 2);
    edtaVol = 0.5 * ml + 0.5 * t;
    if (edtaMinutes >= IRRIGATION.edtaErosionMinutes.v) { edtaVol = 0; out.push(fb('error', `${P}: EDTA left ${edtaMinutes} min. Long chelation erodes peritubular and intertubular dentin.`, IRRIGATION.edtaErosionMinutes.src, IRRIGATION.edtaErosionMinutes.loc)); }
    else if (edtaMinutes > tHi) out.push(fb('warn', `${P}: EDTA ${edtaMinutes} min. About ${tLo} min removes the smear layer; longer starts to erode dentin.`, IRRIGATION.edtaMinutes.src, IRRIGATION.edtaMinutes.loc));
    else if (edtaMinutes < tLo) out.push(fb('warn', `${P}: EDTA for under ${tLo} min. Leave it about ${tLo} min to remove the smear layer.`, IRRIGATION.edtaMinutes.src, IRRIGATION.edtaMinutes.loc));
    if (ml < 1) out.push(fb('warn', `${P}: ${edtaMl} ml EDTA. ${mLo}-${mHi} ml per canal is enough.`, IRRIGATION.edtaMlPerCanal.src));
  }
  const volume = 0.7 * naoclVol + 0.3 * edtaVol;

  /* ---- activation ---- */
  const act = (e: IrrigationEvent) => (e.activation === 'ultrasonic' || e.activation === 'sonic' ? 1 : e.activation === 'manualDynamic' ? 0.7 : 0);
  const main = ev.filter((e) => e.irrigant === 'naocl' || e.irrigant === 'edta');
  const activation = Math.max(0, ...main.map(act), ...ev.filter((e) => e.irrigant === 'chx').map((e) => act(e) * 0.5));
  const activated = activation > 0;
  if (activation >= 1) out.push(fb('good', `${P}: final irrigant activated.`, IRRIGATION.activationBenefit.src, IRRIGATION.activationBenefit.loc));
  else if (activated) out.push(fb('info', `${P}: activation helped; passive ultrasonic or sonic activation of NaOCl or EDTA reaches irregularities better.`, IRRIGATION.activationBenefit.src, IRRIGATION.activationBenefit.loc));
  else out.push(fb('warn', `${P}: irrigant not activated. ${IRRIGATION.activationBenefit.v}`, IRRIGATION.activationBenefit.src, IRRIGATION.activationBenefit.loc));

  /* ---- safety: hypochlorite accident ---- */
  const risks = ev.map((e) => deliveryRisk(e));
  const maxRisk = clamp01(Math.max(0, ...risks));
  const accident = ev.some((e, i) => e.irrigant === 'naocl' && risks[i] >= 1);
  const otherExtrusion = !accident && ev.some((e, i) => e.irrigant !== 'naocl' && e.irrigant !== 'saline' && risks[i] >= 1);
  if (accident) {
    out.push(fb('error', `${P}: hypochlorite accident. NaOCl was forced past the apex (${bound ? 'needle bound' : 'needle at or near WL'}${ev.some((e) => e.pressure === 'forceful') ? ', forceful pressure' : ''}). ${IRRIGATION.accidentSigns.v}`, IRRIGATION.accidentSigns.src, IRRIGATION.accidentSigns.loc));
    out.push(fb('info', `Management: ${IRRIGATION.accidentManagement.v}`, IRRIGATION.accidentManagement.src, IRRIGATION.accidentManagement.loc));
  } else if (otherExtrusion) {
    out.push(fb('warn', `${P}: irrigant pushed past the apex (bound needle or forceful pressure). With NaOCl this would be a hypochlorite accident.`, IRRIGATION.accidentRisk.src, IRRIGATION.accidentRisk.loc));
  } else if (ev.some((e) => e.pressure === 'forceful')) {
    out.push(fb('warn', `${P}: forceful syringe pressure. Press gently and keep the needle moving.`, IRRIGATION.accidentRisk.src, IRRIGATION.accidentRisk.loc));
  } else if (maxRisk === 0) {
    out.push(fb('good', `${P}: gentle pressure with a loose needle, no extrusion risk.`, IRRIGATION.accidentRisk.src, IRRIGATION.accidentRisk.loc));
  }
  const safety = accident ? 0 : 1 - maxRisk;

  const parts = { choice: clamp01(choice), order, needle, volume, activation, safety };
  const W = { choice: 10, order: 20, needle: 20, volume: 20, activation: 10, safety: 20 };
  const total = (Object.keys(W) as (keyof typeof W)[]).reduce((s, k) => s + W[k] * parts[k], 0) / 100;
  return { naoclMl, edtaMl, edtaMinutes, precipitate, edtaChx, bound, accident, maxRisk, activated, parts, score: Math.round(total * 100), feedback: out };
}

export function gradeIrrigation(canals: IrrCanalInput[]): StepResult & { outcomes: Record<string, IrrCanalOutcome> } {
  const outcomes: Record<string, IrrCanalOutcome> = {};
  for (const c of canals) outcomes[c.id] = analyseIrrigation(c);
  const list = Object.values(outcomes);
  let score = list.length ? Math.round(list.reduce((s, o) => s + o.score, 0) / list.length) : 0;
  const accident = list.some((o) => o.accident);
  if (accident) score = Math.min(score, IRRIGATION.accidentScoreCap.v);
  const feedback: Feedback[] = list.flatMap((o) => o.feedback);
  if (canals.some((c) => c.assumed.wl || c.assumed.shape)) {
    feedback.push(fb('info', 'Working length or the prepared shape was not recorded in an earlier step for every canal, so a textbook default was assumed.', IRRIGATION.assumedPrepTaper.src));
  }
  const rank: Record<Feedback['level'], number> = { error: 0, warn: 1, good: 2, info: 3 };
  feedback.sort((a, b) => rank[a.level] - rank[b.level]);
  return { score, feedback, outcomes };
}

/** the textbook protocol for one canal ("show me") */
export function idealProtocol(c: Pick<IrrCanalInput, 'id' | 'prep'>): IrrigationEvent[] {
  const [lo] = idealNeedleBand(c.prep, 'sideVented30');
  const base = { needle: 'sideVented30' as const, depthShortOfWL: lo, bound: false, pressure: 'gentle' as const, canalId: c.id };
  return [
    { ...base, irrigant: 'naocl', conc: IRRIGANTS.naocl.defaultConc, volumeMl: IRRIGATION.naoclMinMlPerCanal.v, activation: 'none' },
    { ...base, irrigant: 'edta', conc: IRRIGATION.edtaConc.v, volumeMl: IRRIGATION.edtaMlPerCanal.v[0], minutes: IRRIGATION.edtaMinutes.v[0], activation: 'none' },
    { ...base, irrigant: 'naocl', conc: IRRIGANTS.naocl.defaultConc, volumeMl: 2, activation: 'ultrasonic' },
    { ...base, irrigant: 'saline', conc: IRRIGANTS.saline.defaultConc, volumeMl: 2, activation: 'none' },
    { ...base, irrigant: 'chx', conc: IRRIGATION.chxConc.v, volumeMl: 2, activation: 'none' },
  ];
}
