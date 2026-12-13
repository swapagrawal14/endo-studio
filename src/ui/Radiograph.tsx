import { useEffect, useRef, useState } from 'react';
import { useApp } from '../core/store';
import { getSession } from '../anatomy/session';
import { getScenario } from '../data/scenarios';
import { renderRadiograph, type XrayOverlay } from '../render/xray';
import { Icon } from './Icon';

/** An IOPA rendered from the live voxel tooth. `pre` = pre-operative findings (lesion, caries). */
export function Radiograph({ overlay, caption, compact }: { overlay?: XrayOverlay; caption?: string; compact?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const fdi = useApp((s) => s.proc.case.fdi);
  const variantId = useApp((s) => s.proc.case.variantId);
  const scenarioId = useApp((s) => s.proc.case.scenarioId);
  const gridVersion = useApp((s) => s.gridVersion);
  const [busy, setBusy] = useState(true);
  const [film, setFilm] = useState('');
  const key = JSON.stringify(overlay ?? {});
  useEffect(() => {
    setBusy(true);
    const id = requestAnimationFrame(() => {
      const s = getSession(fdi, variantId);
      const sc = getScenario(scenarioId);
      const r = renderRadiograph(ref.current!, s, sc.iopa, overlay);
      setFilm(r.film);
      setBusy(false);
    });
    return () => cancelAnimationFrame(id);
  }, [fdi, variantId, scenarioId, gridVersion, key]);
  return (
    <figure className={`xray${compact ? ' compact' : ''}`}>
      <div className="xray-frame">
        <canvas ref={ref} aria-label="Periapical radiograph" />
        {busy && <div className="xray-busy"><Icon name="radiology" /> Exposing…</div>}
        <span className="xray-tag">IOPA · {fdi}</span>
      </div>
      {caption && <figcaption>{caption}{film ? <span className="muted"> · size 2 film, {film}</span> : null}</figcaption>}
    </figure>
  );
}
