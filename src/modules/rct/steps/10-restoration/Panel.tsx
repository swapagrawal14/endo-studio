import { useMemo, useState } from 'react';
import type { StepPanelProps } from '../../../../core/types';
import { useApp } from '../../../../core/store';
import { getSession } from '../../../../anatomy/session';
import { CLINICAL } from '../../../../data/clinical';
import { BARRIERS, CORES, COVERAGE, OBTURATION as O } from '../../../../data/obturation';
import { Radiograph } from '../../../../ui/Radiograph';
import { Icon } from '../../../../ui/Icon';
import { Tip } from '../../../../ui/Tip';
import { haptic } from '../../../../ui/haptics';
import { demoRegistry } from '../../../../core/testHooks';
import { demoResult } from '../../../../core/scoring';
import { obturationOverlay } from '../../overlay';
import { canalContexts } from '../08-cone-fit/ctx';
import { EXTENSION_LABEL, extensionClass } from '../09-obturation/model';
import '../08-cone-fit/steps.css';
import { barrierThickness, gradeRestoration, type Barrier, type Core, type Coverage, type RestorationInput } from './grade';

export function Panel({ onComplete }: StepPanelProps) {
  const fdi = useApp((s) => s.proc.case.fdi);
  const variantId = useApp((s) => s.proc.case.variantId);
  const proc = useApp((s) => s.proc);
  const patch = useApp((s) => s.patch);
  const toast = useApp((s) => s.showToast);
  const { model } = getSession(fdi, variantId);
  const ctx = useMemo(() => canalContexts(model, proc), [model, proc.canals, proc.shaping]);
  const r = proc.restoration;
  const anterior = model.spec.isAnterior;
  const [cutAt, setCutAt] = useState(1);
  const [tempMm, setTempMm] = useState(r.temporaryMm ?? 3);
  const core: Core | undefined = r.choice === 'temporaryOnly' || r.choice === 'composite' || r.choice === 'amalgamCore' ? r.choice : undefined;
  const obturated = Object.values(proc.canals.canals).some((c) => c.obturation);

  const inputFrom = (rs = useApp.getState().proc.restoration): RestorationInput => ({
    isAnterior: anterior,
    sealer: useApp.getState().proc.obturation.sealer,
    obturated,
    gpCutMm: rs.gpCutBelowOrificeMm,
    orificeZ: model.canals.map((c) => c.spec.orifice[2]),
    chamberCleaned: !!rs.chamberCleaned,
    barrier: rs.barrierMaterial,
    core: rs.choice === 'temporaryOnly' || rs.choice === 'composite' || rs.choice === 'amalgamCore' ? rs.choice : undefined,
    temporaryMm: rs.choice === 'temporaryOnly' ? rs.temporaryMm : undefined,
    coverage: rs.coverage,
    xrayTaken: rs.postOpTaken,
  });
  const set = (v: Partial<typeof r>) => patch('restoration', v);
  const setBarrier = (b: Barrier) => {
    const cut = r.gpCutBelowOrificeMm ?? 0;
    set({ barrierMaterial: b, orificeBarrier: b !== 'none', barrierMm: b === 'none' ? undefined : barrierThickness(cut) });
  };
  const setCore = (c: Core) => {
    haptic(6);
    set({ choice: c, seal: c === 'temporaryOnly' ? 'temporary' : 'definitive', temporaryMm: c === 'temporaryOnly' ? tempMm : undefined });
  };

  const finish = () => onComplete(gradeRestoration(inputFrom()));
  demoRegistry.restoration = () => {
    const cut = (O.gpCutBelowOrificeMm.v[0] + O.gpCutBelowOrificeMm.v[1]) / 2;
    patch('restoration', {
      gpCutBelowOrificeMm: cut, chamberCleaned: true, barrierMaterial: 'gic', orificeBarrier: true, barrierMm: barrierThickness(cut),
      choice: 'composite', seal: 'definitive', coverage: anterior ? 'none' : 'crown', postOpTaken: true,
    });
    onComplete(demoResult(gradeRestoration(inputFrom())));
  };

  const thick = r.barrierMaterial && r.barrierMaterial !== 'none' ? barrierThickness(r.gpCutBelowOrificeMm ?? 0) : 0;
  const [blo, bhi] = CLINICAL.orificeBarrierMm.v;
  const coverOptions = COVERAGE;
  const advice = anterior ? O.cuspalCoverageAnteriorNotRoutine.note : O.crownSurvival.note;

  return (
    <div className="stack" data-testid="restoration-panel">
      <section className="ob-sec">
        <h4><span className="n">1</span><span className="grow">Remove gutta-percha from the chamber</span>
          <Tip src={O.gpCutBelowOrificeMm.src} loc={O.gpCutBelowOrificeMm.loc}>{O.gpCutBelowOrificeMm.note}</Tip></h4>
        <div className="ob-slider">
          <div className="top"><span>Sear and condense at</span><b>{(r.gpCutBelowOrificeMm ?? cutAt) === 0 ? 'orifice level' : `${(r.gpCutBelowOrificeMm ?? cutAt).toFixed(1)} mm below the orifices`}</b></div>
          <input type="range" min={0} max={5} step={0.5} value={r.gpCutBelowOrificeMm ?? cutAt} aria-label="Gutta-percha removal depth below the orifice" data-testid="gp-cut" onChange={(e) => { setCutAt(+e.target.value); if (r.gpCutBelowOrificeMm !== undefined) set({ gpCutBelowOrificeMm: +e.target.value, barrierMm: r.orificeBarrier ? barrierThickness(+e.target.value) : undefined }); }} />
          <div className="hint">{anterior ? 'Anterior tooth: the gutta-percha must end below the CEJ.' : 'Heated plugger, then a cold plugger to condense the cut surface.'}</div>
        </div>
        <div className="ob-row">
          <button className="btn ghost" data-testid="gp-remove" disabled={r.gpCutBelowOrificeMm !== undefined} onClick={() => { haptic(12); set({ gpCutBelowOrificeMm: cutAt }); }}>
            <Icon name="local_fire_department" /> Remove and condense
          </button>
          <button className="btn ghost" data-testid="clean-chamber" disabled={!!r.chamberCleaned} onClick={() => { haptic(6); set({ chamberCleaned: true }); toast('Chamber wiped with alcohol', 'good'); }}>
            <Icon name="cleaning_services" /> Clean chamber
          </button>
        </div>
        {r.chamberCleaned && <div className="ob-status ok"><Icon name="check_circle" fill /> Chamber walls clean of sealer.</div>}
      </section>

      <section className="ob-sec">
        <h4><span className="n">2</span><span className="grow">Orifice barrier</span>
          <Tip src={O.barrierMaterials.src} loc={O.barrierMaterials.loc}>{O.barrierMaterials.note} {CLINICAL.orificeBarrierMm.note}</Tip></h4>
        <div className="ob-seg" role="radiogroup" aria-label="Barrier material">
          {BARRIERS.map((b) => <button key={b.id} className={r.barrierMaterial === b.id ? 'on' : ''} data-barrier={b.id} onClick={() => setBarrier(b.id)}>{b.label}</button>)}
        </div>
        {thick > 0 && (
          <div className={`ob-status ${thick >= blo - 0.01 && thick <= bhi + 0.01 ? 'ok' : 'warn'}`}><Icon name="shield" /> Barrier about {thick.toFixed(1)} mm ({(r.gpCutBelowOrificeMm ?? 0).toFixed(1)} mm in the canal + {O.barrierFloorLayerMm.v} mm over the floor).</div>
        )}
      </section>

      <section className="ob-sec">
        <h4><span className="n">3</span><span className="grow">Seal the access</span>
          <Tip src={O.coronalLeakage.src} loc={O.coronalLeakage.loc}>{O.coronalLeakage.note}</Tip></h4>
        <div className="ob-seg" role="radiogroup" aria-label="Access seal">
          {CORES.map((c) => <button key={c.id} className={core === c.id ? 'on' : ''} data-core={c.id} title={c.note} onClick={() => setCore(c.id)}>{c.label}</button>)}
        </div>
        {core && <div className="hint muted" style={{ fontSize: 12 }}>{CORES.find((c) => c.id === core)?.note}</div>}
        {core === 'temporaryOnly' && (
          <div className="ob-slider">
            <div className="top"><span>Temporary thickness</span><b>{tempMm.toFixed(1)} mm</b></div>
            <input type="range" min={1} max={7} step={0.5} value={tempMm} aria-label="Temporary thickness" data-testid="temp-mm" onChange={(e) => { setTempMm(+e.target.value); set({ temporaryMm: +e.target.value }); }} />
          </div>
        )}
      </section>

      <section className="ob-sec">
        <h4><span className="n">4</span><span className="grow">Final restoration plan</span>
          <Tip src={CLINICAL.posteriorCuspalCoverage.src} loc={CLINICAL.posteriorCuspalCoverage.loc}>{CLINICAL.posteriorCuspalCoverage.note} {CLINICAL.postOnlyIfNeeded.note}</Tip></h4>
        <div className="ob-seg" role="radiogroup" aria-label="Final restoration">
          {coverOptions.map((c) => <button key={c.id} className={r.coverage === c.id ? 'on' : ''} data-coverage={c.id} onClick={() => { haptic(5); set({ coverage: c.id as Coverage }); }}>{c.label}</button>)}
        </div>
        {r.coverage && <div className="ob-advice"><Icon name="lightbulb" /> <span>{advice}</span></div>}
      </section>

      <section className="ob-sec">
        <h4><span className="n">5</span><span className="grow">Final radiograph and report</span></h4>
        {r.postOpTaken ? (
          <>
            <Radiograph overlay={obturationOverlay(proc, true)} caption="Final post-operative IOPA" compact />
            <div className="ob-report" data-testid="final-report">
              {ctx.map((c) => {
                const ob = proc.canals.canals[c.id]?.obturation;
                const short = ob ? c.geom.apexLen - ob.lengthMm : undefined;
                return (
                  <div key={c.id} className="ob-readout">
                    <div><small>{c.label}</small><b>{ob ? EXTENSION_LABEL[extensionClass(short!)] : 'not filled'}</b></div>
                    <div><small>Voids</small><b className={ob && ob.voids ? 'warn' : 'ok'}>{ob ? ob.voids : '–'}</b></div>
                    <div><small>To apex</small><b>{short !== undefined ? `${short.toFixed(1)} mm` : '–'}</b></div>
                  </div>
                );
              })}
              <div className="ob-readout">
                <div><small>Barrier</small><b>{thick ? `${thick.toFixed(1)} mm` : 'none'}</b></div>
                <div><small>Seal</small><b>{core === 'temporaryOnly' ? 'temporary' : core === 'composite' ? 'composite' : core === 'amalgamCore' ? 'amalgam' : '–'}</b></div>
                <div><small>Plan</small><b>{r.coverage ? COVERAGE.find((c) => c.id === r.coverage)!.label.split(' (')[0] : '–'}</b></div>
              </div>
            </div>
          </>
        ) : (
          <button className="btn ghost full" data-testid="final-xray" disabled={!core} onClick={() => { haptic(12); set({ postOpTaken: true }); }}>
            <Icon name="radiology" /> Expose the final IOPA
          </button>
        )}
      </section>

      <button className="btn primary full" data-testid="confirm" disabled={!core} onClick={finish}>
        <Icon name="fact_check" /> Finish the case
      </button>
    </div>
  );
}
