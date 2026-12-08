import type { LangCode, Translatable } from '../core/types';
import { LANGUAGES } from './languages';

export function translationsFor(item: Translatable, langs: LangCode[]): { lang: LangCode; text: string }[] {
  return langs.filter(l => item.tr[l]).map(l => ({ lang: l, text: item.tr[l] }));
}

export function fillTemplate(tpl: Translatable, vars: Record<string, Translatable>): Translatable {
  const fill = (text: string, lang: LangCode | 'ko') =>
    text.replace(/\{(\w+)\}/g, (_, k) => (lang === 'ko' ? vars[k]?.ko : vars[k]?.tr[lang]) ?? '\0');
  const tr: Record<LangCode, string> = {};
  for (const [lang, text] of Object.entries(tpl.tr)) {
    const out = fill(text, lang);
    if (!out.includes('\0')) tr[lang] = out; // 변수 번역이 없으면 그 언어는 뺀다
  }
  return { ko: fill(tpl.ko, 'ko'), tr };
}

export function renderMulti(item: Translatable, langs: LangCode[], className = ''): HTMLElement {
  const root = document.createElement('div');
  root.className = `multi ${className}`.trim();
  const ko = document.createElement('div');
  ko.className = 'ko'; ko.lang = 'ko'; ko.textContent = item.ko;
  root.append(ko);
  for (const { lang, text } of translationsFor(item, langs)) {
    const row = document.createElement('div');
    row.className = 'tr'; row.lang = lang;
    const info = LANGUAGES.find(l => l.code === lang);
    if (info) {
      const img = document.createElement('img');
      img.className = 'flag'; img.src = info.flag; img.alt = '';
      row.append(img);
    } else {
      const badge = document.createElement('span');
      badge.className = 'flag-code'; badge.textContent = lang.toUpperCase();
      row.append(badge);
    }
    row.append(text);
    root.append(row);
  }
  return root;
}
