import { useEffect, useState } from 'react';
import { useApp } from '../core/store';
import { Icon } from './Icon';

const ICON = { good: 'check_circle', warn: 'warning', error: 'error', info: 'info' } as const;

export function Toast() {
  const toast = useApp((s) => s.toast);
  const [vis, setVis] = useState(false);
  useEffect(() => {
    if (!toast) return;
    setVis(true);
    const t = setTimeout(() => setVis(false), 2600);
    return () => clearTimeout(t);
  }, [toast?.key]);
  if (!toast) return null;
  return (
    <div className={`toast ${toast.level}${vis ? ' show' : ''}`} role="status" aria-live="polite">
      <Icon name={ICON[toast.level]} fill /> <span>{toast.text}</span>
    </div>
  );
}
