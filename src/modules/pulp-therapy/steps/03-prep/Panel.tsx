import type { StepPanelProps } from '../../../../core/types';
import { useApp } from '../../../../core/store';
import { getSession } from '../../../../anatomy/session';
import { PT } from '../../../../data/pulpTherapy';
import { Icon } from '../../../../ui/Icon';
import { Tip } from '../../../../ui/Tip';
import { demoRegistry } from '../../../../core/testHooks';
import { demoResult } from '../../../../core/scoring';
import { ProcBanner } from '../../ProcBanner';
import { INSTRUMENT_LABELS, IRRIGANT_LABELS } from '../../procedures';
import { usePulp, useCurrentCase, type Instrument, type Irrigant, type Removal } from '../../state';
import { idealPrep } from '../../ideal';
import { carvePrep } from '../../carve';
import { Check, Choice, Slider, useCutaway } from '../../ui';
import { gradePrep } from './grade';

const REMOVAL: Record<Removal, string> = {
  selectiveSoft: 'Selective removal to soft dentin over the pulp',
  selectiveFirm: 'Selective removal to firm (leathery) dentin over the pulp',
  stepwise: 'Stepwise excavation (re-enter later)',
  nonselective: 'Non-selective removal to hard dentin everywhere',
};
const INSTR = Object.keys(INSTRUMENT_LABELS) as Instrument[];
const IRR = Object.keys(IRRIGANT_LABELS) as Irrigant[];

export function Panel({ onComplete }: StepPanelProps) {
  useCutaway(true);
  const c = useCurrentCase();
  const proc = c.answer;
  const a = usePulp((s) => s.prep);
  const set = usePulp((s) => s.set);
  const commit = usePulp((s) => s.commit);
  const finish = (demo: boolean) => {
    const ans = demo ? idealPrep(proc) : a;
    if (demo) set('prep', ans);
    const app = useApp.getState();
    try { carvePrep(getSession(app.proc.case.fdi, app.proc.case.variantId), proc, ans); } catch { /* visual only */ }
    app.bumpGrid();
    commit('prep');
    const r = gradePrep(proc, c, ans);
    onComplete(demo ? demoResult(r) : r);
  };
  demoRegistry['pt-prep'] = () => finish(true);
  const instrument = (
    <>
      <div className="label">Instrument for pulp removal</div>
      <Choice options={INSTR} value={a.instrument} onPick={(v) => set('prep', { instrument: v })} labels={INSTRUMENT_LABELS} testid="instr" />
    </>
  );
  return (
    <div className="stack">
      <ProcBanner />
      {proc === 'ipc' && (
        <>
          <div className="label">Caries removal <Tip src="AAPD" loc="Indirect pulp treatment">{PT.ipcPeriphery.v}</Tip></div>
          <Choice options={Object.keys(REMOVAL) as Removal[]} value={a.removal} onPick={(v) => set('prep', { removal: v })} labels={REMOVAL} testid="removal" />
          <Check on={a.periphery} onToggle={() => set('prep', { periphery: !a.periphery })} testid="periphery">Periphery (DEJ, lateral walls) to hard dentin</Check>
        </>
      )}
      {proc === 'dpc' && (
        <>
          <div className="card"><p>Pinpoint exposure, ≈ {c.exposureMm} mm, bright red bleeding, field clean under the dam.</p></div>
          <div className="label">Is this exposure suitable for a direct pulp cap? <Tip src="GROSSMAN" loc="Pulp capping">{PT.dpcMaxExposureMm.note}</Tip></div>
          <Choice options={['suitable', 'unsuitable'] as const} value={a.dpcJudge} onPick={(v) => set('prep', { dpcJudge: v })} labels={{ suitable: 'Suitable', unsuitable: 'Not suitable' }} testid="judge" />
          <div className="label">Exposure site</div>
          <Choice options={['rinse', 'enlarge'] as const} value={a.dpcAction} onPick={(v) => set('prep', { dpcAction: v })} labels={{ rinse: 'Leave it, rinse gently', enlarge: 'Enlarge it to see better' }} testid="action" />
        </>
      )}
      {(proc === 'pulpotomyPrimary' || proc === 'pulpotomyFull') && (
        <>
          <Check on={a.roofRemoved} onToggle={() => set('prep', { roofRemoved: !a.roofRemoved })} testid="roof">Remove the entire chamber roof</Check>
          <Slider label={<>Amputation level vs canal orifices <Tip src="MCDONALD" loc={PT.amputationLevel.loc}>{PT.amputationLevel.v}. + means pulp left in the chamber, − means cut into the canals.</Tip></>} value={a.levelMm} min={-3} max={3} step={0.5} unit="mm" onChange={(v) => set('prep', { levelMm: v })} testid="level" />
          {instrument}
        </>
      )}
      {proc === 'pulpotomyCvek' && (
        <>
          <Slider label={<>Depth of pulp removed below the exposure <Tip src="AAPD" loc={PT.cvekDepthMm.loc}>{PT.cvekDepthMm.note}</Tip></>} value={a.depthMm} min={0} max={6} step={0.5} unit="mm" onChange={(v) => set('prep', { depthMm: v })} testid="depth" />
          {instrument}
        </>
      )}
      {(proc === 'pulpectomyPrimary' || proc === 'apexification') && (
        <>
          <Slider label={<>Working length, short of the radiographic apex <Tip src={proc === 'apexification' ? 'COHEN' : 'MCDONALD'}>{(proc === 'apexification' ? PT.apexWLShortMm : PT.pulpectomyWLShortMm).note}</Tip></>} value={a.wlShortMm} min={0} max={4} step={0.5} unit="mm" onChange={(v) => set('prep', { wlShortMm: v })} testid="wl" />
          {proc === 'pulpectomyPrimary' ? (
            <Slider label={<>Largest hand file <Tip src="MCDONALD">{PT.pulpectomyFileMax.note}</Tip></>} value={a.fileMax} min={15} max={60} step={5} unit="(ISO)" onChange={(v) => set('prep', { fileMax: v })} testid="file" />
          ) : (
            <Choice options={['min', 'full'] as const} value={a.minimalInstrumentation === undefined ? undefined : a.minimalInstrumentation ? 'min' : 'full'} onPick={(v) => set('prep', { minimalInstrumentation: v === 'min' })} labels={{ min: 'Minimal instrumentation, rely on irrigation', full: 'Shape the canal fully' }} testid="instrumentation" />
          )}
          <div className="label">Irrigant</div>
          <Choice options={IRR} value={a.irrigant} onPick={(v) => set('prep', { irrigant: v })} labels={IRRIGANT_LABELS} testid="irrigant" />
        </>
      )}
      <button className="btn primary full" data-testid="confirm" onClick={() => finish(false)}><Icon name="content_cut" /> Done</button>
    </div>
  );
}
