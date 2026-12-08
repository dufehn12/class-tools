import { test, expect } from 'vitest';
import { translationsFor, fillTemplate, renderMulti } from '../src/i18n/multi';
import { UI } from '../src/i18n/ui';
import { DEFAULT_PHRASES } from '../src/data/phrases';
import { DEFAULT_SUBJECTS } from '../src/data/subjects';

test('translationsFor keeps order of enabled langs', () => {
  const t = { ko: '물', tr: { vi: 'nước', ru: 'вода' } };
  expect(translationsFor(t, ['ru', 'vi'])).toEqual([{ lang: 'ru', text: 'вода' }, { lang: 'vi', text: 'nước' }]);
});
test('omits languages without translation', () => {
  const t = { ko: '줄넘기 가져오기', tr: { ru: '' } };
  expect(translationsFor(t, ['ru', 'vi'])).toEqual([]);
  const el = renderMulti(t, ['ru', 'vi']);
  expect(el.querySelectorAll('.tr')).toHaveLength(0);
  expect(el.textContent).not.toContain('undefined');
});
test('fillTemplate drops a language when the subject lacks it', () => {
  const subj = { ko: '받아쓰기', tr: { ru: 'Диктант' } };
  const r = fillTemplate(UI.bookTask, { subject: subj });
  expect(r.ko).toBe('다음 시간 받아쓰기 책 꺼내 두기');
  expect(r.tr.ru).toBe('Достань учебник: Диктант');
  expect(r.tr.vi).toBeUndefined();
});
test('renderMulti shows flag image for known languages', () => {
  const el = renderMulti({ ko: '물', tr: { ru: 'вода' } }, ['ru']);
  expect(el.querySelector('.tr[lang="ru"] img.flag')).not.toBeNull();
});
test('renderMulti falls back to a code badge for unknown flag', () => {
  const el = renderMulti({ ko: '물', tr: { en: 'water' } }, ['en']);
  expect(el.querySelector('.tr[lang="en"] .flag-code')?.textContent).toBe('EN');
});
test('every default phrase and subject has ru and vi', () => {
  expect(DEFAULT_PHRASES.length).toBe(11);
  expect(DEFAULT_SUBJECTS.length).toBe(12);
  for (const p of [...DEFAULT_PHRASES, ...DEFAULT_SUBJECTS]) {
    expect(p.tr.ru, p.id).toBeTruthy(); expect(p.tr.vi, p.id).toBeTruthy();
  }
});
