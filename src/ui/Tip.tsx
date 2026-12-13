import { useState, type ReactNode } from 'react';
import { Icon } from './Icon';
import { SOURCE_SHORT, type SourceId } from '../data/citations';

/** Info button that opens a textbook note. */
export function Tip({ children, src, loc, label = 'Textbook note' }: { children: ReactNode; src?: SourceId; loc?: string; label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <span className={`tip${open ? ' open' : ''}`}>
      <button type="button" className="tip-btn" aria-label={label} aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="info" />
      </button>
      {open && (
        <span className="tip-pop" role="note" onClick={() => setOpen(false)}>
          {children}
          {src && <span className="cite">{SOURCE_SHORT[src]}{loc ? ` · ${loc}` : ''}</span>}
        </span>
      )}
    </span>
  );
}
