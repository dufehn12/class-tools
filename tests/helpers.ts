import { createSettingsStore } from '../src/core/storage';
import type { AppContext } from '../src/core/registry';

export function makeCtx(): AppContext {
  localStorage.clear();
  const store = createSettingsStore();
  return { store, langs: () => store.get().languages, goHome: () => { location.hash = '#/'; } };
}
