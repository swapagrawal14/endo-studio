import { useApp } from '../../core/store';
import { getTooth } from '../../data/teeth';
import { getCavityCase } from '../../data/cavityCases';
import { useCavity } from './state';

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI'];

/** Top-bar line for cavity prep: the tooth and the case (class, surface), not the canal anatomy. */
export function CavityTopBarLabel() {
  const caseId = useCavity((s) => s.caseId);
  const fdi = useApp((s) => s.proc.case.fdi);
  const c = getCavityCase(caseId);
  const t = getTooth(c.fdi ?? fdi);
  return <><span className="fdi">{t.fdi}</span> {t.name} · Class {ROMAN[c.cls] ?? c.cls} · {c.surface.replace(/\s*\(.*\)\s*$/, '')}</>;
}
