# Contributing to Endo Studio

Endo Studio is built so that several people (or agents) can work on separate steps at the same time without touching each other's files.

## Layout

```
src/
  core/          shared types, store, scoring maths, test hooks   ← change with care, everyone depends on it
    types.ts     THE single place for cross-folder types (StepDef, ProcedureState slices, Feedback…)
    store.ts     zustand store; steps write only their own slice via patch('<slice>', {...})
    scoring.ts   weighted(), band(), fb(), demoResult(), letter()
  data/          every textbook number, with a citation per value
    teeth.ts     32 FDI teeth: crown/root sizes, roots, canal variants, access outline
    clinical.ts  working length, irrigation, obturation, restoration constants
    scenarios.ts case histories + AAE diagnoses
    citations.ts the source list (Grossman, Cohen, Ingle, Sturdevant, Wheeler, Vertucci…)
  anatomy/       procedural tooth (SDF), voxel grid + marching cubes carving, canal geometry
  render/        three.js / r3f stage, materials, radiograph generator, instruments
  ui/            app shell, panels, tray, tips, report card
  modules/
    index.ts     list of modules (RCT + planned)
    planned.ts   roadmap stubs (cavity prep, composite, pulp therapy, MTA, bleaching)
    rct/
      index.ts   the RCT module: ordered list of steps
      overlay.ts radiograph overlays built from procedure state
      steps/
        01-case/            index.ts (StepDef) · Panel.tsx · grade.ts · grade.test.ts · Scene.tsx (optional)
        02-isolation/
        03-access/
        04-canal-location/
        05-working-length/
        06-shaping/
        07-irrigation/
        08-cone-fit/
        09-obturation/
        10-restoration/
```

## Rules for a step folder

1. **One folder per step.** Everything the step needs lives in it: `index.ts` exports `step: StepDef`, `Panel.tsx` is the UI, `grade.ts` holds pure grading functions, `grade.test.ts` tests them, `Scene.tsx` (optional) adds 3D content in tooth-local millimetres.
2. **Write only your slice.** A step reads any earlier slice of `ProcedureState` but writes only its own (`patch('shaping', …)`). New shared fields go into `core/types.ts` in one small, separate commit.
3. **No magic numbers.** A clinical value goes into `data/clinical.ts` (or `data/teeth.ts`) as a `Cited<T>` with its source, and gets a line in `REVIEW.md`.
4. **Grading is pure.** `grade.ts` takes plain data and returns `StepResult` (`score` 0–100 + `feedback[]`, each item with a source where it states a rule). Test it with Vitest.
5. **Selective realism.** Set `focus` in `index.ts`: the structure the step teaches is `highlight`/`solid`; everything else `ghost` or `hidden`.
6. **Show me.** Register `demoRegistry['<stepId>']` in the Panel so the walkthrough test (and a stuck learner) can perform the textbook version. Demonstrated results are capped at 60 via `demoResult()`.
7. **No SVG** files or inline SVG. Use CSS, raster images or 3D. Icons come from the subset icon font (`scripts/icons.txt` → `python3 scripts/subset-icons.py`).
8. **No tool/AI/pipeline credits** anywhere. Byline is "Dr. Swapnil Agrawal, BDS".

## Coordinates

Tooth-local frame, millimetres: origin at the centre of the CEJ, `+z` occlusal/incisal, `+x` mesial, `+y` buccal/labial. `render/frame.ts` maps it to the world (maxillary teeth crown-down, left-side teeth mirrored). A step's `Scene` is rendered inside the tooth frame, so it can place instruments directly in tooth-local mm.

## Commands

```bash
npm install
npm run dev          # local dev server
npm test             # Vitest: anatomy data, carving, grading maths
npm run build        # type-check + production build (must pass before every push)
npm run test:e2e     # Playwright walkthrough of a full RCT on 36 + screenshots
```
