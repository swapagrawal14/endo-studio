# Endo Studio: clinical review checklist (for Swapnil)

Being written alongside the steps. Every value in `src/data/` will be listed here for sign-off.

## Steps 08-10: cone fit, obturation, coronal seal

Values live in `src/data/obturation.ts` (`OBTURATION.*`) unless another file is named. Lines marked MODELLED are our simplification, not a textbook figure.

### 08 Drying and master cone fit
- [ ] `data/obturation.ts` `OBTURATION.paperPointToWL`: paper points measured to WL until one comes out dry (Grossman 14e, obturation: preparing the canal).
- [ ] `data/obturation.ts` `OBTURATION.paperPointUptake` = 0.55 and `dryThreshold` = 0.06: MODELLED so an irrigated canal needs ~4 points (wet, wet, damp, dry). Real counts vary.
- [ ] `data/obturation.ts` `OBTURATION.bloodOnPointMeansLongWL`: blood on the paper point tip read as WL past the constriction (Cohen 12e). Shown when WL > canal terminus.
- [ ] `data/obturation.ts` `OBTURATION.coneWithinWLMm` = 0.5: cone accepted at WL or up to 0.5 mm short, with tug-back (Grossman 14e, master cone selection). Same rule as `clinical.ts` `masterConeTugBack`.
- [ ] `data/obturation.ts` `OBTURATION.coneTrimMm` = 0.5: trim 0.5-1 mm off a long cone, or take the next size (Grossman 14e).
- [ ] `data/obturation.ts` `OBTURATION.coneTaperNotOverPrep`: cone taper above the preparation taper binds coronally, false tug-back (Cohen 12e).
- [ ] `data/obturation.ts` `OBTURATION.constrictionDiameterMm` = 0.22, `foramenDiameterMm` = 0.5, `constrictionToForamenMm` = 0.5 (Kuttler 1955 means). Used to decide whether a cone smaller than the MAF slips past WL.
- [ ] `data/obturation.ts` `OBTURATION.apicalStopLostPastConstrictionMm` = 0.25: MODELLED; prepared more than this past the constriction = apical stop lost.
- [ ] `data/obturation.ts` `OBTURATION.buckleMaxConeSize` = 25 and `bucklePushMm` = 1.0: MODELLED; a cone #25 or finer pushed >1 mm past where it catches buckles.
- [ ] `data/obturation.ts` `OBTURATION.ledgeBlockShortOfWLMm` = 1.5: MODELLED position where a ledge (from step 06) stops cones.
- [ ] `data/obturation.ts` `OBTURATION.apicalBindZoneMm` = 1.5: MODELLED; binding within 1.5 mm of the cone tip counts as apical tug-back.
- [ ] `modules/rct/steps/08-cone-fit/ctx.ts` `canalContexts`: when steps 05/06 did not record a canal, WL defaults to the middle of `clinical.ts` `wlShortOfRadiographicApex` and the preparation to the smallest `mafRange` size at .04 taper (flagged as assumed in feedback).
- [ ] `modules/rct/steps/08-cone-fit/grade.ts` weights: dry 20, cone position 35, size/taper 15, tug-back checked 10, film taken and read 20 (our grading choice).

