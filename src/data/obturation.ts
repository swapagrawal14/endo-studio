/**
 * Clinical constants for drying, master cone fit, obturation and the coronal seal (steps 08-10).
 * Every value carries its source. Values we had to model (no single textbook figure) say so in
 * `note` and are listed in REVIEW.md for sign-off. Shared values that already live in
 * `clinical.ts` (spreader depth, down-pack depth, temporary thickness, orifice barrier,
 * cuspal coverage) are re-used from there, not duplicated.
 */
import type { Cited } from '../core/types';

export const OBTURATION = {
  /* ---------------- Drying ---------------- */
  paperPointToWL: {
    v: true, src: 'GROSSMAN', loc: 'Obturation: preparation of the canal for filling',
    note: 'Dry with sterile paper points measured to working length until a point comes out dry. A point carried past WL irritates the periapical tissues.',
  } as Cited<boolean>,
  paperPointUptake: {
    v: 0.55, src: 'GROSSMAN',
    note: 'MODELLED: each paper point removes ~55% of the fluid left in the canal, so a canal that was just irrigated needs 3-5 points. Grossman gives the end point (a dry point), not a count.',
  } as Cited<number>,
  dryThreshold: {
    v: 0.06, src: 'GROSSMAN',
    note: 'MODELLED: a point that picks up less than this fraction of the starting moisture reads as dry.',
  } as Cited<number>,
  bloodOnPointMeansLongWL: {
    v: true, src: 'COHEN', loc: 'Obturation: canal drying',
    note: 'Blood or exudate on the tip of the last paper point suggests the canal was prepared past the constriction or there is persistent periapical exudate.',
  } as Cited<boolean>,
  bioceramicMoistureTolerant: {
    v: true, src: 'COHEN', loc: 'Root canal sealers: calcium silicate (bioceramic)',
    note: 'Calcium silicate (hydraulic) sealers need some moisture to set, so the canal is dried but not desiccated. Other sealers need a dry canal.',
  } as Cited<boolean>,

  /* ---------------- Master cone ---------------- */
  coneWithinWLMm: {
    v: 0.5, src: 'GROSSMAN', loc: 'Master cone selection',
    note: 'The master cone should reach WL (up to 0.5 mm short is accepted) and show tug-back.',
  } as Cited<number>,
  coneTrimMm: {
    v: 0.5, src: 'GROSSMAN', loc: 'Master cone selection',
    note: 'If the cone goes past WL, cut 0.5-1 mm off the tip (or choose the next size) and refit.',
  } as Cited<number>,
  coneTaperNotOverPrep: {
    v: true, src: 'COHEN', loc: 'Obturation: master cone',
    note: 'A cone more tapered than the preparation binds coronally and gives a false tug-back while the tip stays short.',
  } as Cited<boolean>,
  constrictionDiameterMm: {
    v: 0.22, src: 'KUTTLER',
    note: 'Kuttler: mean minor diameter 0.224 mm (age 18-25) and 0.210 mm (55+); major foramen ~0.5-0.68 mm, ~0.5-0.66 mm beyond the constriction.',
  } as Cited<number>,
  foramenDiameterMm: { v: 0.5, src: 'KUTTLER', note: 'Mean major diameter of the foramen ~0.50 mm (young) to 0.68 mm (older).' } as Cited<number>,
  constrictionToForamenMm: { v: 0.5, src: 'KUTTLER', note: 'Mean distance from the minor diameter to the major foramen ~0.52 mm (young), 0.66 mm (older).' } as Cited<number>,
  apicalStopLostPastConstrictionMm: {
    v: 0.25, src: 'COHEN', loc: 'Working length: apical stop',
    note: 'MODELLED threshold: preparing more than ~0.25 mm past the constriction destroys the apical stop, so cones and filling go long.',
  } as Cited<number>,
  buckleMaxConeSize: {
    v: 25, src: 'GROSSMAN', loc: 'Master cone selection',
    note: 'MODELLED: fine gutta-percha cones (ISO 25 and below) buckle when pushed against resistance (a ledge or a too-narrow canal); larger cones simply stop.',
  } as Cited<number>,
  bucklePushMm: { v: 1.0, src: 'GROSSMAN', note: 'MODELLED: pushing a fine cone more than 1 mm past where it binds buckles it.' } as Cited<number>,
  ledgeBlockShortOfWLMm: { v: 1.5, src: 'COHEN', loc: 'Procedural errors: ledges', note: 'MODELLED position of a ledge, 1.5 mm short of WL, where cones catch.' } as Cited<number>,
  apicalBindZoneMm: { v: 1.5, src: 'GROSSMAN', note: 'MODELLED: tug-back is "apical" when the cone binds within 1.5 mm of its tip.' } as Cited<number>,

  /* ---------------- Sealer ---------------- */
  sealerCoatsWalls: {
    v: 'Coat the canal walls lightly; sealer fills voids and lateral canals, gutta-percha is the core', src: 'GROSSMAN', loc: 'Root canal sealers',
  } as Cited<string>,
  lentuloShortOfWLMm: {
    v: [1, 2] as [number, number], src: 'INGLE', loc: 'Obturation: sealer placement',
    note: 'Lentulo spiral run slowly, short of WL. Please confirm the figure your department teaches.',
  } as Cited<[number, number]>,
  sealerPuffMinorSignificance: {
    v: true, src: 'COHEN', loc: 'Obturation: evaluation',
    note: 'A small sealer puff past the apex is common, especially with warm techniques, and usually resorbs; gross extrusion of gutta-percha is a more serious error.',
  } as Cited<boolean>,
  bioceramicHeatCaution: {
    v: true, src: 'COHEN', loc: 'Root canal sealers: calcium silicate',
    note: 'Most calcium silicate sealers are made for cold / single-cone or cold lateral use; heat from warm vertical compaction can reduce their flow and setting. Check the manufacturer.',
  } as Cited<boolean>,
  eugenolInhibitsResin: {
    v: true, src: 'STURDEVANT', loc: 'Bonding: contaminants',
    note: 'Eugenol (ZOE sealer, IRM) left on the chamber walls inhibits resin polymerisation; clean with alcohol before bonding.',
  } as Cited<boolean>,

  /* ---------------- Lateral condensation ---------------- */
  accessoryAdvanceMm: {
    v: 1.5, src: 'GROSSMAN', loc: 'Lateral condensation',
    note: 'MODELLED: each spreader insertion + accessory cone fills ~1.5 mm of the canal from apical to coronal, so 5-8 accessory cones fill a molar canal.',
  } as Cited<number>,
  lateralStopAtCoronalThird: {
    v: true, src: 'GROSSMAN', loc: 'Lateral condensation',
    note: 'Keep adding accessory cones until the spreader no longer goes beyond the coronal (cervical) third; then sear off at the orifice and condense vertically.',
  } as Cited<boolean>,
  searAtOrifice: {
    v: true, src: 'GROSSMAN', loc: 'Lateral condensation',
    note: 'Excess gutta-percha is seared off at the orifice with a heated instrument and the soft mass compacted vertically with a plugger.',
  } as Cited<boolean>,

  /* ---------------- Warm vertical ---------------- */
  pluggerTipMm: {
    v: 0.5, src: 'COHEN', loc: 'Warm vertical compaction / continuous wave',
    note: 'MODELLED from a fine-medium heat plugger (~0.5 mm tip). It needs a continuously tapered preparation (≥ .04-.06) to reach 4-5 mm from WL.',
  } as Cited<number>,
  holdPressureSec: {
    v: [5, 10] as [number, number], src: 'COHEN', loc: 'Continuous wave of condensation',
    note: 'After the down-pack, hold firm apical pressure for about 5-10 s while the gutta-percha cools, to offset shrinkage.',
  } as Cited<[number, number]>,
  backfillIncrementMm: {
    v: [3, 5] as [number, number], src: 'COHEN', loc: 'Warm vertical compaction: backfill',
    note: 'Backfill with thermoplasticised gutta-percha in short increments (about 3-5 mm), compacting each one. Please confirm your department\u2019s figure.',
  } as Cited<[number, number]>,
  downpackTooDeepMm: {
    v: 3, src: 'COHEN',
    note: 'MODELLED: heat applied closer than ~3 mm to WL risks pushing softened gutta-percha past the apex and heating the PDL.',
  } as Cited<number>,
  downpackTooShallowMm: {
    v: 6, src: 'COHEN',
    note: 'MODELLED: a down-pack stopping more than ~6 mm short of WL leaves the apical gutta-percha unadapted.',
  } as Cited<number>,

  /* ---------------- Evaluation ---------------- */
  fillIdealShortOfApexMm: {
    v: [0.5, 1] as [number, number], src: 'GROSSMAN', loc: 'Obturation: evaluation of the root filling',
    note: 'The filling should end at the apical constriction, about 0.5-1 mm short of the radiographic apex. Flush (0-0.5 mm) is accepted; clinical.ts holds the wider 0-2 mm acceptable band.',
  } as Cited<[number, number]>,
  denseFillNoVoids: {
    v: true, src: 'COHEN', loc: 'Obturation: radiographic evaluation',
    note: 'A good fill is dense and homogeneous, follows the canal with a continuous taper, and shows no voids or gaps against the walls.',
  } as Cited<boolean>,
  minTaperForWarm: {
    v: 0.04, src: 'COHEN', loc: 'Shaping objectives',
    note: 'A continuously tapering preparation (≥ .04) lets pluggers and spreaders reach the apical third.',
  } as Cited<number>,

  /* ---------------- Coronal seal & restoration ---------------- */
  cleanChamber: {
    v: true, src: 'GROSSMAN', loc: 'Obturation: final steps',
    note: 'Remove gutta-percha and sealer from the pulp chamber (to below the CEJ in anterior teeth) and clean it with alcohol, to prevent crown discolouration and allow bonding.',
  } as Cited<boolean>,
  coronalLeakage: {
    v: true, src: 'COHEN', loc: 'Restoration of the endodontically treated tooth',
    note: 'Root fillings exposed to saliva are recontaminated within weeks; the quality of the coronal restoration affects periapical health as much as the root filling (Ray & Trope 1995). Place the definitive restoration as soon as possible.',
  } as Cited<boolean>,
  barrierMaterials: {
    v: ['gic', 'rmgic', 'flowable', 'mta'] as string[], src: 'COHEN', loc: 'Intra-orifice barriers',
    note: 'Glass ionomer, resin-modified glass ionomer, flowable composite or calcium silicate (MTA) barriers over the orifices.',
  } as Cited<string[]>,
  cuspalCoverageAnteriorNotRoutine: {
    v: true, src: 'COHEN', loc: 'Restoration of the endodontically treated tooth',
    note: 'An anterior tooth with intact marginal ridges and only a conservative access is restored with bonded composite; a crown is not needed routinely.',
  } as Cited<boolean>,
  gpCutBelowOrificeMm: {
    v: [1, 2] as [number, number], src: 'GROSSMAN', loc: 'Obturation: final steps',
    note: 'Sear the gutta-percha at the orifices, or 1-2 mm below them, and condense it vertically; in anterior teeth take it below the CEJ so it cannot show through the crown. Please confirm your department\u2019s figure.',
  } as Cited<[number, number]>,
  gpCutTooDeepMm: {
    v: 4, src: 'COHEN', loc: 'Intra-orifice barriers',
    note: 'MODELLED: removing more than ~4 mm of gutta-percha for a barrier is unnecessary when no post is planned and thins the coronal root filling.',
  } as Cited<number>,
  barrierFloorLayerMm: {
    v: 1, src: 'COHEN', loc: 'Intra-orifice barriers',
    note: 'MODELLED: the barrier material is also run ~1 mm over the chamber floor, so its total thickness = depth below the orifice + 1 mm.',
  } as Cited<number>,
  tempSealMaxGradedMm: {
    v: 6, src: 'GROSSMAN', loc: 'Temporary restorations',
    note: 'MODELLED upper end of the graded temporary thickness band (3.5-6 mm), leaving room for a cotton pellet.',
  } as Cited<number>,
  amalgamNotAnterior: {
    v: true, src: 'STURDEVANT', loc: 'Amalgam: indications',
    note: 'Amalgam is not used to restore the lingual access of anterior teeth (aesthetics, discolouration); bonded composite is used.',
  } as Cited<boolean>,
  crownSurvival: {
    v: true, src: 'COHEN', loc: 'Restoration of the endodontically treated tooth',
    note: 'Posterior root-filled teeth without cuspal coverage fail (fracture) far more often; crowned molars and premolars survive markedly longer (Aquilino & Caplan 2002).',
  } as Cited<boolean>,
} as const;

