import './style.css';
import { createSettingsStore } from './core/storage';
import { startRouter } from './core/router';
import { mountBreakButton } from './core/shell';
import { FEATURES } from './features';
import { LANGUAGES } from './i18n/languages';
import type { AppContext } from './core/registry';

const store = createSettingsStore();
const ctx: AppContext = {
  store,
  langs: () => store.get().languages.filter(code => LANGUAGES.some(l => l.code === code)),
  goHome: () => { location.hash = '#/'; },
};
startRouter(document.getElementById('app')!, ctx, FEATURES);
mountBreakButton(ctx);
