import { useState } from 'react';
import type { CanalProgress, StepPanelProps } from '../../../../core/types';
import { useApp } from '../../../../core/store';
import { carveStrokes, getSession } from '../../../../anatomy/session';
import { ISO_COLOURS } from '../../../../data/clinical';
import { Icon } from '../../../../ui/Icon';
import { Tip } from '../../../../ui/Tip';
import { haptic } from '../../../../ui/haptics';
import { demoRegistry } from '../../../../core/testHooks';
import { demoResult } from '../../../../core/scoring';
import { computeAccessMetrics, idealAccessStrokes } from '../03-access/metrics';
import { PRECURVE_DEG, gradeCanals } from './grade';

type Motion = NonNullable<CanalProgress['negotiation']>['motion'];
const MOTIONS: { id: Motion; label: string }[] = [
  { id: 'watchWinding', label: 'Watch-winding' },
  { id: 'balancedForce', label: 'Balanced force' },
  { id: 'filing', label: 'Push-pull filing' },
];

/** Floor-map hint for a canal, following Krasner & Rankow and Cohen. */
function hintFor(id: string, isMaxMolar: boolean): string {
  if (id === 'MB2') return 'MB2 lies on the line from MB1 to the palatal orifice, about 1.8 mm (up to ~3.5 mm) palatal to MB1, often under a dentin shelf.';
  if (id === 'MM') return 'The middle mesial canal hides in the groove (isthmus) between MB and ML: trough gently along it.';
  if (id === 'DL') return 'A second distal canal: if the distal orifice is not centred buccolingually, look for its partner on the other side.';
  if (id === 'Li' || id === 'L') return 'The lingual canal of a lower incisor or premolar is reached by extending the access incisally / lingually and precurving the file.';
  return isMaxMolar ? 'Orifices sit at the corners where the floor meets the walls, at the ends of the dark developmental lines.' : 'Follow the dark floor lines to where the floor meets the wall.';
}

