/**
 * Clinical values for vital pulp therapy, primary-tooth pulp therapy and MTA procedures.
 * Every number the pulp-therapy and MTA modules grade against lives here with its source.
 * REVIEW.md lists each one for clinician sign-off.
 */
import type { Cited } from '../core/types';

type R = [number, number];

export const PT = {
  /* ---------------- Indirect pulp capping ---------------- */
  ipcIndication: {
    v: 'Deep caries with normal pulp or reversible pulpitis, no signs of irreversible pulpitis, no periradicular pathology',
    src: 'AAPD', loc: 'Indirect pulp treatment',
  } as Cited<string>,
  ipcPeriphery: {
    v: 'Remove all caries from the DEJ and lateral walls; leave the deepest caries over the pulp so as not to expose it (selective removal)',
    src: 'AAPD', loc: 'Indirect pulp treatment',
  } as Cited<string>,
  ipcLiners: {
    v: ['caoh', 'rmgi', 'mta', 'biodentine'], src: 'AAPD', loc: 'Indirect pulp treatment',
    note: 'A biocompatible liner (calcium hydroxide, glass ionomer/RMGI, MTA or a calcium silicate) is optional over the remaining dentin; the coronal seal decides success.',
  } as Cited<string[]>,
  ipcReentry: {
    v: 'Re-entry is not required when a sealing restoration is placed (AAPD). Classic stepwise excavation re-enters after 6-8 weeks (Grossman).',
    src: 'AAPD', loc: 'Indirect pulp treatment', note: 'Grossman 14e describes re-entry after 6-8 weeks; both are taught.',
  } as Cited<string>,

  /* ---------------- Direct pulp capping ---------------- */
  dpcMaxExposureMm: {
    v: 1.0, src: 'GROSSMAN', loc: 'Pulp capping',
    note: 'Classic indication: a pinpoint (< 1 mm) mechanical or traumatic exposure in an asymptomatic vital tooth, uncontaminated by saliva.',
  } as Cited<number>,
  dpcPrimaryCarious: {
    v: 'Direct capping of a carious exposure in a primary tooth is not recommended; pulpotomy is preferred',
    src: 'AAPD', loc: 'Direct pulp cap',
  } as Cited<string>,
  hemostasisAgentPermanent: {
    v: 'Sodium hypochlorite (or sterile saline) on a cotton pellet with light pressure',
    src: 'AAE_VPT', note: 'NaOCl disinfects, removes the clot and fibrin and does not harm the pulp wound.',
  } as Cited<string>,
  hemostasisMaxMinPermanent: {
    v: 10, src: 'AAE_VPT',
    note: 'If bleeding is not controlled within about 10 minutes the remaining pulp is likely inflamed: go deeper (partial -> full pulpotomy) or to pulpectomy. Please confirm the figure your department teaches.',
  } as Cited<number>,
  caohPH: { v: 12.5, src: 'GROSSMAN', loc: 'Calcium hydroxide', note: 'Hard-setting Ca(OH)2 liners: high pH, antibacterial, induces a dentin bridge by a zone of coagulation necrosis.' } as Cited<number>,
  caohDrawbacks: {
    v: 'Ca(OH)2 bridges have tunnel defects, the material dissolves over time and does not seal; failure rates rise with time',
    src: 'COHEN', loc: 'Vital pulp therapy: capping materials',
  } as Cited<string>,
  mtaPreferred: {
    v: 'MTA / calcium-silicate cements give thicker, more continuous bridges and higher long-term success than Ca(OH)2 for direct capping and pulpotomy',
    src: 'AAE_VPT', note: 'Grey MTA stains; white MTA can also discolour. Biodentine sets faster (~12 min) and is less staining.',
  } as Cited<string>,

  /* ---------------- Pulpotomy, primary molars ---------------- */
  primaryPulpotomyIndication: {
    v: 'Carious exposure of a primary tooth with normal pulp or reversible pulpitis, radicular pulp judged vital and healthy',
    src: 'AAPD', loc: 'Pulpotomy',
  } as Cited<string>,
  roofRemoval: {
    v: 'Remove the entire roof of the pulp chamber so no pulp horn tissue is left (residual horn tissue keeps bleeding and causes failure)',
    src: 'MCDONALD', loc: 'Pulpotomy technique',
  } as Cited<string>,
  amputationLevel: {
    v: 'Amputate the coronal pulp to the canal orifices with a large sterile round bur at slow speed or a sharp spoon excavator',
    src: 'MCDONALD', loc: 'Pulpotomy technique',
  } as Cited<string>,
  amputationToleranceMm: {
    v: [-0.5, 0.5] as R, src: 'MCDONALD', loc: 'Pulpotomy technique',
    note: 'Our grading band: within 0.5 mm of the orifice level counts as "at the orifices". Into the canals = pulpectomy territory; leaving chamber pulp = incomplete pulpotomy.',
  } as Cited<R>,
  hemostasisMaxMinPrimary: {
    v: 5, src: 'MCDONALD', loc: 'Pulpotomy technique',
    note: 'Bleeding from the radicular stumps should stop within a few (about 3-5) minutes of moist cotton pellet pressure. If not, the radicular pulp is inflamed: pulpectomy or extraction.',
  } as Cited<number>,
  hemostasisPrimaryAgent: {
    v: 'Moist (water or saline) sterile cotton pellet with light pressure',
    src: 'MCDONALD', loc: 'Pulpotomy technique',
  } as Cited<string>,
  formocresolDilution: {
    v: "One-fifth dilution of Buckley's formocresol",
    src: 'MCDONALD', loc: 'Formocresol pulpotomy', note: '19% formaldehyde, 35% cresol, 15% glycerine in water (Buckley); the 1:5 dilution is reported as effective as full strength.',
  } as Cited<string>,
  formocresolMinutes: {
    v: 5, src: 'MCDONALD', loc: 'Formocresol pulpotomy', note: 'Pellet blotted almost dry, placed over the stumps for 5 minutes; tissue turns brown-black (fixation).',
  } as Cited<number>,
  formocresolSafety: {
    v: 'Formaldehyde is classified as a human carcinogen (IARC Group 1) and is distributed systemically; formocresol is now historical and many guidelines prefer MTA or ferric sulfate',
    src: 'IARC', note: 'At pulpotomy doses no proven harm has been shown, but safer alternatives exist (AAPD).',
  } as Cited<string>,
  ferricSulfateConc: { v: 15.5, src: 'AAPD', loc: 'Pulpotomy: ferric sulfate', note: '15.5% ferric sulfate (e.g. Astringedent).' } as Cited<number>,
  ferricSulfateSeconds: {
    v: 15, src: 'MCDONALD', loc: 'Ferric sulfate pulpotomy', note: 'Burnished on the stumps for about 15 s, then rinsed; forms a metal-protein clot (haemostatic, not fixative).',
  } as Cited<number>,
  mtaPulpotomy: {
    v: 'MTA (or a calcium silicate such as Biodentine) placed over the stumps gives the highest clinical and radiographic success',
    src: 'AAPD', loc: 'Pulpotomy: MTA',
  } as Cited<string>,
  pulpotomyBase: {
    v: 'Zinc oxide-eugenol base over formocresol or ferric sulfate; over MTA a glass ionomer / RMGI or ZOE base. Biodentine can double as the dentin substitute',
    src: 'AAPD', loc: 'Pulpotomy',
  } as Cited<string>,
  sscAfterPulpTherapy: {
    v: 'A stainless steel (preformed metal) crown is the restoration of choice for a primary molar after pulpotomy or pulpectomy',
    src: 'AAPD', loc: 'Pulpotomy / pulpectomy: restoration', note: 'Prevents microleakage and fracture of the weakened crown.',
  } as Cited<string>,

  /* ---------------- Pulpectomy, primary teeth ---------------- */
  pulpectomyIndication: {
    v: 'Irreversible pulpitis or necrosis in a primary tooth that is restorable and has adequate root length',
    src: 'AAPD', loc: 'Pulpectomy',
  } as Cited<string>,
  pulpectomyMaxResorption: {
    v: 1 / 3, src: 'MCDONALD', loc: 'Pulpectomy: contraindications',
    note: 'Pathological root resorption of more than about one-third, or bone loss into the successor crypt, favours extraction.',
  } as Cited<number>,
  pulpectomyWLShortMm: {
    v: [1, 2] as R, src: 'MCDONALD', loc: 'Pulpectomy technique',
    note: 'Working length 1-2 mm short of the radiographic apex to protect the successor and allow for resorption at the apex.',
  } as Cited<R>,
  pulpectomyMaterials: {
    v: ['zoe', 'caohIodoform'], src: 'AAPD', loc: 'Pulpectomy',
    note: 'Resorbable materials only: unreinforced ZOE or calcium hydroxide-iodoform paste (e.g. Vitapex/Metapex). Gutta-percha does not resorb and would block the successor.',
  } as Cited<string[]>,
  zoeOverfill: {
    v: 'Extruded ZOE resorbs slowly, can remain for years, irritate the tissues and may deflect the successor',
    src: 'MCDONALD', loc: 'Pulpectomy: obturating materials',
  } as Cited<string>,
  iodoformResorb: {
    v: 'Calcium hydroxide-iodoform paste resorbs quickly, even when extruded, and may also resorb inside the canal ahead of the root',
    src: 'AAPD', loc: 'Pulpectomy',
  } as Cited<string>,
  pulpectomyOverfillLimitMm: {
    v: 0, src: 'MCDONALD', loc: 'Pulpectomy technique',
    note: 'Fill to the working length; any material past the apex is graded as overfill (our grading choice).',
  } as Cited<number>,
  pulpectomyIrrigant: {
    v: 'Gentle irrigation (diluted NaOCl or chlorhexidine) with a loose needle; avoid forcing irrigant past open, resorbing apices',
    src: 'MCDONALD', loc: 'Pulpectomy technique',
  } as Cited<string>,
  pulpectomyFileMax: {
    v: 35, src: 'MCDONALD', loc: 'Pulpectomy technique',
    note: 'Ribbon-shaped canals with thin walls: debride with hand files, enlarging only to about #30-35 (our grading ceiling).',
  } as Cited<number>,
  pasteCarrier: {
    v: 'Lentulo spiral at slow speed, a pressure syringe or an endodontic plugger to carry the paste to length',
    src: 'MCDONALD', loc: 'Pulpectomy: obturation',
  } as Cited<string>,

  /* ---------------- Young permanent teeth ---------------- */
  cvekDepthMm: {
    v: [1, 3] as R, src: 'AAPD', loc: 'Partial pulpotomy for traumatic exposures (Cvek pulpotomy)',
    note: 'AAPD: inflamed pulp beneath the exposure removed to a depth of 1-3 mm or deeper to reach healthy pulp. Cvek (1978) removed about 2 mm.',
  } as Cited<R>,
  cvekBur: {
    v: 'High-speed diamond bur with copious water coolant (least tissue damage)',
    src: 'CVEK',
  } as Cited<string>,
  cvekTime: {
    v: 'Exposure size and time since injury are less critical than the absence of infection; vital, bleeding pulp is the indication',
    src: 'CVEK', note: 'Cvek reported ~96% success for exposures up to 90 days and up to 4 mm with Ca(OH)2.',
  } as Cited<string>,
  fullPulpotomyLevel: {
    v: 'Coronal pulp removed to the canal orifices (cervical pulpotomy) when bleeding cannot be controlled after partial pulpotomy',
    src: 'AAE_VPT',
  } as Cited<string>,
  apexogenesisGoal: {
    v: 'Apexogenesis: keep the radicular pulp vital so the root keeps growing in length and wall thickness',
    src: 'COHEN', loc: 'Vital pulp therapy in immature teeth',
  } as Cited<string>,

  /* ---------------- Apexification ---------------- */
  mtaPlugMm: {
    v: [3, 5] as R, src: 'COHEN', loc: 'Apexification: MTA apical barrier',
    note: 'An apical MTA plug of about 3-5 mm (4-5 mm resists displacement and leakage better than 1-2 mm in laboratory studies).',
  } as Cited<R>,
  caohDressingWeeks: {
    v: [1, 2] as R, src: 'COHEN', loc: 'Apexification: disinfection',
    note: 'Calcium hydroxide intracanal dressing for 1-2 weeks to disinfect before the MTA plug (our band).',
  } as Cited<R>,
  caohApexMonths: {
    v: [6, 24] as R, src: 'GROSSMAN', loc: 'Apexification with calcium hydroxide',
    note: 'Long-term Ca(OH)2 apexification takes months (reported roughly 6-24) with dressings replaced about every 3 months.',
  } as Cited<R>,
  caohReplaceMonths: { v: 3, src: 'GROSSMAN', loc: 'Apexification with calcium hydroxide' } as Cited<number>,
  caohFracture: {
    v: 'Long-term Ca(OH)2 in the canal weakens dentin and increases the risk of cervical root fracture in thin-walled teeth',
    src: 'COHEN', loc: 'Apexification', note: 'Andreasen et al. 2002 (Dent Traumatol) is the classic study.',
  } as Cited<string>,
  apexWLShortMm: {
    v: [0.5, 1.5] as R, src: 'COHEN', loc: 'Apexification',
    note: 'With an open apex an apex locator is unreliable; working length is set radiographically about 1 mm short of the radiographic root end (our band 0.5-1.5 mm).',
  } as Cited<R>,
  thinWalls: {
    v: 'Thin dentinal walls: minimal or no mechanical instrumentation, rely on irrigation and medicament',
    src: 'COHEN', loc: 'Immature teeth with necrotic pulps',
  } as Cited<string>,

  /* ---------------- Perforation repair ---------------- */
  perfPrognosis: {
    v: 'Prognosis depends on time (repair immediately), size (small is better) and location (furcal / crestal worst; apical to the crestal bone best)',
    src: 'COHEN', loc: 'Perforation repair', note: 'Seltzer; Fuss & Trope classification.',
  } as Cited<string>,
  perfMaterial: {
    v: 'MTA (or another calcium-silicate cement) is the material of choice: biocompatible, sets in the presence of moisture/blood, cementum can grow on it',
    src: 'COHEN', loc: 'Perforation repair',
  } as Cited<string>,
  perfMatrix: {
    v: 'Use a resorbable internal matrix (collagen or calcium sulfate) when the perforation is large or the material would be pushed into the bone',
    src: 'COHEN', loc: 'Perforation repair', note: 'Lemon 1992 internal matrix concept.',
  } as Cited<string>,
  perfMatrixAboveMm: {
    v: 1.0, src: 'COHEN', loc: 'Perforation repair',
    note: 'Our grading threshold: perforations larger than ~1 mm get an internal matrix. Please confirm.',
  } as Cited<number>,
  perfProtectCanals: {
    v: 'Protect the canal orifices (e.g. cotton, gutta-percha or a file) before placing MTA so the canals stay negotiable',
    src: 'COHEN', loc: 'Perforation repair',
  } as Cited<string>,

  /* ---------------- Regenerative endodontics ---------------- */
  regenCaseSelection: {
    v: 'Necrotic pulp in an immature permanent tooth, no post/core needed for the final restoration, compliant patient and parent, not allergic to the medicaments',
    src: 'AAE_REGEN', loc: 'Case selection',
  } as Cited<string>,
  regenNaocl: {
    v: 1.5, src: 'AAE_REGEN', loc: 'First appointment',
    note: '1.5% NaOCl, 20 ml per canal over 5 minutes, needle about 1 mm from the root end; lower concentration spares the stem cells of the apical papilla.',
  } as Cited<number>,
  regenIrrigantMl: { v: 20, src: 'AAE_REGEN', loc: 'First and second appointments', note: '20 ml per canal, 5 minutes, for both NaOCl (visit 1) and 17% EDTA (visit 2).' } as Cited<number>,
  regenEdta: { v: 17, src: 'AAE_REGEN', loc: 'Second appointment' } as Cited<number>,
  regenMedicament: {
    v: 'Calcium hydroxide or a low-concentration triple (or double) antibiotic paste (about 1-5 mg/ml); avoid minocycline staining or seal the chamber with a bonding agent first',
    src: 'AAE_REGEN', loc: 'First appointment',
  } as Cited<string>,
  regenRecallWeeks: { v: [1, 4] as R, src: 'AAE_REGEN', loc: 'Second appointment', note: 'Second visit 1-4 weeks later if signs of infection have resolved.' } as Cited<R>,
  regenAnaesthetic: {
    v: '3% mepivacaine without a vasoconstrictor at the second visit, so bleeding can be induced',
    src: 'AAE_REGEN', loc: 'Second appointment',
  } as Cited<string>,
  regenOverInstrumentMm: {
    v: 2, src: 'AAE_REGEN', loc: 'Second appointment', note: 'Rotate a precurved K-file about 2 mm past the apical foramen to induce bleeding.',
  } as Cited<number>,
  regenBleedLevel: {
    v: 'Fill the whole canal with blood to the level of the CEJ, then let a clot form',
    src: 'AAE_REGEN', loc: 'Second appointment',
  } as Cited<string>,
  regenBarrierMm: {
    v: [2, 4] as R, src: 'AAE_REGEN', loc: 'Second appointment',
    note: 'Resorbable matrix (e.g. collagen) over the clot, then a bioceramic (MTA) barrier, then 3-4 mm glass ionomer. Our band for the MTA layer is 2-4 mm; please confirm.',
  } as Cited<R>,

  /* ---------------- Module grading values (pulp-therapy module) ---------------- */
  isolationRubberDam: {
    v: 'Rubber dam isolation for every pulp therapy procedure; a contaminated field lowers success',
    src: 'AAPD', loc: 'Pulp therapy: general considerations',
  } as Cited<string>,
  fieldDisinfection: {
    v: 'Disinfect the tooth and dam (e.g. NaOCl or chlorhexidine swab) before entering the pulp in vital pulp therapy',
    src: 'AAE_VPT', note: 'Our grading gives this 20% of the isolation step.',
  } as Cited<string>,
  capLayerMm: {
    v: [1.5, 3] as R, src: 'AAE_VPT',
    note: 'MODELLED band for the calcium-silicate layer over a cap or pulpotomy wound (about 1.5-3 mm), then a sealing base. Please confirm the thickness your department teaches.',
  } as Cited<R>,
  caohLayerMm: {
    v: [1, 2] as R, src: 'GROSSMAN', loc: 'Pulp capping',
    note: 'MODELLED band for a hard-setting Ca(OH)2 layer under a base.',
  } as Cited<R>,
  pulpotomyMedicamentAapd: {
    v: 'Primary pulpotomy medicaments with long-term clinical success: MTA, Biodentine (tricalcium silicate), ferric sulfate and diluted formocresol; calcium hydroxide has lower success and is not recommended',
    src: 'AAPD', loc: 'Pulpotomy (primary teeth)',
    note: 'Our scores: MTA/Biodentine 100, ferric sulfate 85, 1:5 formocresol 75 (safety concern), Ca(OH)2 30.',
  } as Cited<string>,
  permanentPulpotomyMaterials: {
    v: 'Partial and complete pulpotomy in permanent teeth: MTA or another calcium-silicate cement, or calcium hydroxide; ferric sulfate and formocresol are primary-tooth agents',
    src: 'AAPD', loc: 'Partial / complete pulpotomy (permanent teeth)',
  } as Cited<string>,
  sealingRestoration: {
    v: 'Success of every vital pulp therapy depends on a well-sealed restoration placed as soon as possible',
    src: 'AAPD', loc: 'Pulp therapy: restoration',
  } as Cited<string>,
  apexMtaBackfill: {
    v: 'After the MTA plug sets (moist pellet, then check hardness), backfill the canal with gutta-percha or a bonded material and place a bonded coronal restoration',
    src: 'COHEN', loc: 'Apexification: MTA apical barrier',
  } as Cited<string>,

  /* ---------------- Recall ---------------- */
  recallMonths: {
    v: [3, 6] as R, src: 'AAPD', loc: 'Pulp therapy: follow-up',
    note: 'Clinical and radiographic review; we grade a first review at 3-6 months (our band).',
  } as Cited<R>,
} as const;

