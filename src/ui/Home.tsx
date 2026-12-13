import { MODULES } from '../modules';
import { useApp } from '../core/store';
import { Icon } from './Icon';

export function Home() {
  const startModule = useApp((s) => s.startModule);
  return (
    <div className="home">
      <div className="home-glow" />
      <header className="home-head">
        <div className="brand"><span className="brand-mark"><Icon name="dentistry" fill /></span> Endo Studio</div>
        <span className="byline">Dr. Swapnil Agrawal, BDS</span>
      </header>
      <section className="hero">
        <h1>Do a root canal on any tooth.<br /><span>Step by step, in 3D.</span></h1>
        <p>Pick any of the 32 permanent teeth and its canal anatomy, then diagnose, isolate, drill the access, find every canal, shape, irrigate and obturate. Every step is scored against the textbook.</p>
        <button className="btn primary big" data-testid="start-rct" onClick={() => startModule('rct')}>
          <Icon name="play_arrow" fill /> Start root canal treatment
        </button>
      </section>
      <section className="modules">
        {MODULES.map((m) => (
          <article key={m.id} className={`mod ${m.status}`}>
            <div className="mod-ico"><Icon name={m.icon} fill /></div>
            <div className="mod-txt">
              <h3>{m.title}</h3>
              <p>{m.subtitle}</p>
              {m.status === 'planned' && m.roadmap && (
                <ul>{m.roadmap.map((r) => <li key={r}>{r}</li>)}</ul>
              )}
            </div>
            {m.status === 'ready' ? (
              <button className="btn primary" onClick={() => startModule(m.id)}>Open</button>
            ) : (
              <span className="pill">Coming next</span>
            )}
          </article>
        ))}
      </section>
      <footer className="home-foot">
        <span>Teaching model, not for clinical use.</span>
        <span>Dr. Swapnil Agrawal, BDS</span>
      </footer>
    </div>
  );
}