### 09 Obturation
- [ ] `data/obturation.ts` `SEALERS`: ZOE, epoxy resin, calcium silicate, calcium hydroxide; notes per sealer (Grossman 14e / Cohen 12e sealer chapters).
- [ ] `data/obturation.ts` `OBTURATION.lentuloShortOfWLMm` = [1, 2] (Ingle 7e): please confirm the figure your department teaches.
- [ ] `data/obturation.ts` `OBTURATION.bioceramicMoistureTolerant` and `bioceramicHeatCaution` (Cohen 12e): bioceramic sealer tolerates a slightly moist canal; heat from warm vertical flagged as a caution.
- [ ] `data/obturation.ts` `OBTURATION.sealerPuffMinorSignificance` (Cohen 12e): a small sealer puff graded as a minor deduction, gross GP extrusion as a major one.
- [ ] `data/clinical.ts` `CLINICAL.spreaderShortOfWL` = [1, 2] (Grossman 14e): first spreader insertion 1-2 mm short of WL. Closer than 1 mm graded as a vertical root fracture / cone displacement risk (our grading).
- [ ] `data/obturation.ts` `OBTURATION.accessoryAdvanceMm` = 1.5: MODELLED; each accessory cone fills ~1.5 mm, so 5-8 cones for a molar canal.
- [ ] `data/obturation.ts` `OBTURATION.lateralStopAtCoronalThird` and `searAtOrifice` (Grossman 14e): stop when the spreader cannot pass the coronal third, sear at the orifice, condense vertically.
- [ ] `data/clinical.ts` `CLINICAL.downpackShortOfWL` = [4, 5] (Cohen 12e): down-pack depth. `OBTURATION.downpackTooDeepMm` = 3 and `downpackTooShallowMm` = 6 are MODELLED limits.
- [ ] `data/obturation.ts` `OBTURATION.pluggerTipMm` = 0.5: MODELLED fine-medium heat plugger; with a .02 preparation it cannot reach the down-pack depth.
- [ ] `data/obturation.ts` `OBTURATION.holdPressureSec` = [5, 10] (Cohen 12e continuous wave): please confirm.
- [ ] `data/obturation.ts` `OBTURATION.backfillIncrementMm` = [3, 5] (Cohen 12e): please confirm your department's figure.
- [ ] `data/obturation.ts` `OBTURATION.fillIdealShortOfApexMm` = [0.5, 1] (Grossman 14e): ideal end of the fill. Graded: 0.5-1 mm short full marks, flush (0-0.5) 90%, 1-2 mm short 75% (inside `clinical.ts` `acceptableObturationShortMm` 0-2), more than 2 mm short underfill, past the apex overextension.
- [ ] `data/obturation.ts` `OBTURATION.minTaperForWarm` = .04 (Cohen 12e shaping objectives): taper criterion on the post-obturation film.
- [ ] `modules/rct/steps/09-obturation/model.ts` void rules: MODELLED (missing accessory cones, a too-shallow first spreader, a wet non-bioceramic canal, skipped vertical condensation, uncompacted or long backfill increments each add a void).

### 10 Access seal and restoration
- [ ] `data/obturation.ts` `OBTURATION.cleanChamber` (Grossman 14e): remove GP and sealer from the chamber (below the CEJ in anteriors), alcohol wipe.
- [ ] `data/obturation.ts` `OBTURATION.eugenolInhibitsResin` (Sturdevant 7e): ZOE sealer left in the chamber under a bonded composite flagged.
- [ ] `data/clinical.ts` `CLINICAL.orificeBarrierMm` = [2, 3] and `data/obturation.ts` `OBTURATION.barrierMaterials` (Cohen 12e): barrier depth and materials.
- [ ] `data/clinical.ts` `CLINICAL.tempSealMinMm` = 3.5 (Grossman 14e): minimum temporary thickness.
- [ ] `data/obturation.ts` `OBTURATION.coronalLeakage` (Cohen 12e, Ray & Trope 1995): definitive restoration as soon as possible; temporary-only graded lower.
- [ ] `data/clinical.ts` `CLINICAL.posteriorCuspalCoverage` and `data/obturation.ts` `OBTURATION.crownSurvival` (Cohen 12e, Aquilino & Caplan 2002): posterior teeth advised crown or onlay.
- [ ] `data/obturation.ts` `OBTURATION.cuspalCoverageAnteriorNotRoutine` (Cohen 12e): anterior with conservative access restored with composite, crown not routine. Our scenarios assume intact marginal ridges.
- [ ] `data/clinical.ts` `CLINICAL.postOnlyIfNeeded` (Cohen 12e): a post graded as unnecessary in our scenarios (enough coronal structure assumed).
