import { useApp } from '../core/store';
import { getTooth, getVariant } from '../data/teeth';
import { totalScore } from '../core/scoring';
import type { ProcedureModule } from '../core/types';
import { Icon } from './Icon';

export function TopBar({ mod }: { mod: ProcedureModule }) {
  const fdi = useApp((s) => s.proc.case.fdi);
  const variantId = useApp((s) => s.proc.case.variantId);
  const results = useApp((s) => s.results);
  const view = useApp((s) => s.view);
  const setView = useApp((s) => s.setView);
  const hinglish = useApp((s) => s.hinglish);
  const setHinglish = useApp((s) => s.setHinglish);
  const setScreen = useApp((s) => s.setScreen);
  const t = getTooth(fdi);
  const v = getVariant(fdi, variantId);
  const done = Object.keys(results).length;
  return (
    <header className="topbar">
      <button className="icon-btn" onClick={() => setScreen('home')} aria-label="Back to modules"><Icon name="arrow_back" /></button>
      <div className="tb-title">
        <b>{mod.title}</b>
        {mod.TopBarLabel ? <span className="tb-tooth"><mod.TopBarLabel /></span> : <span className="tb-tooth"><span className="fdi">{t.fdi}</span> {t.name} · {v.label}</span>}
      </div>
      <div className="tb-tools">
        <button className={`chip${view.xray ? ' on' : ''}`} onClick={() => setView({ xray: !view.xray })} aria-pressed={view.xray} title="See-through tooth"><Icon name="visibility" /> <span>X-ray</span></button>
        <button className={`chip${view.cutaway ? ' on' : ''}`} onClick={() => setView({ cutaway: !view.cutaway })} aria-pressed={view.cutaway} title="Cut the tooth in half"><Icon name="flip" /> <span>Cutaway</span></button>
        <button className={`chip${hinglish ? ' on' : ''}`} onClick={() => setHinglish(!hinglish)} aria-pressed={hinglish} title="Hinglish tips"><Icon name="translate" /> <span>Hinglish</span></button>
        <button className={`chip hide-sm${view.lite ? ' on' : ''}`} onClick={() => setView({ lite: !view.lite })} aria-pressed={view.lite} title="Lighter rendering for slower phones"><Icon name="speed" /> <span>Lite</span></button>
        {done > 0 && (
          <button className="score-chip" onClick={() => setScreen('report')} title="Report card">
            <Icon name="trophy" fill /> {totalScore(mod.steps.filter((s) => results[s.id]), results)}
          </button>
        )}
      </div>
    </header>
  );
}
