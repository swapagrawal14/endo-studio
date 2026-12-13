/** `window.__endo` exposes the store for the Playwright walkthrough and for debugging. */
import { useApp } from './store';

export const demoRegistry: Record<string, () => void> = {};

export function exposeTestHooks() {
  (window as any).__endo = {
    store: useApp,
    demo: (stepId: string) => demoRegistry[stepId]?.(),
  };
}
