import type { StepPanelProps } from '../../../../core/types';
import { MATERIALS, PT, type MaterialId } from '../../../../data/pulpTherapy';
import { Icon } from '../../../../ui/Icon';
import { Tip } from '../../../../ui/Tip';
import { demoRegistry } from '../../../../core/testHooks';
import { demoResult } from '../../../../core/scoring';
import { ProcBanner } from '../../ProcBanner';
import { PulpXray } from '../../PulpXray';
import { BASE_CHOICES, MATERIAL_CHOICES, baseRule, contactBand, family, layerBand } from '../../procedures';
import { usePulp, useProc, type MatAnswers } from '../../state';
import { idealMat } from '../../ideal';
import { useCutaway } from '../../ui';
import { Choice, Slider } from '../../ui';
import { gradeMaterial } from './grade';

type M = MaterialId | 'none';
const LABELS = Object.fromEntries([...MATERIAL_CHOICES, ...BASE_CHOICES].map((m) => [m, m === 'none' ? 'None' : MATERIALS[m].label])) as Record<M, string>;

export function Panel({ onComplete }: StepPanelProps) {
  useCutaway(true);
  const proc = useProc();
  const a = usePulp((s) => s.mat);
  const done = usePulp((s) => s.done.material);
  const set = usePulp((s) => s.set);
  const commit = usePulp((s) => s.commit);
  const finish = (demo: boolean) => {
    const ans: MatAnswers = demo ? idealMat(proc) : a;
    if (demo) set('mat', ans);
    commit('material');
    const r = gradeMaterial(proc, ans);
    onComplete(demo ? demoResult(r) : r);
  };
  demoRegistry['pt-material'] = () => finish(true);
  const m = a.material;
  const lb = m ? layerBand(proc, m) : null;
  const cb = m && proc === 'pulpotomyPrimary' ? contactBand(m) : null;
  const br = m ? baseRule(proc, m) : null;
  const canal = family(proc) === 'canal';
  return (
    <div className="stack">
      <ProcBanner />
      <div className="label">{proc === 'apexification' ? 'Apical barrier material' : proc === 'pulpectomyPrimary' ? 'Obturating paste' : proc === 'ipc' ? 'Liner over the remaining dentin' : 'Material on the pulp wound'} <Tip src="AAPD">{proc === 'pulpotomyPrimary' ? PT.pulpotomyMedicamentAapd.v : proc === 'pulpectomyPrimary' ? PT.pulpectomyMaterials.note : proc === 'apexification' ? PT.mtaPlugMm.note : PT.mtaPreferred.v}</Tip></div>
      <Choice options={MATERIAL_CHOICES} value={m} onPick={(v) => set('mat', { material: v })} labels={LABELS} testid="mat" />
      {lb && <Slider label={lb.label} value={a.layerMm} min={0.5} max={7} step={0.5} unit="mm" onChange={(v) => set('mat', { layerMm: v })} testid="layer" />}
      {cb && <Slider label={`Contact time (${m === 'ferricSulfate' ? 'burnish, then rinse' : 'pellet blotted almost dry'})`} value={a.contact} min={0} max={cb.unit === 's' ? 60 : 10} step={cb.unit === 's' ? 5 : 1} unit={cb.unit} onChange={(v) => set('mat', { contact: v })} testid="contact" />}
      {br && (
        <>
          <div className="label">Base over it</div>
          <Choice options={BASE_CHOICES} value={a.base} onPick={(v) => set('mat', { base: v })} labels={LABELS} testid="base" />
        </>
      )}
      {proc === 'pulpectomyPrimary' && (
        <>
          <Slider label={<>End of the paste vs working length <Tip src="MCDONALD">{PT.pulpectomyOverfillLimitMm.note}</Tip></>} value={a.fillMm} min={-4} max={3} step={0.5} unit="mm" onChange={(v) => set('mat', { fillMm: v })} testid="fill" />
          <div className="label">Carrier <Tip src="MCDONALD" loc={PT.pasteCarrier.loc}>{PT.pasteCarrier.v}</Tip></div>
          <Choice options={['lentulo', 'syringe', 'plugger', 'handFile'] as const} value={a.carrier} onPick={(v) => set('mat', { carrier: v })} labels={{ lentulo: 'Lentulo spiral, slow speed', syringe: 'Pressure syringe', plugger: 'Endodontic plugger', handFile: 'Hand file, counter-clockwise' }} testid="carrier" />
        </>
      )}
      {(done || canal) && <PulpXray caption={done ? 'Post-placement IOPA' : 'Working IOPA'} compact />}
      <button className="btn primary full" data-testid="confirm" disabled={!m} onClick={() => finish(false)}><Icon name="science" /> Place material</button>
    </div>
  );
}
