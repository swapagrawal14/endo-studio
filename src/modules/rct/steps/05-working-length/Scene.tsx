import { useApp } from '../../../../core/store';
import { getSession } from '../../../../anatomy/session';
import { FileAlong } from '../../../../render/Instruments';
import { instrumentPath } from '../../../../render/xray';

/** The measuring file in every canal that has one, with its rubber stop on the reference cusp. */
export function Scene() {
  const fdi = useApp((s) => s.proc.case.fdi);
  const variantId = useApp((s) => s.proc.case.variantId);
  const canals = useApp((s) => s.proc.canals.canals);
  const session = getSession(fdi, variantId);
  return (
    <group>
      {session.model.canals.map((c) => {
        const p = canals[c.spec.id];
        const depth = p?.wlDepth ?? p?.wl;
        if (!p?.found || depth === undefined) return null;
        const path = instrumentPath(session, c, depth, 9);
        return <FileAlong key={c.spec.id} path={path} size={p.wlFile ?? 15} stopAt={c.ref} />;
      })}
    </group>
  );
}
