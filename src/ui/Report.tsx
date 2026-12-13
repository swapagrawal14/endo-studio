import { useApp } from '../core/store';
import { getModule } from '../modules';
import { letter, totalScore } from '../core/scoring';
import { getTooth, getVariant } from '../data/teeth';
import { Icon } from './Icon';
import { ScoreRing } from './ScoreRing';
import { FeedbackList } from './Feedback';
import { Radiograph } from './Radiograph';
import { obturationOverlay } from '../modules/rct/overlay';

export function Report() {
  const moduleId = useApp((s) => s.moduleId);
  const results = useApp((s) => s.results);
  const proc = useApp((s) => s.proc);
  const setScreen = useApp((s) => s.setScreen);
  const goto = useApp((s) => s.goto);
  const resetProcedure = useApp((s) => s.resetProcedure);
  const mod = getModule(moduleId);
  const total = totalScore(mod.steps, results);
  const L = letter(total);
  const t = getTooth(proc.case.fdi);
  const v = getVariant(proc.case.fdi, proc.case.variantId);
  return (
    <div className="report" data-testid="report">
      <header className="report-head">
        <button className="icon-btn" onClick={() => setScreen('procedure')} aria-label="Back to the procedure"><Icon name="arrow_back" /></button>
        <div>
          <h1>Report card</h1>
          <p className="muted">{mod.title} · {t.fdi} {t.name} · {v.label}</p>
        </div>
        <button className="btn ghost hide-print" onClick={() => window.print()}><Icon name="photo_camera" /> Save / print</button>
      </header>
      <section className="report-top">
        <ScoreRing score={total} size={132} label={L.grade} />
        <div className="report-sum">
          <h2>{L.label}</h2>
          <p>Weighted across all {mod.steps.length} steps. Each step's weight reflects how much it decides the outcome of the treatment.</p>
          <div className="row">
            <button className="btn primary" onClick={() => { resetProcedure(); setScreen('procedure'); }}><Icon name="restart_alt" /> Redo this tooth</button>
            <button className="btn ghost" onClick={() => { goto(0); setScreen('procedure'); }}><Icon name="dentistry" /> Pick another tooth</button>
          </div>
        </div>
        <div className="report-xray">
          {mod.ReportXray ? <mod.ReportXray /> : <Radiograph overlay={obturationOverlay(proc, true)} caption="Post-operative IOPA" compact />}
        </div>
      </section>
      <section className="report-steps">
        {mod.steps.map((s, i) => {
          const r = results[s.id];
          return (
            <article key={s.id} className="rs">
              <div className="rs-head">
                <span className="rs-n">{String(i + 1).padStart(2, '0')}</span>
                <b>{s.title}</b>
                <span className={`rs-score ${!r ? 'none' : r.score >= 80 ? 'good' : r.score >= 60 ? 'warn' : 'bad'}`}>{r ? r.score : '–'}</span>
              </div>
              {r ? <FeedbackList items={r.feedback} /> : <p className="muted">Not attempted.</p>}
            </article>
          );
        })}
      </section>
      <footer className="home-foot"><span>Teaching model, not for clinical use.</span><span>Dr. Swapnil Agrawal, BDS</span></footer>
    </div>
  );
}
