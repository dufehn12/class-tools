import { createSettingsStore } from '../src/core/storage';
import type { AppContext } from '../src/core/registry';

export function makeCtx(): AppContext {
  localStorage.clear();
  const store = createSettingsStore();
  // 다국어 회귀 검사는 번역을 두 언어 모두 켠 학급으로 진행한다.
  store.update(s => { s.languages = ['ru', 'vi']; });
  return { store, langs: () => store.get().languages, goHome: () => { location.hash = '#/'; } };
}
