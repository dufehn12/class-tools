import './fonts.css';
import './ui/theme.css';
import './style.css';
import { installFilters } from './ui/icons';
import { createSettingsStore } from './core/storage';
import { startRouter } from './core/router';
import { mountBreakButton } from './core/shell';
import { FEATURES } from './features';
import { LANGUAGES } from './i18n/languages';
import { applyFont } from './data/fonts';
import type { AppContext } from './core/registry';
import { startAutoBackup } from './core/backup';
import { advanceLessons } from './data/lessons';

installFilters();
const store = createSettingsStore();
applyFont(store.get().font);
store.subscribe(s => applyFont(s.font));
const ctx: AppContext = {
  store,
  langs: () => store.get().languages.filter(code => LANGUAGES.some(l => l.code === code)),
  goHome: () => { location.hash = '#/'; },
};
startRouter(document.getElementById('app')!, ctx, FEATURES);
mountBreakButton(ctx);
startAutoBackup(ctx);
// 수업이 끝나면 그 과목 쪽수를 지도서의 다음 차시 쪽으로 넘긴다 (먼저 사본으로 확인해 15초마다 저장하지 않게)
const nextLessons = () => { const now = new Date(); if (advanceLessons(structuredClone(store.get()), now)) store.update(s => { advanceLessons(s, now); }); };
nextLessons();
setInterval(nextLessons, 15e3);
