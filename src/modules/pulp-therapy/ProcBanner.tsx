import { PROC_LABELS } from '../../data/pulpCases';
import { getTooth } from '../../data/teeth';
import { Icon } from '../../ui/Icon';
import { useCurrentCase, useProc, usePulp } from './state';

/** Shows which case and procedure the remaining steps follow (after any escalation). */
export function ProcBanner() {
  const c = useCurrentCase();
  const p = useProc();
  const esc = usePulp((s) => s.escalated);
  const t = getTooth(c.tooth);
  return (
    <div className="card history">
      <p className="cc"><Icon name="child_care" /> {c.title} · {t.fdi} · {c.age} y</p>
      <p><b>{PROC_LABELS[p]}</b>{esc ? ' (escalated)' : ''}</p>
    </div>
  );
}
