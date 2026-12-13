import { useEffect } from 'react';
import type { StepPanelProps } from '../../../../core/types';
import { useApp } from '../../../../core/store';
import { demoRegistry } from '../../../../core/testHooks';
import { demoResult } from '../../../../core/scoring';
import { Icon } from '../../../../ui/Icon';
import { Tip } from '../../../../ui/Tip';
import { haptic } from '../../../../ui/haptics';
import { CAVITY_CASES, getCavityCase } from '../../../../data/cavityCases';
import { BLACK_SRC, CLASS_INFO, type CavityClass, type Material } from '../../../../data/cavityPrep';
import { ensureField, useCavity } from '../../state';
import { gradeDesign, materialForPrep } from './grade';
import { frameLesion } from '../../camera';
import '../../cavity.css';

const CLASSES: CavityClass[] = [1, 2, 3, 4, 5];

export function Panel({ onComplete }: StepPanelProps) {
  const ui = useCavity();
  const c = getCavityCase(ui.caseId);
  const fdi = useApp((s) => s.proc.case.fdi);
  // show the chosen case's tooth and lesion
  useEffect(() => {
    const f = ensureField();
    const t = setTimeout(() => frameLesion(f, 'bur'), 150);
    return () => clearTimeout(t);
  }, [ui.caseId, fdi]);

  const pick = (id: string) => {
    haptic(8);
    useCavity.getState().set({ caseId: id, clsPick: null, materialPick: null, material: null });
  };
  const finish = (demo = false) => {
    const cls = demo ? c.cls : ui.clsPick;
    const mat: Material | null = demo ? (c.materials.composite.ok ? 'composite' : 'amalgam') : ui.materialPick;
    const material = materialForPrep(c, mat);
    useCavity.getState().set({ clsPick: cls, materialPick: mat, material });
    ensureField(true);
    const r = gradeDesign(c, cls, mat);
    if (mat && !c.materials[mat].allowed) useApp.getState().showToast(`You will prepare this tooth for ${material}, the indicated material.`, 'info');
    onComplete(demo ? demoResult(r) : r);
  };
  demoRegistry['cavity-case'] = () => finish(true);

  return (
    <div className="stack cv">
      <div className="label">Case</div>
      <div className="cv-cases" role="listbox" aria-label="Teaching cases">
        {CAVITY_CASES.map((k) => (
          <button key={k.id} role="option" aria-selected={k.id === c.id} className={`cv-case${k.id === c.id ? ' on' : ''}`} onClick={() => pick(k.id)} data-case={k.id}>
            <span className="fdi">{k.fdi}</span>
            <span><b>{k.title}</b><small>{k.surface}</small></span>
          </button>
        ))}
      </div>
      <div className="card cv-hx">
        <p><b>History.</b> {c.history}</p>
        <p><b>Findings.</b> {c.findings}</p>
        <p className="muted"><b>Approach.</b> {c.approach}. The stained area on the tooth is the lesion.</p>
      </div>
      <div className="label">G.V. Black class <Tip src={BLACK_SRC.src} loc={BLACK_SRC.loc}>{CLASSES.map((k) => `${CLASS_INFO[k].title}: ${CLASS_INFO[k].where}`).join(' ')}</Tip></div>
      <div className="seg" role="radiogroup" aria-label="Class">
        {CLASSES.map((k) => (
          <button key={k} role="radio" aria-checked={ui.clsPick === k} className={ui.clsPick === k ? 'on' : ''} onClick={() => useCavity.getState().set({ clsPick: k })}>Class {CLASS_INFO[k].roman}</button>
        ))}
      </div>
      <div className="label">Restorative material <Tip src="STURDEVANT" loc="Amalgam and composite: indications">Amalgam: stress-bearing posterior surfaces when esthetics is not the priority. Composite: anterior teeth, small caries-driven lesions, esthetic demand.</Tip></div>
      <div className="seg" role="radiogroup" aria-label="Material">
        {(['amalgam', 'composite'] as Material[]).map((m) => (
          <button key={m} role="radio" aria-checked={ui.materialPick === m} className={ui.materialPick === m ? 'on' : ''} onClick={() => useCavity.getState().set({ materialPick: m })}>{m === 'amalgam' ? 'Amalgam' : 'Composite'}</button>
        ))}
      </div>
      <div className="row">
        <button className="btn ghost" data-testid="demo" onClick={() => finish(true)}><Icon name="auto_fix_high" /> Show me</button>
      </div>
      <button className="btn primary full" data-testid="confirm" disabled={!ui.clsPick || !ui.materialPick} onClick={() => finish(false)}>
        <Icon name="fact_check" /> Confirm design
      </button>
    </div>
  );
}
