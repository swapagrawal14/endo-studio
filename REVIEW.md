# Endo Studio: clinical review checklist

For Dr. Swapnil Agrawal, BDS. Every clinical number the simulator teaches or grades against is listed here for sign-off, organised by module and step.

How to read it:
- Each line names where the value lives (`src/data/...` or a grading file) and its source. Values live in `src/data/` as `Cited<T>` entries; the source list is `src/data/citations.ts`.
- **MODELLED** means our simplification or simulation value, not a textbook figure. **Our grading choice** means a weight, band or cap we chose; textbooks do not grade.
- "Please confirm" marks a figure that varies between departments or editions.
- Tick a box once the value is checked. If a value is wrong, change it in its data file: the UI text, grading and tests follow.

Contents: [Open questions](#open-questions-for-the-author) · [Scoring shared by all modules](#scoring-shared-by-all-modules) · [Root canal treatment](#module-root-canal-treatment) · [Anatomy data](#anatomy-data-all-modules) · [Radiograph](#radiograph-renderxrayts) · [Cavity preparation](#module-cavity-preparation) · [Pulp therapy](#module-pulp-therapy)

## Open questions for the author

These two need your answer before the cavity preparation grading is final:

1. **Class II axial depth: 0.2 mm or 0.5 mm into dentin?** `CAVITY.amalgamAxialIntoDentinMm` is set to 0.5 mm (Class II box, Class III/V amalgam). Sturdevant 7e also teaches 0.2 mm for a Class II box. The full-marks band `axialAcceptMm` = 0.1-0.9 mm is MODELLED wide enough to accept both until you decide. Which figure does your department teach?
2. **No. 330 bur head diameter.** `CAVITY.bur330` is modelled as 0.8 × 1.5 mm (same diameter as the 245, shorter head). Please confirm the 330 diameter; it sets the minimum isthmus the learner can cut with that bur.

Other values marked "please confirm" below (department-dependent): lentulo depth, continuous-wave hold time, backfill increment, GP cut below the orifice, haemostasis time limits, IPT liner materials, EDTA-CHX precipitate teaching, hypochlorite-accident management wording, 30G needle diameter, primary molar sizes, rubber dam clamp numbering, crown-down start size.

## Scoring shared by all modules

Itemised from `src/core/scoring.ts` (2026-12-14). All are our grading choices.
- [ ] Each step scores 0-100; the module score is the weighted mean of its step scores (`totalScore`), with the step weights listed under each module.
- [ ] Letter grades (`letter`): A+ "Textbook" ≥ 90, A ≥ 80, B ≥ 70, C ≥ 55, D below 55.
- [ ] Graded bands (`band(x, lo, hi, soft)`): full marks inside the textbook range, falling linearly to zero `soft` units outside it. Each band width below is ours.
- [ ] A step completed with "Show me" (the textbook demonstration) is capped at 60 (`demoResult`), so a learner cannot pass by watching.

## Module: root canal treatment

### Module weights
Itemised from `src/modules/rct/steps/*/index.ts` (2026-12-14).
- [ ] Step weights (our grading choice): case 10, isolation 6, access 16, canal location 12, working length 12, shaping 14, irrigation 10, cone fit 7, obturation 10, restoration 8.

### 01 Case and diagnosis
Itemised from the code (2026-12-14); not listed before.
- [ ] `data/scenarios.ts`: case histories, tests and IOPA findings with the expected AAE pulpal and apical diagnosis (AAE consensus terminology as used in Cohen 12e and Grossman 14e). Please check each scenario's answer.
- [ ] `steps/01-case/grade.ts` weights: pulpal diagnosis 50, apical diagnosis 35, pre-op IOPA read 15 (our grading choice).

### 02 Isolation
Itemised from the code (2026-12-14); not listed before.
- [ ] `data/clinical.ts` `CLAMPS` and `CLAMP_SOURCE`: W8A or #7 for molars, #2A for premolars, #9 for incisors and canines (Ivory/Hygenic series). Please confirm your kit numbering.
- [ ] `steps/02-isolation/grade.ts` weights: clamp fits 35, floss ligature 25, dam placed 25, dam sealed/inverted 15 (our grading choice).

### 03 Access cavity
Itemised from the code (2026-12-14); not listed before.
- [ ] `data/clinical.ts` `CLINICAL.chamberFloorAtCEJ` (Krasner & Rankow, law of the CEJ).
- [ ] `data/clinical.ts` `CLINICAL.floorGougeLimitMm` = 0.5 mm: deeper floor gouge graded as an error (Cohen 12e describes gouging; the 0.5 mm threshold is ours).
- [ ] `data/clinical.ts` `CLINICAL.remainingFurcationDentinMm` = 1.0 mm: less remaining dentin over the furcation graded as near-perforation (our threshold).
- [ ] `steps/03-access/grade.ts` outline: full marks at ≥ 55% overlap (IoU) with the textbook outline, falling to 0 at 10%; reduced by over-extension beyond 30% of removed dentin outside the outline. MODELLED.
- [ ] `steps/03-access/grade.ts` roof: full marks at ≥ 90% of the chamber roof removed, falling to 0 at 30%. MODELLED.
- [ ] `steps/03-access/grade.ts` weights: outline 25, roof removal 30, straight-line access 25, floor preserved 20; any perforation caps the step at 35 (our grading choice).

### 04 Canal location and negotiation
Itemised from the code (2026-12-14); not listed before.
- [ ] `data/clinical.ts` `CLINICAL.scoutFileSizes` = #08, #10, then #15 K-files (Cohen 12e, glide path).
- [ ] `steps/04-canal-location/grade.ts` `PRECURVE_DEG` = 15°: canals curved at or above this should be negotiated with a precurved file. MODELLED.
- [ ] `steps/04-canal-location/grade.ts` `catchRadius`: the explorer catches within the orifice radius + 0.6 mm (+ 0.45 mm for hidden canals such as MB2). MODELLED.
- [ ] Negotiation technique scored on four equal parts: scout size, watch-winding or balanced-force motion, precurving in a curve, not forced (our grading choice).
- [ ] `steps/04-canal-location/grade.ts` weights: canals found 45 (hidden canals count double), negotiation 40, missed probes 8 (full marks up to 4 misses, 0 at 14), coronal pulp extirpated first 7 (our grading choice).

### 05 Working length
Itemised from the code (2026-12-14); not listed before.
- [ ] `data/clinical.ts` `CLINICAL.wlShortOfRadiographicApex` = 0.5-1 mm (Grossman 14e). The ideal used by "Show me" is the middle of the band.
- [ ] `data/clinical.ts` `CLINICAL.foramenFromApex` = 0.5 mm (Kuttler mean; MODELLED as a fixed offset).
- [ ] `data/clinical.ts` `CLINICAL.apexLocatorTarget` = 0.5 mark / "APEX", then withdraw to the constriction (Cohen 12e). Our locator reads distance to the foramen.
- [ ] `data/clinical.ts` `CLINICAL.wlTolerance` = ±0.5 mm (our grading choice; also used in step 06).
- [ ] `steps/05-working-length/grade.ts`: WL inside 0.5-1 mm short = full marks, falling to 0 at 1 mm outside the band; any WL beyond the radiographic apex = 0 for that canal (our grading choice).
- [ ] `steps/05-working-length/grade.ts` weights: WL accuracy 70, confirmatory radiograph 15, apex locator used 15; more than 3 exposures −5 (ALARA, Cohen 12e; deduction is ours).

### 06 Cleaning and shaping
Values live in `src/data/shaping.ts` (`SHAPING.*`, `ROTARY_SET`) and `src/data/clinical.ts`.

- [ ] `clinical.ts` `mafAboveFirstBinding` = 3 sizes (Grossman 14e): MAF = first binding file + 3.
- [ ] `clinical.ts` `stepBackIncrementMm` = 1.0, `shaping.ts` `stepBackIncrementCurvedMm` = 0.5 (Grossman 14e); `stepBackFiles` = 3 (3-4 taught).
- [ ] `clinical.ts` `glidePathMinSize` = #15 before rotary NiTi (Cohen 12e).
- [ ] `shaping.ts` `crownDownStartSize` = #35 (Grossman 14e, crown-down pressureless). Departments vary.
- [ ] `shaping.ts` `ROTARY_SET`: generic progressive-taper set (SX, S1 17/.02, S2 20/.04, F1 20/.07, F2 25/.08, F3 30/.09). Tip sizes and apical tapers approximate; brand-neutral on purpose (Cohen 12e rotary NiTi).
- [ ] `shaping.ts` `moderateCurveDeg` = 10°, `severeCurveDeg` = 25° (Schneider 1971); `clinical.ts` `steelCurveLimitDeg` = 20° is MODELLED (where stiff steel starts to ledge/zip).
- [ ] `shaping.ts` `steelStiffFromSize` = #25: MODELLED; steel #25+ unprecurved or rotated in a curve straightens it.
- [ ] `shaping.ts` `transportationSignificantMm` = 0.3 mm (Wu et al. 2000, cited in Cohen 12e). Zip is flagged above this.
- [ ] `shaping.ts` `transportPerStepMm` = 0.06 mm per ISO step above #20 at 20°, scaled by angle; precurving and balanced force each ×0.4; SX taken deep in a curve +0.2 mm; past the foramen in a curve +0.2 mm; cap 1.5 mm. All MODELLED.
- [ ] Ledge rule MODELLED: curved canal (≥10°) and either a skipped ISO size or a forced steel file ≥#25.
- [ ] Separation risk MODELLED (separated at risk ≥ 1): rotated H-file 0.6 (+0.4 if forced); each forced file 0.25 (+0.15 in a curve ≥20°, total cap 0.6); reaming in a curve 0.15; rotary without glide path 0.5; skipped rotary file 0.35; severe curve 0.1. Any separation caps the step score at 50.
- [ ] `shaping.ts` `atWLToleranceMm` = 0.25 mm and `clinical.ts` `wlTolerance` = 0.5 mm over WL: our grading bands.
- [ ] `shaping.ts` `taperSampleShortMm` = 5 mm and `effectiveTaperRange` .02-.10: MODELLED summary of the prepared taper written to the canal record (used by steps 07-09).
- [ ] `shaping.ts` `FIRST_BINDING_SOURCE`: true first binding file per canal = low end of `teeth.ts` `mafRange` minus 3 sizes. MODELLED.
- [ ] `06-shaping/grade.ts` weights per canal: WL control 20, sequence/pattern 20 (×0.4 if a size skipped), MAF 15, first binding gauged 5, recapitulation 10, irrigation between files 10, procedural errors 10, separation risk 10 (our grading choice).
- [ ] `data/clinical.ts` `CLINICAL.scoutFileSizes`, `isoTaper` = .02 (ISO 3630, D16 = D0 + 0.32 mm) and `sizeJumpForLedge` = 1 skipped ISO size (Cohen 12e). Itemised 2026-12-14.

### 07 Irrigation
Values live in `src/data/irrigation.ts` (`IRRIGANTS`, `NEEDLES`, `IRRIGATION.*`) and `src/data/clinical.ts`.

- [ ] `IRRIGANTS.naocl.concs` offered: 0.5, 1, 2.5, 3, 5.25% (default 3%); `clinical.ts` `naoclConc` range 0.5-5.25% and `IRRIGATION.naoclCommonConc` 2.5-5.25% (Grossman 14e). Below 2.5% is an info note (more volume and time), not an error.
- [ ] `clinical.ts` `edtaConc` = 17% (Cohen 12e). `IRRIGATION.edtaMinutes` = 1-3 min accepted; `edtaErosionMinutes` = 10 min graded as an error (MODELLED threshold from the erosion note in Cohen).
- [ ] `IRRIGATION.edtaMlPerCanal` = 1-5 ml: MODELLED grading band.
- [ ] `clinical.ts` `chxConc` = 2% (Cohen 12e), optional final rinse.
- [ ] `IRRIGATION.precipitate` (Cohen 12e): NaOCl directly followed by CHX (or CHX by NaOCl) with no saline between = error; the brown precipitate is described as para-chloroaniline. Only saline is offered as the intermediate rinse (no distilled water or alcohol option).
- [ ] `IRRIGATION.edtaChx`: EDTA straight into CHX = white precipitate, graded as a warning only. Please confirm your department teaches this.
- [ ] Order rules MODELLED: no NaOCl = order score 0; EDTA before any NaOCl −0.2; no EDTA −0.3; NaOCl/CHX precipitate −0.6; EDTA/CHX −0.2. A final NaOCl rinse after EDTA is accepted, not required.
- [ ] `clinical.ts` `needleShortOfWL` = 1-2 mm, loose, gentle pressure (Cohen 12e).
- [ ] `clinical.ts` `needle30GOuterMm` = 0.31 mm and `NEEDLES.openEnded27.outerMm` = 0.41 mm (ISO 9626 regular wall). Please confirm.
- [ ] `IRRIGATION.needleClearanceMm` = 0.02 mm: MODELLED; the needle binds where the prepared diameter (size/100 + taper × mm short) is below OD + 0.02. Consequence: a 30G needle is loose from 1.0 mm short in a 25/.08 canal, 2.0 mm in 25/.04 and 4.0 mm in 25/.02. When the preparation keeps the needle further than 2 mm back, the closest loose position is graded as ideal and an info note explains why.
- [ ] `IRRIGATION.exchangeBeyondTipMm` = 1 mm (Boutsioukis et al., cited in Cohen 12e): irrigant exchange beyond a side-vented tip. Used for the drawing and the feedback text.
- [ ] `IRRIGATION.needleDepthSoftMm` = 2 mm: MODELLED; depth score falls to zero 2 mm shallower than ideal. Any delivery less than 1 mm short scores 0.3 on depth and is an error.
- [ ] `IRRIGATION.accidentRisk` MODELLED weights per delivery: bound needle 0.6, forceful pressure 0.4, needle at or past WL 0.5 (or 0.3 if under 1 mm short), open-ended needle within 2 mm 0.2. Risk ≥ 1.0 with NaOCl = hypochlorite accident. So a bound needle + forceful pressure is always an accident; a bound needle alone (0.6) or forceful pressure alone (0.4) is a warning.
- [ ] `IRRIGATION.accidentScoreCap` = 40: our grading choice. Accident signs and management text from Grossman 14e (`accidentSigns`, `accidentManagement`). Please check the management wording against what your department teaches.
- [ ] `IRRIGATION.naoclMinMlPerCanal` = 5 ml per canal in the irrigation step: our threshold.
- [ ] Activation (Cohen 12e, `activationBenefit`): passive ultrasonic or sonic on NaOCl or EDTA = full marks, manual dynamic 0.7, CHX-only activation 0.5, none 0. No activation time or cycle count is graded.
- [ ] `IRRIGATION.assumedPrepTaper` = .04 with the smallest `mafRange` size when step 06 did not record a shape (same rule as cone fit).
- [ ] `07-irrigation/grade.ts` weights per canal: irrigant and concentration 10, order 20, needle (type 30%, depth 50%, not bound 20%) 20, volume (NaOCl 70%, EDTA volume/time 30%) 20, activation 10, safety 20 (our grading choice). Step score = mean over canals.
- [ ] Show me protocol per canal: 3% NaOCl 5 ml; 17% EDTA 1 ml for 1 min; 3% NaOCl 2 ml with passive ultrasonic activation; saline 2 ml; 2% CHX 2 ml. All with a 30G side-vented needle at the closest loose position (at least 1 mm short), gentle pressure.
- [ ] `data/clinical.ts` `CLINICAL.minNaoclMlPerCanal` = 2 ml between files and ≥ 5 ml total per canal (our threshold; Cohen 12e says "copious"). Itemised 2026-12-14.

### 08 Drying and master cone fit
Values live in `src/data/obturation.ts` (`OBTURATION.*`) unless another file is named.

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
- [ ] `modules/rct/steps/09-obturation/model.ts` warm vertical: a down-pack deeper than `downpackTooDeepMm` moves the fill apically by 0.4 mm per mm of extra depth, and a moderate amount of sealer with a down-pack deeper than 4 mm gives a sealer puff. MODELLED.
- [ ] `modules/rct/steps/09-obturation/model.ts` lateral: a first spreader less than 0.5 mm short of WL pushes the master cone 0.5 mm apically. MODELLED.
- [ ] `modules/rct/steps/09-obturation/grade.ts` weights per canal: fill length 35, density/voids 25, technique 20, post-op film taken and read 10, sealer choices 10 (our grading choice). Fill length: 0.5-1 mm short 100%, flush 90%, 1-2 mm short 75%, underfill 50% falling to 0 at 4 mm short, past the apex 30% (up to 1 mm) then 0.
- [ ] `modules/rct/steps/09-obturation/grade.ts` caps: a canal filled past the apex scores at most 60 (`OVER_CAP`), one more than 2 mm short at most 65 (`UNDER_CAP`). Our grading choice.
- [ ] `modules/rct/steps/09-obturation/grade.ts` sealer score: no placement -0.3, no amount -0.2, generous amount -0.4, bioceramic with warm vertical -0.3 (our grading choice).
- [ ] `modules/rct/steps/09-obturation/grade.ts` technique score bands: spreader depth falls to 0 at 1.5 mm outside 1-2 mm; down-pack depth falls to 0 at 2 mm outside 4-5 mm (our grading choice).
- [ ] `modules/rct/steps/09-obturation/Panel.tsx` "Show me" uses epoxy sealer, cone coating, thin coat, lateral condensation with the first spreader 1.5 mm short of WL.
- [ ] `data/clinical.ts` `CLINICAL.acceptableObturationShortMm` = 0-2 mm short of the radiographic apex acceptable; > 2 mm underfill, past the apex overfill (Grossman 14e). Itemised 2026-12-14.

### 10 Access seal and restoration

- [ ] `data/obturation.ts` `OBTURATION.cleanChamber` (Grossman 14e): remove GP and sealer from the chamber (below the CEJ in anteriors), alcohol wipe.
- [ ] `data/obturation.ts` `OBTURATION.eugenolInhibitsResin` (Sturdevant 7e): ZOE sealer left in the chamber under a bonded composite flagged.
- [ ] `data/clinical.ts` `CLINICAL.orificeBarrierMm` = [2, 3] and `data/obturation.ts` `OBTURATION.barrierMaterials` (Cohen 12e): barrier depth and materials.
- [ ] `data/clinical.ts` `CLINICAL.tempSealMinMm` = 3.5 (Grossman 14e): minimum temporary thickness.
- [ ] `data/obturation.ts` `OBTURATION.coronalLeakage` (Cohen 12e, Ray & Trope 1995): definitive restoration as soon as possible; temporary-only graded lower.
- [ ] `data/clinical.ts` `CLINICAL.posteriorCuspalCoverage` and `data/obturation.ts` `OBTURATION.crownSurvival` (Cohen 12e, Aquilino & Caplan 2002): posterior teeth advised crown or onlay.
- [ ] `data/obturation.ts` `OBTURATION.cuspalCoverageAnteriorNotRoutine` (Cohen 12e): anterior with conservative access restored with composite, crown not routine. Our scenarios assume intact marginal ridges.
- [ ] `data/clinical.ts` `CLINICAL.postOnlyIfNeeded` (Cohen 12e): a post graded as unnecessary in our scenarios (enough coronal structure assumed).
- [ ] `data/obturation.ts` `OBTURATION.gpCutBelowOrificeMm` = [1, 2] (Grossman 14e): GP seared at the orifices or 1-2 mm below; anteriors below the CEJ. Please confirm. At the orifice (0 mm) is accepted for the GP mark.
- [ ] `data/obturation.ts` `OBTURATION.gpCutTooDeepMm` = 4: MODELLED; GP removal score falls from 2 mm to 0 at 4.5 mm below the orifice.
- [ ] `data/obturation.ts` `OBTURATION.barrierFloorLayerMm` = 1: MODELLED; barrier thickness = GP cut depth + 1 mm over the floor, graded against `CLINICAL.orificeBarrierMm` 2-3 mm (falls to 0 at 1.5 mm outside).
- [ ] `data/obturation.ts` `OBTURATION.tempSealMaxGradedMm` = 6: MODELLED upper end of the temporary band; temporary-only seal capped at 60% of the seal marks (coronal leakage).
- [ ] `data/obturation.ts` `OBTURATION.amalgamNotAnterior` (Sturdevant 7e): amalgam in an anterior access graded 30% of the seal marks.
- [ ] `modules/rct/steps/10-restoration/grade.ts` anterior GP check: the highest canal orifice z minus the cut depth must be below the CEJ (z = 0); otherwise the GP mark is halved. MODELLED (straight canal at the orifice, CEJ taken as the tooth-frame origin).
- [ ] `modules/rct/steps/10-restoration/grade.ts` weights: GP removal 20, chamber cleaned 10, barrier 20, seal/core 20, final restoration plan 20, final film 10. Coverage: posterior crown/onlay 100%, post-core-crown 60%, none 10%; anterior direct composite 100%, crown 70%, onlay 50%, post-core-crown 40%. A ZOE-sealed chamber left uncleaned under a bonded core or flowable barrier halves the seal mark. Our grading choices.

## Anatomy data (all modules)

Itemised from `src/data/teeth.ts` (2026-12-14).
- [ ] Crown and root dimensions for all 32 permanent teeth: Wheeler table of mean measurements. Please check against your edition.
- [ ] Canal configurations and prevalence per tooth: Vertucci 1984 and Cohen 12e (tooth morphology chapter).
- [ ] Orifice positions follow the Krasner & Rankow laws of the chamber floor; root, orifice and cusp positions are our MODELLED placement from those descriptions, not measured values.
- [ ] Pulp chamber roof height and root trunk length (CEJ to furcation): MODELLED.
- [ ] Not modelled yet: C-shaped canals (mandibular second molar) and radix entomolaris (extra distolingual root of mandibular molars). The app mentions C-shaped canals as a variant that exists but does not offer it.

## Radiograph (`render/xray.ts`)

- [ ] PDL space drawn as a ~0.25 mm dilation of the root outline, with a lamina dura line at its edge; trabecular bone, scalloped crest, apical PDL widening and lesion edges. MODELLED appearance (itemised 2026-12-14).

- [ ] `render/xray.ts` radiograph: barriers drawn at 62% opacity (GIC/RMGIC), 80% (MTA), 50% (flowable); a definitive core drawn down to the chamber floor. MODELLED visual densities.

## Module: cavity preparation

Values live in `src/data/cavityPrep.ts` (`CAVITY.*`, Sturdevant 7e unless another source is named); cases in `src/data/cavityCases.ts`. Lines marked MODELLED are our grading or simulation choices, not textbook figures.

### Module weights

- [ ] Module weights: design 20, preparation 80.

### 01 Case and design

- [ ] Material indications per case (`cavityCases.ts` `materials`): amalgam accepted on the distal of 13 (poor moisture control); amalgam not offered on 12 (palatal pit) or 11 Class IV; both offered on posterior teeth and the 36 Class V. Glass ionomer for Class V is mentioned but not simulated.
- [ ] Lesion sizes and positions in `cavityCases.ts` are MODELLED teaching geometry, kept at least ~0.7 mm from the model pulp so the ideal preparation does not expose it.
- [ ] Design step (`steps/01-case/grade.ts`): class 55, material 45; an indicated-but-second-choice material scores 40% of its share, a contra-indicated one 0.

### 02 Preparation: depth

- [ ] `CAVITY.amalgamPulpalIntoDentinMm` = 0.1-0.2 mm and `amalgamInitialDepthMm` = 1.5-2 mm (Class I amalgam, initial preparation).
- [ ] `CAVITY.amalgamDepthAcceptMm` = 0.05-0.6 mm: MODELLED full-marks band for the pulpal floor (0 marks 0.5 mm beyond either edge).
- [ ] `CAVITY.amalgamAxialIntoDentinMm` = 0.5 mm (Class II box, Class III/V amalgam). 7e also teaches 0.2 mm for a Class II box: please confirm your department's figure. `axialAcceptMm` = 0.1-0.9 mm is MODELLED to accept both.
- [ ] `CAVITY.amalgamRootAxialDepthMm` = 0.75 mm where a Class V margin is on root surface.
- [ ] `CAVITY.amalgamPitIntoDentinMm` = 0.1-0.2 mm for facial/lingual pits (Marzouk).
- [ ] `CAVITY.rdtSafeMm` = 0.5 mm (Murray 2003): below it graded high risk; `rdtNoLinerMm` = 2 mm (no liner needed). `rdtModerateMm` = 1 mm is a MODELLED display band (0.5-1 mm "liner advised"), not graded. When deep caries forces the ideal itself below 0.5 mm, the learner is only marked down for going deeper than the ideal.

### 02 Preparation: outline and walls

- [ ] `CAVITY.isthmusIdealFractionICD` = 1/4 of the intercuspal distance (Sturdevant); `isthmusLimitFractionICD` = 1/3 (Marzouk) graded as an error above it. ICD is measured between the model's mean buccal and lingual cusp tips.
- [ ] `CAVITY.isthmusMinMm` = 0.8 mm (245 head diameter).
- [ ] `CAVITY.marginalRidgeMolarMm` = 1.6 mm, `marginalRidgePremolarMm` = 1.2 mm.
- [ ] `CAVITY.proximalClearanceMm` = 0.2-0.5 mm facial/lingual clearance of the contact; `gingivalClearanceMm` = 0.5 mm. `clearanceOverMm` = 1.2 mm is MODELLED (over-extended beyond it; 0.5-1.2 mm scores 80%).
- [ ] `CAVITY.compositeBevelClassIIIMm` 0.5-1 mm, `compositeBevelClassIVMm` 0.5-2 mm, `compositeBevelClassVMm` 0.5-1 mm; no bevel on posterior occlusal composite or amalgam margins (90° butt joint).
- [ ] `CAVITY.amalgamWallConvergenceDeg` = 1-8° per facial/lingual wall: MODELLED band (Sturdevant says "slight" convergence, no number); ideal outline drawn at 4.5°.
- [ ] `CAVITY.amalgamPerpWallDeg` = ±5° for pit and Class V amalgam walls (measured against the bur axis): MODELLED.
- [ ] `CAVITY.outlineToleranceMm` = 0.35 mm: MODELLED; cuts within it are not counted as over-extension.
- [ ] `CAVITY.unsupportedEnamelMm2` = 0.4 mm²: MODELLED flag for undermined enamel under amalgam.

### 02 Preparation: burs and simulation

- [ ] `CAVITY.bur245` 0.8 × 3 mm head; `bur330` 0.8 × 1.5 mm (please confirm the 330 diameter); `burRound2` ~1 mm; `burRound4` 1.4 mm.
- [ ] `CAVITY.pearBurTaperDeg` = 3° per side for the 245/330 head: MODELLED.
- [ ] `CAVITY.burSinkHighSpeedMmS` = 1.2, `burSinkLowSpeedMmS` = 0.6 mm/s: MODELLED feel of the drill.
- [ ] `CAVITY.cariesLeftToleranceMm3` = 0.05 mm³: MODELLED (one voxel is 0.0156 mm³).
- [ ] `CAVITY.neighbourDamageMm3` = 0.02 mm³: MODELLED; any larger cut into the adjacent tooth costs 15 marks.

### 02 Preparation: grading

- [ ] Preparation step (`steps/02-prep/grade.ts` `PREP_WEIGHTS`): caries 20, depth 20, outline 20, outline form (isthmus, ridges, box) 15, walls 10 (amalgam only), pulp 15, bevel 10 (when indicated), unwanted bevel 5, unsupported enamel 5 (amalgam only). Exposure caps the step at 40; nicking the adjacent tooth subtracts 15. Weights are renormalised over the parts that apply to the case.

### How the simulator measures (for review, not textbook values)

- Depth into dentin: the flat Class I/II pulpal floor is read normal to the surface (distance below the uncut surface minus the model's enamel thickness); axial walls, pits and Class V floors are read along the bur, with the enamel thickness divided by the surface inclination.
- Wall angle: occlusal walls are read across the isthmus, 0.3 mm and up to 1.5 mm above the floor; other walls at two depths below the local surface. + means converging toward the surface.
- Isthmus: only where the ideal outline is the plain fissure width (where it widens to take in caries, it is not counted).
- Voxels are 0.25 mm; floor and wall positions are interpolated between voxels.

## Module: pulp therapy

Clinical values live in `src/data/pulpTherapy.ts` (`PT.*`), teeth in `src/data/pulpTeeth.ts`, cases in `src/data/pulpCases.ts`. Score tables are in `src/modules/pulp-therapy/procedures.ts`. MODELLED = our simplification, not a textbook figure. Procedure names follow the AAPD guideline wording. Grading-choice scores are out of 1 per option, then weighted.

### Module weights

- [ ] Step weights: case 15, isolation 10, caries & pulp 20, haemostasis 20, material 20, restore & recall 15.

### Tooth models (primary and immature teeth)

- [ ] `data/pulpTeeth.ts` `PRIMARY_FORM.enamelScale` = 0.45 (MODELLED: ~1 mm primary enamel) and `hornScale` = 1.3 (MODELLED: larger, higher pulp horns).
- [ ] `data/pulpTeeth.ts` primary molar crown/root sizes (Wheeler primary table, please check against your edition); root, orifice, cusp and successor-bud positions are MODELLED placements.
- [ ] `data/pulpTeeth.ts` `IMMATURE_FORM.rootFraction` = 0.7 and `apexDiameterMm` = 2.6 (MODELLED immature root with open apex for 11, 21, 36).

### 03 Caries removal and pulp access

- [ ] `PT.amputationToleranceMm` = ±0.5 mm of the orifice level counts as "at the orifices" (MODELLED grading band).
- [ ] `PT.cvekDepthMm` = 1-3 mm below the exposure (AAPD partial pulpotomy wording; Cvek removed ~2 mm).
- [ ] Instrument: primary pulpotomy — slow round bur or spoon 1, high-speed diamond with water 0.8; permanent — high-speed diamond with water 1, slow round 0.7, spoon 0.6; any bur without coolant 0.

### 04 Haemostasis

- [ ] `PT.hemostasisMaxMinPrimary` = 5 min (McDonald: a few minutes of moist pellet pressure). Please confirm the figure your department teaches.
- [ ] `PT.hemostasisMaxMinPermanent` = 10 min (AAE VPT 2021). Please confirm.
- [ ] `steps/04-hemostasis/grade.ts` `POINTS_TO_DRY` = 3 paper points (MODELLED).
- [ ] Case bleed times in `pulpCases.ts` (`bleedMin`): simulation values, 99 = never stops (pp-74-bleed).
- [ ] Haemostatic agent: primary — saline/water pellet 1, NaOCl pellet 1, ferric sulfate 1, CHX 0.8, dry pressure 0.4; permanent — NaOCl 1, CHX 1, saline 0.9, ferric sulfate 0.3, dry pressure 0.4.
- [ ] Haemostasis decision: proceeding on a bleeding pulp = 0; escalating a controllable bleed = 0.3; escalating before a fair trial of the limit = 0.7.

### 05 Medicament and material

- [ ] `PT.capLayerMm` = 1.5-3 mm calcium-silicate layer over a cap or pulpotomy (MODELLED band). `PT.caohLayerMm` = 1-2 mm (MODELLED).
- [ ] `PT.ferricSulfateSeconds` = 15 s (graded band 10-20 s, MODELLED width). `PT.formocresolMinutes` = 5 min (graded band 4-6 min). `PT.ferricSulfateConc` = 15.5%.
- [ ] `PT.pulpectomyWLShortMm` = 1-2 mm short of the radiographic apex (McDonald). `PT.pulpectomyFileMax` = #35 (our grading ceiling).
- [ ] `PT.pulpectomyOverfillLimitMm` = 0: any paste past WL graded as overfill; extruded iodoform paste penalised less than ZOE (it resorbs). Our grading choice.
- [ ] `PT.apexWLShortMm` = 0.5-1.5 mm short of the radiographic root end (MODELLED band around Cohen's ~1 mm).
- [ ] `PT.caohDressingWeeks` = 1-2 weeks before the MTA plug (MODELLED band). `PT.mtaPlugMm` = 3-5 mm (Cohen).
- [ ] Material, primary pulpotomy: MTA 1, Biodentine 1, ferric sulfate 0.85, 1:5 formocresol 0.75, Ca(OH)2 0.3, ZOE alone 0.15 (from the AAPD ranking; numbers are ours).
- [ ] Material, DPC / Cvek / complete pulpotomy: MTA 1, Biodentine 1, Ca(OH)2 0.7-0.75, ferric sulfate 0.2 or 0, formocresol 0.
- [ ] Material, IPT liner: Ca(OH)2, RMGI/GIC, MTA, Biodentine 1; no liner 0.8; ZOE 0.6 (please confirm what your department accepts).
- [ ] Material, primary pulpectomy: ZOE 1, Ca(OH)2-iodoform 1, Ca(OH)2 alone 0.4, MTA/Biodentine 0.1, GP 0.
- [ ] Material, apexification: MTA 1, Biodentine 0.85, long-term Ca(OH)2 0.5, ZOE/GP 0.
- [ ] Base: ZOE required over ferric sulfate / formocresol; RMGI, GIC or ZOE over MTA / Ca(OH)2; Biodentine needs no separate base.

### 06 Restoration and recall

- [ ] Restoration: primary molar SSC 1, composite/amalgam 0.6; young permanent molar after complete pulpotomy SSC 0.9; apexification with a post needed: post-core-crown 1.
- [ ] `PT.recallMonths` = first review at 3-6 months (MODELLED band).
