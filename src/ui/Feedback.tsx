import type { Feedback } from '../core/types';
import { SOURCE_SHORT } from '../data/citations';
import { Icon } from './Icon';

const ICON = { good: 'check_circle', warn: 'warning', error: 'cancel', info: 'info' } as const;

export function FeedbackList({ items }: { items: Feedback[] }) {
  return (
    <ul className="fb-list">
      {items.map((f, i) => (
        <li key={i} className={`fb ${f.level}`}>
          <Icon name={ICON[f.level]} fill />
          <span>
            {f.text}
            {f.src && <em className="cite">{SOURCE_SHORT[f.src]}{f.loc ? ` · ${f.loc}` : ''}</em>}
          </span>
        </li>
      ))}
    </ul>
  );
}
