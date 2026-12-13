import type { StepPanelProps } from '../../../../core/types';
import { useApp } from '../../../../core/store';
import { carveStrokes, getSession, resetCarve } from '../../../../anatomy/session';
import { Icon } from '../../../../ui/Icon';
import { Tip } from '../../../../ui/Tip';
import { haptic } from '../../../../ui/haptics';
import { demoRegistry } from '../../../../core/testHooks';
import { demoResult } from '../../../../core/scoring';
import { BURS } from './burs';
import { computeAccessMetrics, idealAccessStrokes } from './metrics';
import { gradeAccess } from './grade';

const SHAPE_NAME: Record<string, string> = {
  triangle: 'triangular', trapezoid: 'trapezoidal', rhomboid: 'rhomboidal', oval: 'oval', ovalBL: 'oval (buccolingual)', triangleLingual: 'triangular (palatal)', ovalIncisal: 'oval (incisogingival)',
};

function Meter({ label, v, good }: { label: string; v: number; good: boolean }) {
  return (
    <div className="mtr">
      <div className="mtr-top"><span>{label}</span><b className={good ? 'ok' : ''}>{Math.round(v * 100)}%</b></div>
      <div className="meter good-meter"><i style={{ width: `${Math.round(v * 100)}%`, background: good ? 'linear-gradient(90deg,#12c26a,#0f9b4c)' : 'linear-gradient(90deg,#ffb020,#e59a00)' }} /></div>
    </div>
  );
}

export function Panel({ onComplete }: StepPanelProps) {
  const a = useApp((s) => s.proc.access);
  const fdi = useApp((s) => s.proc.case.fdi);
  const variantId = useApp((s) => s.proc.case.variantId);
  const guide = useApp((s) => s.view.guide);
  const setView = useApp((s) => s.setView);
  const patch = useApp((s) => s.patch);
  const session = getSession(fdi, variantId);
  const spec = session.model.spec;
  const shape = SHAPE_NAME[spec.access.shape.v] ?? spec.access.shape.v;
  const m = a.metrics;
  const finish = (demo = false) => {
    const metrics = computeAccessMetrics(session.grid, session.model);
    patch('access', { metrics });
    const r = gradeAccess(metrics, shape);
    onComplete(demo ? demoResult(r) : r);
  };
  const demo = () => {
    resetCarve(session);
    carveStrokes(session, idealAccessStrokes(session.grid, session.model));
    haptic([10, 30, 10]);
    finish(true);
  };
  demoRegistry.access = demo;
  return (
    <div className="stack">
      <div className="howto">
        <Icon name="touch_app" />
        <span><b>Press and hold on the tooth to drill.</b> Hold still to sink, slide to widen. Feel for the "drop" into the chamber, then unroof sideways. Drag the background to rotate; toggle <b>X-ray</b> to see the pulp.</span>
      </div>
      <div className="label">Outline for this tooth <Tip src={spec.access.shape.src} loc={spec.access.shape.loc}>{spec.access.description}</Tip></div>
      <div className="card shape-card"><b>{shape[0].toUpperCase() + shape.slice(1)}</b> on the {spec.access.surface} surface. {spec.access.description}</div>
      {spec.isAnterior && (
        <>
          <div className="label">Bur angle <Tip src="GROSSMAN">Enter perpendicular to the lingual surface just above the cingulum, then rotate the bur parallel to the long axis to reach the chamber and remove the lingual shoulder.</Tip></div>
          <div className="seg">
            <button className={(a.angle ?? 'axial') === 'entry' ? 'on' : ''} onClick={() => patch('access', { angle: 'entry' })}>Perpendicular (entry)</button>
            <button className={(a.angle ?? 'axial') === 'axial' ? 'on' : ''} onClick={() => patch('access', { angle: 'axial' })}>Parallel to long axis</button>
          </div>
        </>
      )}
      <div className="label">Bur</div>
      <div className="opts">
        {BURS.map((b) => (
          <button key={b.id} className={`opt${a.burId === b.id ? ' on' : ''}`} data-bur={b.id} onClick={() => { haptic(8); patch('access', { burId: b.id }); }}>
            <span>{b.label}<small>{b.note}</small></span>
          </button>
        ))}
      </div>
      <button className={`opt${guide ? ' on' : ''}`} onClick={() => setView({ guide: !guide })}>
        <Icon name="target" /> <span>Ghost target outline<small>The textbook outline on the tooth: cut inside it</small></span>
      </button>
      <div className="card live">
        <div className="label" style={{ margin: '0 0 8px' }}>Live check</div>
        <Meter label="Roof removed" v={m?.unroofed ?? 0} good={(m?.unroofed ?? 0) >= 0.9} />
        <Meter label="Outline match" v={m?.outlineIoU ?? 0} good={(m?.outlineIoU ?? 0) >= 0.55} />
        <Meter label="Straight-line access" v={m?.straightLine ?? 0} good={(m?.straightLine ?? 0) >= 0.99} />
        <div className={`safety ${m?.perforation ? 'bad' : (m?.gouge ?? 0) > 0.5 ? 'warn' : 'ok'}`}>
          <Icon name={m?.perforation ? 'error' : (m?.gouge ?? 0) > 0.5 ? 'warning' : 'shield'} fill />
          {m?.perforation ? `Perforation (${m.perforationSite})` : (m?.gouge ?? 0) > 0.5 ? `Floor gouged ${m!.gouge} mm` : 'Floor and walls intact'}
        </div>
      </div>
      <div className="row">
        <button className="btn ghost" onClick={() => { resetCarve(session); patch('access', { metrics: undefined, strokes: 0 }); }}><Icon name="restart_alt" /> Fresh tooth</button>
        <button className="btn ghost" data-testid="demo" onClick={demo}><Icon name="auto_fix_high" /> Show me</button>
      </div>
      <button className="btn primary full" data-testid="confirm" disabled={!m || m.removedMm3 < 1} onClick={() => finish(false)}>
        <Icon name="fact_check" /> Finish access
      </button>
    </div>
  );
}
