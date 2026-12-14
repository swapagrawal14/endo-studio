# Endo Studio

**An interactive 3D trainer for endodontics, operative cavity preparation and paediatric pulp therapy, built for BDS students and interns.**

By **Dr. Swapnil Agrawal, BDS**. Open source, MIT licensed.

> Teaching model, not for clinical use.

![Endo Studio home screen](docs/screens/home.png)

Pick a tooth, read the case, and do the procedure on a carvable voxel tooth in a glossy studio scene. Each step is scored against the standard texts (Grossman, Ingle, Cohen's Pathways of the Pulp, Sturdevant, the AAPD guidelines, Wheeler), and every rule in the feedback names its source. The structure being taught is shown in exact anatomy; everything else is faded or hidden, so the learner sees what matters at that step.

## Modules

| Module | Status | What you do |
| --- | --- | --- |
| Root canal treatment | Playable | A full RCT on any of the 32 permanent teeth and its canal variants, in 10 steps |
| Cavity preparation | Playable | G.V. Black Class I-V preparations for amalgam or composite on the voxel tooth |
| Pulp therapy | Playable | Indirect and direct pulp cap, partial (Cvek) and complete pulpotomy, pulpectomy, apexogenesis and apexification on primary and young permanent teeth |
| Composite restoration, MTA procedures, bleaching | Planned | Shown as "Coming next" on the home screen |

![Module cards](docs/screens/home-modules.png)

### Root canal treatment (10 steps)

| Step | What the learner does | |
| --- | --- | --- |
| 01 Case | Choose the tooth and canal anatomy, read the history, tests and pre-op IOPA, give the AAE pulpal and apical diagnosis | ![](docs/screens/rct-01.png) |
| 02 Isolation | Pick the rubber dam clamp, tie the floss ligature, place and seal the dam | ![](docs/screens/rct-02.png) |
| 03 Access | Cut the access cavity with burs on the voxel tooth: outline form, roof removal, straight-line access, floor preserved | ![](docs/screens/rct-03.png) |
| 04 Canals | Extirpate the coronal pulp, follow the floor map to every orifice (including hidden ones such as MB2), scout with small K-files | ![](docs/screens/rct-04.png) |
| 05 Length | Electronic apex locator and a working-length radiograph, WL 0.5-1 mm short of the radiographic apex | ![](docs/screens/rct-05.png) |
| 06 Shaping | Hand step-back, crown-down or rotary NiTi; MAF, recapitulation, ledges, zips and file separation modelled | ![](docs/screens/rct-06.png) |
| 07 Irrigation | NaOCl, EDTA, saline and CHX: concentration, order (precipitate warnings), side-vented needle depth and binding, volume, activation, hypochlorite-accident risk | ![](docs/screens/rct-07.png) |
| 08 Cone fit | Dry with paper points, select and seat the master cone, check tug-back, read the cone-fit IOPA | ![](docs/screens/rct-08.png) |
| 09 Obturation | Sealer choice and placement, lateral condensation or warm vertical compaction, voids, overfill and underfill, post-op IOPA | ![](docs/screens/rct-09.png) |
| 10 Restore | Remove GP to the orifices, clean the chamber, intra-orifice barrier, temporary or definitive core, cuspal-coverage plan, final IOPA | ![](docs/screens/rct-10.png) |

The final radiograph and the report card:

![Final IOPA](docs/screens/rct-final-film.png)
![RCT report card](docs/screens/rct-report.png)

### Cavity preparation (2 steps)

1. **Case and design**: ten cases across Class I-V (occlusal, pits, MO/DO, anterior proximal, Class IV, cervical); classify the lesion and choose amalgam or composite.
2. **Preparation**: five burs (245, 330, round diamond, low-speed No. 4 round for soft caries, flame diamond for bevels); press and hold to sink the bur, slide to cut. A ghost of the ideal outline and the caries stain guide the cut; live meters show depth, outline and remaining dentin over the pulp.

| Case and design | Preparation | Report |
| --- | --- | --- |
| ![](docs/screens/cavity-design.png) | ![](docs/screens/cavity-drill.png) | ![](docs/screens/cavity-report.png) |

### Pulp therapy (6 steps)

Case, isolation, caries removal and pulp access, haemostasis, medicament and material, restoration and recall. Eight cases on primary molars, young permanent molars and immature incisors, from indirect pulp treatment to an MTA apical plug. The prep, haemostasis and material steps use a cutaway so the pulp, the amputation level and the material layers are visible.

| Haemostasis | Material | Radiograph and report |
| --- | --- | --- |
| ![](docs/screens/pulp-haemostasis.png) | ![](docs/screens/pulp-material.png) | ![](docs/screens/pulp-radiograph.png) |

## How grading works

- Each step scores 0-100 from pure grading functions (`grade.ts` in each step folder), with feedback marked good, warning or error. A feedback line that states a rule cites its source.
- Measured values come from the simulation itself: the carved voxel tooth (0.25 mm voxels) for access and cavity outlines, depths and remaining dentin; the canal model for working length, shaping, cone position and fill length.
- A textbook range scores full marks; scores fall off linearly outside it. Serious errors cap a step (a perforation, file separation, a hypochlorite accident, a pulp exposure, obturation past the apex).
- The module score is the weighted mean of its steps; for an RCT, access (16), shaping (14), canal location and working length (12 each) weigh most. Letter grades: A+ ≥ 90, A ≥ 80, B ≥ 70, C ≥ 55, D below.
- Every step has **Show me**, which performs the textbook version. A demonstrated step is capped at 60, so a learner cannot pass by watching.
- **Clinical values are cited.** Each number lives in `src/data/` with its source, and every value, grading weight and modelling choice is listed for clinical sign-off in [REVIEW.md](REVIEW.md), including the ones still marked "to verify".

Other features: X-ray and cutaway views, a periapical radiograph generated from the carved tooth at each film step, Hinglish tips, a Lite render mode for slower devices, and a printable report card.

## Scope

v1 covers the common canal configurations of all 32 permanent teeth (Vertucci types, MB2, middle mesial, two distal canals and similar variants). **Not modelled yet: C-shaped canals and radix entomolaris.**

## Mobile

The app is fully usable on phones: the step panel becomes a bottom sheet and the camera fits the tooth into the space above it.

| Home | Isolation | Working length | Irrigation |
| --- | --- | --- | --- |
| ![](docs/screens/mobile/home.png) | ![](docs/screens/mobile/rct-02.png) | ![](docs/screens/mobile/rct-05.png) | ![](docs/screens/mobile/rct-07.png) |

| Obturation | Restore | Cavity preparation | Pulp therapy: haemostasis |
| --- | --- | --- | --- |
| ![](docs/screens/mobile/rct-09.png) | ![](docs/screens/mobile/rct-10.png) | ![](docs/screens/mobile/cavity-prep-drilling.png) | ![](docs/screens/mobile/pulp-haemostasis.png) |

## Run, build and test

Requires Node 20.19+ or 22.12+ (Vite 8).

```bash
npm install
npm run dev            # dev server at http://localhost:5173
npm run build          # type-check + production build into dist/
npm run preview        # serve the production build at http://localhost:4173
npm test               # Vitest: anatomy data, voxel carving, grading for every step
```

Deployment: `.github/workflows/deploy-pages.yml` publishes to GitHub Pages (base path `/endo-studio/` when `GITHUB_PAGES` is set), and `vercel.json` serves the same build at the root on Vercel.

### End-to-end walkthrough (Playwright)

```bash
npx playwright install chromium   # once
npm run build
npm run test:e2e
```

`playwright.config.ts` serves the production build on port 4317 and runs Chromium with SwiftShader WebGL, so it works without a GPU. The suite in `e2e/`:

- `rct-36.spec.ts`: a full root canal treatment on tooth 36, steps 01-10 played with Show me, asserting no console or page errors and a scored report card.
- `modules-smoke.spec.ts`: every step of cavity preparation and pulp therapy via Show me, ending on the report card.

The documentation screenshots are produced by `node scripts/docs-shots.mjs` against the same preview server.

## Project layout

```
src/core/      shared types, store, scoring
src/data/      every clinical value, with a citation per value
src/anatomy/   procedural tooth, voxel grid and carving, canal geometry
src/render/    Three.js stage, materials, radiograph generator, instruments
src/ui/        app shell, panels, report card
src/modules/   rct/, cavity-prep/, pulp-therapy/ (one folder per step)
e2e/           Playwright walkthroughs
docs/screens/  screenshots used in this README
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for the rules of a step folder, and [REVIEW.md](REVIEW.md) for the clinical review checklist.

## License

MIT. See [LICENSE](LICENSE).
