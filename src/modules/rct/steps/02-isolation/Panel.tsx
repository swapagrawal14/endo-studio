import type { StepPanelProps } from '../../../../core/types';
import { useApp } from '../../../../core/store';
import { CLAMPS, CLAMP_SOURCE } from '../../../../data/clinical';
import { getTooth } from '../../../../data/teeth';
import { Icon } from '../../../../ui/Icon';
import { Tip } from '../../../../ui/Tip';
import { haptic } from '../../../../ui/haptics';
import { demoRegistry } from '../../../../core/testHooks';
import { demoResult } from '../../../../core/scoring';
import { gradeIsolation } from './grade';

export function Panel({ onComplete }: StepPanelProps) {
  const iso = useApp((s) => s.proc.isolation);
  const fdi = useApp((s) => s.proc.case.fdi);
  const patch = useApp((s) => s.patch);
  const toast = useApp((s) => s.showToast);
  const t = getTooth(fdi);
  demoRegistry.isolation = () => {
    const clamp = CLAMPS.find((c) => (c.fits as readonly string[]).includes(t.cls))!;
    const s = { clampId: clamp.id, ligature: true, damPlaced: true, sealed: true };
    patch('isolation', s);
    onComplete(demoResult(gradeIsolation(s, t.cls)));
  };
  return (
    <div className="stack">
      <div className="label">1 · Choose the clamp <Tip src={CLAMP_SOURCE.src}>{CLAMP_SOURCE.note}</Tip></div>
      <div className="opts">
        {CLAMPS.map((c) => (
          <button key={c.id} className={`opt${iso.clampId === c.id ? ' on' : ''}`} data-clamp={c.id} onClick={() => { haptic(8); patch('isolation', { clampId: c.id }); }}>
            <span>{c.label}<small>{c.note}</small></span>
          </button>
        ))}
      </div>
      <div className="label">2 · Safety</div>
      <button className={`opt${iso.ligature ? ' on' : ''}`} data-testid="ligature" onClick={() => patch('isolation', { ligature: !iso.ligature })}>
        <Icon name={iso.ligature ? 'check_circle' : 'radio_button_unchecked'} fill={iso.ligature} />
        <span>Tie floss ligature to the clamp bow<small>So a slipped or broken clamp can be retrieved</small></span>
      </button>
      <div className="label">3 · Place</div>
      <button className="btn primary full" data-testid="place-dam" disabled={!iso.clampId || iso.damPlaced} onClick={() => { haptic([8, 30, 8]); patch('isolation', { damPlaced: true }); toast('Dam stretched over the clamp and tooth', 'good'); }}>
        <Icon name="shield" /> {iso.damPlaced ? 'Dam placed' : 'Place clamp, dam and frame'}
      </button>
      <button className={`opt${iso.sealed ? ' on' : ''}`} data-testid="seal" disabled={!iso.damPlaced} onClick={() => patch('isolation', { sealed: !iso.sealed })}>
        <Icon name={iso.sealed ? 'check_circle' : 'radio_button_unchecked'} fill={iso.sealed} />
        <span>Invert the dam edges and caulk the margin<small>Stops saliva seeping in around the neck</small></span>
      </button>
      <button className="btn primary full" data-testid="confirm" disabled={!iso.clampId} onClick={() => onComplete(gradeIsolation(iso, t.cls))}>
        <Icon name="fact_check" /> Check isolation
      </button>
    </div>
  );
}