export function Panel({ onComplete }: StepPanelProps) {
  const fdi = useApp((s) => s.proc.case.fdi);
  const variantId = useApp((s) => s.proc.case.variantId);
  const cs = useApp((s) => s.proc.canals);
  const access = useApp((s) => s.proc.access);
  const active = useApp((s) => s.activeCanal);
  const setActive = useApp((s) => s.setActiveCanal);
  const patch = useApp((s) => s.patch);
  const toast = useApp((s) => s.showToast);
  const session = getSession(fdi, variantId);
  const { model } = session;
  const [size, setSize] = useState(10);
  const [motion, setMotion] = useState<Motion>('watchWinding');
  const [precurve, setPrecurve] = useState(false);
  const [binding, setBinding] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const found = model.canals.filter((c) => cs.canals[c.spec.id]?.found);
  const cur = model.canals.find((c) => c.spec.id === active && cs.canals[c.spec.id]?.found) ?? found[0];
  const accessOk = (access.metrics?.unroofed ?? 0) >= 0.6;

  const setCanal = (id: string, v: Partial<CanalProgress>) => {
    const st = useApp.getState().proc.canals;
    patch('canals', { canals: { ...st.canals, [id]: { ...st.canals[id], ...v } } });
  };
  const prepAccess = () => {
    carveStrokes(session, idealAccessStrokes(session.grid, model));
    patch('access', { metrics: computeAccessMetrics(session.grid, model) });
    toast('Textbook access prepared', 'info');
  };
  const advance = (forced = false) => {
    if (!cur) return;
    const est = cur.canalLen - 1;
    // anything above #15 is too stiff to scout an unprepared canal: it binds short
    if (size >= 20 && !forced) {
      setBinding(cur.spec.id);
      haptic([40, 40, 40]);
      toast(`#${size} binds about 4 mm short`, 'warn');
      return;
    }
    setBinding(null);
    haptic([10, 20, 10, 20, 10]);
    setCanal(cur.spec.id, { negotiated: true, negotiation: { size, motion, precurved: precurve, forced, depth: forced ? est - 2 : est } });
    toast(forced ? 'Forced: the file is stuck short. Possible ledge.' : `${cur.spec.label} patent to the estimated length`, forced ? 'error' : 'good');
  };
  demoRegistry.canals = () => {
    if (!accessOk) prepAccess();
    const canals = { ...useApp.getState().proc.canals.canals };
    for (const c of model.canals) canals[c.spec.id] = { ...canals[c.spec.id], found: true, negotiated: true, negotiation: { size: 10, motion: 'watchWinding', precurved: c.spec.curvatureDeg >= PRECURVE_DEG, forced: false, depth: c.canalLen - 1 } };
    const s = { ...useApp.getState().proc.canals, canals, extirpated: true, explorerTaps: model.canals.length };
    patch('canals', s);
    onComplete(demoResult(gradeCanals(s, model.canals)));
  };

  return (
    <div className="stack">
      {!accessOk && (
        <div className="card warn-card">
          <b><Icon name="warning" fill /> The chamber is not open enough.</b>
          <p>You cannot see the floor through the roof. Go back and finish the access, or let the app prepare the textbook access (your Access score stays as it is).</p>
          <button className="btn ghost sm" onClick={prepAccess}><Icon name="auto_fix_high" /> Prepare access for me</button>
        </div>
      )}
      <div className="label">1 · Debride the chamber</div>
      <button className={`opt${cs.extirpated ? ' on' : ''}`} data-testid="extirpate" onClick={() => { haptic(10); patch('canals', { extirpated: true }); }}>
        <Icon name={cs.extirpated ? 'check_circle' : 'cleaning_services'} fill={cs.extirpated} />
        <span>Remove the coronal pulp and irrigate with NaOCl<small>Spoon excavator, then flood the chamber: the floor map shows up</small></span>
      </button>
      <div className="label">2 · Find every orifice with the DG 16 <Tip src="KRASNER">Laws of orifice location: orifices lie at the junction of the walls and the floor, at the angles of the floor-wall junction, and at the ends of the root developmental fusion lines. The floor is darker than the walls.</Tip></div>
      <div className="howto"><Icon name="touch_app" /><span><b>Tap the chamber floor</b> where you expect an orifice. The explorer "catches" when you hit one. Drag the background to look around.</span></div>
      <div className="orifices">
        {model.canals.map((c) => {
          const f = cs.canals[c.spec.id]?.found;
          return (
            <button key={c.spec.id} className={`orf${f ? ' found' : ''}${cur?.spec.id === c.spec.id && f ? ' on' : ''}`} disabled={!f} onClick={() => setActive(c.spec.id)} data-canal={c.spec.id}>
              <Icon name={f ? 'check_circle' : 'help'} fill={f} /> {f ? c.spec.id : '?'}
            </button>
          );
        })}
        <span className="muted small">{found.length} of {model.canals.length} expected · {cs.missedTaps} misses</span>
      </div>
      {found.length < model.canals.length && (
        <button className="btn ghost sm" onClick={() => setHint(hintFor(model.canals.find((c) => !cs.canals[c.spec.id]?.found)!.spec.id, model.spec.cls.endsWith('Molar') && model.spec.arch === 'maxillary'))}>
          <Icon name="lightbulb" /> Hint for the next canal
        </button>
      )}
      {hint && <div className="note"><Icon name="lightbulb" fill /><span>{hint}</span></div>}

      {cur && (
        <>
          <div className="label">3 · Scout {cur.spec.label} <Tip src="COHEN">Scout with a small stainless-steel K-file (#08-#10), lubricated, with a watch-winding motion. Precurve the tip in curved canals. Never force a file that binds.</Tip></div>
          <div className="files">
            {[6, 8, 10, 15, 20, 25].map((n) => (
              <button key={n} className={`file-chip${size === n ? ' on' : ''}`} onClick={() => setSize(n)} data-size={n}>
                <i style={{ background: ISO_COLOURS[n].hex }} />#{String(n).padStart(2, '0')}
              </button>
            ))}
          </div>
          <div className="seg">{MOTIONS.map((m) => <button key={m.id} className={motion === m.id ? 'on' : ''} onClick={() => setMotion(m.id)}>{m.label}</button>)}</div>
          <button className={`opt${precurve ? ' on' : ''}`} onClick={() => setPrecurve(!precurve)}>
            <Icon name={precurve ? 'check_circle' : 'radio_button_unchecked'} fill={precurve} />
            <span>Precurve the file tip<small>This canal curves about {cur.spec.curvatureDeg}° (Schneider)</small></span>
          </button>
          {binding === cur.spec.id ? (
            <div className="row">
              <button className="btn danger" onClick={() => advance(true)}>Force it down</button>
              <button className="btn ghost" onClick={() => { setBinding(null); setSize(10); }}>Withdraw, go to #10</button>
            </div>
          ) : (
            <button className="btn ghost full" data-testid="advance" onClick={() => advance(false)}><Icon name="vertical_align_bottom" /> Advance to the estimated length ({(cur.canalLen - 1).toFixed(1)} mm)</button>
          )}
        </>
      )}
      <button className="btn primary full" data-testid="confirm" disabled={!found.length} onClick={() => onComplete(gradeCanals(useApp.getState().proc.canals, model.canals))}>
        <Icon name="fact_check" /> Done locating and scouting
      </button>
    </div>
  );
}