/** GP cone sizes on the tray (ISO). */
export const GP_SIZES = [15, 20, 25, 30, 35, 40, 45, 50, 55, 60];
export const GP_TAPERS = [0.02, 0.04, 0.06];

export const SEALERS = [
  { id: 'zoe', label: 'Zinc oxide eugenol', note: "Grossman's sealer type. Slow set; eugenol interferes with resin bonding." },
  { id: 'epoxy', label: 'Epoxy resin (AH Plus type)', note: 'Low solubility, good flow, works with any technique.' },
  { id: 'bioceramic', label: 'Calcium silicate (bioceramic)', note: 'Hydraulic, biocompatible. Made for cold techniques.' },
  { id: 'calciumHydroxide', label: 'Calcium hydroxide based', note: 'Biocompatible but more soluble over time.' },
] as const;

export const SEALER_APPLICATION = [
  { id: 'cone', label: 'Coat the master cone', note: 'Butter the apical third of the cone and pump it gently to WL.' },
  { id: 'lentulo', label: 'Lentulo spiral', note: 'Slow speed, short of WL, then withdraw while running.' },
  { id: 'file', label: 'Last file, anticlockwise', note: 'Carry sealer on the MAF and spin it anticlockwise.' },
] as const;

export const CORES = [
  { id: 'temporaryOnly', label: 'Temporary only', note: 'Cotton pellet + at least 3.5 mm of Cavit / IRM until the definitive restoration.' },
  { id: 'composite', label: 'Bonded composite core', note: 'Seals and bonds; needs a clean, eugenol-free chamber.' },
  { id: 'amalgamCore', label: 'Amalgam core', note: 'Packed into the chamber (and orifices) for a posterior core.' },
] as const;

export const COVERAGE = [
  { id: 'crown', label: 'Full crown' },
  { id: 'onlay', label: 'Onlay (cuspal coverage)' },
  { id: 'none', label: 'Direct restoration only' },
  { id: 'postCoreCrown', label: 'Post, core and crown' },
] as const;

export const BARRIERS = [
  { id: 'none', label: 'No barrier' },
  { id: 'gic', label: 'Glass ionomer' },
  { id: 'rmgic', label: 'RMGIC' },
  { id: 'flowable', label: 'Flowable composite' },
  { id: 'mta', label: 'MTA' },
] as const;
