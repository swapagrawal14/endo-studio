import { useCavity } from './state';
import { getCavityCase } from '../../data/cavityCases';
import { CAVITY, CLASS_INFO } from '../../data/cavityPrep';
import './cavity.css';

/** Report-card panel for the cavity module: the measured preparation against its targets. */
export function CavityReport() {
  const ui = useCavity();
  const c = getCavityCase(ui.caseId);
  const m = ui.metrics;
  const amalgam = ui.material === 'amalgam';
  const rows: [string, string, string][] = [];
  if (m) {
    for (const fl of m.floors) rows.push([`${fl.label} into dentin`, `${fl.depth.toFixed(2)} mm`, `${fl.target[0]}-${fl.target[1]} mm (ideal ≈ ${fl.ideal})`]);
    rows.push(['Outline opened', `${Math.round(m.outlineCoverage * 100)}%`, '≥ 90%']);
    rows.push(['Over-extension', `${m.overExtMm.toFixed(2)} mm`, '0 mm']);
    if (m.isthmus) rows.push(['Isthmus', `${m.isthmus.mean.toFixed(2)} mm (${Math.round(m.isthmus.frac * 100)}% ICD)`, '≤ ¼ ICD, never > ⅓']);
    for (const w of m.walls) rows.push([w.name, `${w.deg > 0 ? '+' : ''}${w.deg.toFixed(1)}°`, amalgam ? `${(c.kind === 'occlusal' || c.kind === 'proximalPost' ? CAVITY.amalgamWallConvergenceDeg.v : CAVITY.amalgamPerpWallDeg.v).join('…')}°` : 'not graded']);
    for (const r of m.ridges) rows.push([`${r.side === 1 ? 'Mesial' : 'Distal'} marginal ridge`, `${r.mm.toFixed(2)} mm`, `≥ ${c.fdi % 10 >= 6 ? CAVITY.marginalRidgeMolarMm.v : CAVITY.marginalRidgePremolarMm.v} mm`]);
    if (m.box) rows.push(['Box past contact (F / L / G)', `${m.box.facial.toFixed(2)} / ${m.box.lingual.toFixed(2)} / ${m.box.gingival.toFixed(2)} mm`, `${CAVITY.proximalClearanceMm.v.join('-')} / ${CAVITY.proximalClearanceMm.v.join('-')} / ≥ ${CAVITY.gingivalClearanceMm.v} mm`]);
    if (m.bevel) rows.push(['Enamel bevel', `${m.bevel.widthMm.toFixed(2)} mm`, `${c.cls === 4 ? CAVITY.compositeBevelClassIVMm.v.join('-') : CAVITY.compositeBevelClassIIIMm.v.join('-')} mm`]);
    rows.push(['Remaining dentin over pulp', m.exposure ? 'exposed' : `${m.rdtMm.toFixed(2)} mm`, `≥ ${CAVITY.rdtSafeMm.v} mm`]);
    rows.push(['Soft caries left', `${m.cariesLeftMm3.toFixed(2)} mm³`, `≤ ${CAVITY.cariesLeftToleranceMm3.v} mm³`]);
  }
  return (
    <div className="cv-report" data-testid="cavity-report">
      <div className="cv-report-head">
        <b>{c.title}</b>
        <span>{CLASS_INFO[c.cls].title} · {ui.material === 'amalgam' ? 'Amalgam' : 'Composite'} preparation</span>
      </div>
      {m ? (
        <table>
          <thead><tr><th>Measure</th><th>Yours</th><th>Target</th></tr></thead>
          <tbody>{rows.map(([a, b, t]) => <tr key={a}><td>{a}</td><td>{b}</td><td>{t}</td></tr>)}</tbody>
        </table>
      ) : <p className="muted">Finish the preparation to see its measurements.</p>}
      <small className="muted">Measured on the voxel tooth (0.25 mm voxels). Sturdevant 7e targets; grading bands are the simulator's.</small>
    </div>
  );
}