/** Capping / pulpotomy / repair materials offered in the material steps. */
export const MATERIALS = {
  caoh: { label: 'Calcium hydroxide (hard-setting)', color: '#f4f1ea', radiopaque: 0.55 },
  mta: { label: 'MTA (white)', color: '#e9ebe8', radiopaque: 0.9 },
  greyMta: { label: 'MTA (grey)', color: '#8f938f', radiopaque: 0.9 },
  biodentine: { label: 'Biodentine (calcium silicate)', color: '#f7f6f1', radiopaque: 0.75 },
  formocresol: { label: "Formocresol (1:5 Buckley's), 5 min", color: '#5a2b18', radiopaque: 0 },
  formocresolFull: { label: 'Formocresol, full strength, 5 min', color: '#3c1a0c', radiopaque: 0 },
  ferricSulfate: { label: 'Ferric sulfate 15.5%, 15 s', color: '#4a1d14', radiopaque: 0 },
  zoe: { label: 'Zinc oxide-eugenol (unreinforced)', color: '#f1e3c2', radiopaque: 0.8 },
  caohIodoform: { label: 'Ca(OH)2-iodoform paste', color: '#f3dc6a', radiopaque: 0.85 },
  gp: { label: 'Gutta-percha + sealer', color: '#ff7f5c', radiopaque: 1 },
  rmgi: { label: 'Resin-modified glass ionomer', color: '#fbf6ea', radiopaque: 0.7 },
  gic: { label: 'Glass ionomer', color: '#f5efe0', radiopaque: 0.7 },
  composite: { label: 'Bonded composite', color: '#efe6d6', radiopaque: 0.5 },
  amalgam: { label: 'Amalgam', color: '#b7bcc2', radiopaque: 1 },
  ssc: { label: 'Stainless steel crown', color: '#d9dee4', radiopaque: 1 },
  collagen: { label: 'Collagen matrix', color: '#fff8ee', radiopaque: 0 },
  cavit: { label: 'Temporary (Cavit / IRM)', color: '#e8e2d6', radiopaque: 0.6 },
} as const;
export type MaterialId = keyof typeof MATERIALS;
