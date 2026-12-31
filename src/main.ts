import './fonts.css';
import './home-fonts.css';
import './ui/theme.css';
import './style.css';
import { installFilters } from './ui/icons';
import { createSettingsStore } from './core/storage';
import { startRouter } from './core/router';
import { mountBreakButton } from './core/shell';
import { FEATURES } from './features';
import { LANGUAGES } from './i18n/languages';
import { applyFont } from './data/fonts';
import { applyLook } from './data/looks';
import type { AppContext } from './core/registry';
import { startAutoBackup } from './core/backup';
import { isUnlocked, showLock } from './core/lock';
import { reloadOnUpdate } from './core/update';

reloadOnUpdate();
installFilters();
const store = createSettingsStore();
const dress = (s = store.get()) => { applyFont(s.font); applyLook(s.look); };
dress();
store.subscribe(dress);

function boot() {
  const ctx: AppContext = {
    store,
    langs: () => store.get().languages.filter(code => LANGUAGES.some(l => l.code === code)),
    goHome: () => { location.hash = '#/'; },
  };
  startRouter(document.getElementById('app')!, ctx, FEATURES);
  mountBreakButton(ctx);
  startAutoBackup(ctx);
}

if (isUnlocked()) boot();
else showLock(document.getElementById('app')!, boot);
