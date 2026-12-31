import { expect, test } from 'vitest';
import { ownPhrases, setPhrase, translate } from '../src/i18n/phrasebook';
import { defaultSettings } from '../src/core/storage';
import { DEFAULT_MESSAGES } from '../src/data/messages';
import { PHRASES } from '../src/features/notice/prep';
import { DEFAULTS } from '../src/features/routine/model';
import { QUESTIONS } from '../src/features/question/data';

test('기본 한마디·알림장 문장·하루 습관은 모두 번역이 있다', () => {
  const s = defaultSettings();
  for (const ko of [...DEFAULT_MESSAGES, ...PHRASES, ...Object.values(DEFAULTS).flat()]) {
    const { tr } = translate(s, ko);
    expect(tr.ru, ko).toMatch(/^[А-яё ,.!?—-]+$/i);
    expect(tr.vi, ko).toBeTruthy();
  }
  expect(new Set(QUESTIONS.map(q => q.id)).size).toBe(QUESTIONS.length);
  for (const q of QUESTIONS) { expect(q.tr.ru, q.id).toMatch(/[а-я]/i); expect(q.tr.vi, q.id).toBeTruthy(); expect(q.frame).toContain('___'); }
});

test('시간표·요일·쪽수 줄은 아는 낱말로만 옮기고, 모르는 것이 섞이면 붙이지 않는다', () => {
  const s = defaultSettings();
  s.languages = ['ru', 'vi'];
  expect(translate(s, '12월 9일(수) 시간표: 국어, 수학').tr.ru).toBe('Среда (9.12), расписание: Корейский язык, Математика');
  expect(translate(s, '12월 9일(수) 시간표: 국어, 비밀 과목').tr).toEqual({});
  expect(translate(s, '화요일: 체육복').tr.vi).toBe('Thứ Ba: Đồ thể dục');
  expect(translate(s, '수학 익힘 30쪽').tr.ru).toBe('Математика (тетрадь), стр. 30');
  expect(translate(s, '처음 보는 문장').tr).toEqual({});
});

test('선생님이 적은 번역이 먼저고, 띄어쓰기·문장 부호가 달라도 같은 문장이다', () => {
  const s = defaultSettings();
  setPhrase(s, '물을 자주 마셔요', { ru: 'Пей воду', vi: ' ' });
  expect(translate(s, '물을 자주  마셔요!').tr.ru).toBe('Пей воду');
  expect(translate(s, '물을 자주 마셔요').tr.vi).toContain('uống nước'); // 비운 언어는 기본 번역
  setPhrase(s, '물을 자주 마셔요.', {});
  expect(ownPhrases(s)).toEqual([]);
  s.tools.phrasebook = [1, null, { ko: 3 }, { ko: '가', tr: { ru: 5, vi: 'a' } }];
  expect(ownPhrases(s)).toEqual([{ ko: '가', tr: { vi: 'a' } }]);
});
