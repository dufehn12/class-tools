import { test, expect, beforeEach } from 'vitest';
import { pageOf } from '../src/data/subjects';
import {
  STORAGE_KEY, loadSettings, defaultSettings, exportSettings, importSettings, ImportError, createSettingsStore,
} from '../src/core/storage';

beforeEach(() => localStorage.clear());

test('returns defaults when empty', () => {
  const s = loadSettings();
  expect(s.languages).toEqual([]);
  expect(s.noise).toMatchObject({ theme: 'reader', thresholdDb: -35, showNumber: true, bandFilter: true, level: 0, goalMin: 10, loud: 'full', alertBorder: false });
  expect(s.break.chime).toBe(false);
  expect(s.timetable[1]).toHaveLength(6);
});
test('returns defaults on corrupt json', () => {
  localStorage.setItem(STORAGE_KEY, '{oops');
  expect(loadSettings().version).toBe(1);
});
test('fills missing nested fields', () => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, noise: { theme: 'bear' } }));
  const s = loadSettings();
  expect(s.noise).toMatchObject({ theme: 'bear', thresholdDb: -35, showNumber: true, bandFilter: true, goalMin: 10, today: { date: '', quietSec: 0 } });
  expect(s.languages).toEqual([]);
});
test('export → import roundtrip', () => {
  const s = defaultSettings(); s.languages = ['vi'];
  expect(importSettings(exportSettings(s)).languages).toEqual(['vi']);
});
test('import rejects foreign file with korean message', () => {
  expect(() => importSettings('{"hello":1}')).toThrow('수업 도구 설정 파일이 아니에요.');
  expect(() => importSettings('not json')).toThrow(ImportError);
});
test('store saves and notifies', () => {
  const st = createSettingsStore(); const seen: string[] = [];
  st.subscribe(s => seen.push(s.noise.theme));
  st.update(s => { s.noise.theme = 'bear'; });
  expect(seen).toEqual(['bear']);
  expect(loadSettings().noise.theme).toBe('bear');
});
test('defaultSettings returns independent copies', () => {
  const a = defaultSettings(); a.languages.push('en');
  expect(defaultSettings().languages).toEqual([]);
});
test('import drops malformed list items', () => {
  const s = defaultSettings();
  const raw = JSON.parse(exportSettings(s));
  raw.bellSchedule = [{ label: '1교시', start: '09:00', end: '09:40' }, { label: 3 }, 'x'];
  expect(importSettings(JSON.stringify(raw)).bellSchedule).toEqual([{ label: '1교시', start: '09:00', end: '09:40' }]);
});
test('import of another version is refused, not silently reset', () => {
  expect(() => importSettings('{"app":"class-tools","version":2,"languages":["vi"]}')).toThrow(ImportError);
});
test('old saved subjects get the new grade 1~6 subjects once, keeping edits', () => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, subjects: [
    { id: 'math', ko: '셈하기', tr: { ru: 'a', vi: 'b' } },
    { id: 'custom', ko: '독서', tr: { ru: 'c', vi: 'd' } },
  ] }));
  const s = loadSettings();
  expect(s.subjects.find(x => x.id === 'math')?.ko).toBe('셈하기');
  expect(s.subjects.find(x => x.id === 'custom')).toBeTruthy();
  expect(s.subjects.some(x => x.id === 'science')).toBe(true);
  expect(s.subjects.some(x => x.id === 'season')).toBe(true);
  expect(s.subjectsRev).toBeGreaterThan(0);
  // 이미 받은 뒤 선생님이 지운 과목은 다시 생기지 않는다
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...s, subjects: s.subjects.filter(x => x.id !== 'science') }));
  expect(loadSettings().subjects.some(x => x.id === 'science')).toBe(false);
});

test('old settings load with new defaults', () => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, classroom: { name: '2학년 3반' } }));
  const s = loadSettings();
  expect(s.classroom).toEqual({ name: '2학년 3반', grade: 0 });
  expect(s.events).toEqual([]);
  expect(s.hiddenEvents).toEqual([]);
  expect(s.notice).toEqual({ size: 3 });
});

test('invalid events and pages are dropped', () => {
  const raw: any = { ...defaultSettings(), events: [{ name: '현장체험', date: '2026-12-13' }, { name: 'x', date: '12/13' }, 'junk'],
    hiddenEvents: ['토요휴업일', 3] };
  raw.subjects[0] = { ...raw.subjects[0], page: '45' };
  raw.subjects[2] = { ...raw.subjects[2], page: 45 };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(raw));
  const s = loadSettings();
  expect(s.events).toEqual([{ name: '현장체험', date: '2026-12-13' }]);
  expect(s.hiddenEvents).toEqual(['토요휴업일']);
  expect(pageOf(s.subjects[0])).toBeNull();
  expect(pageOf(s.subjects[2])).toBe(45);
});

test('invalid weekly dropped', () => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, weekly: [{ day: 3, text: '체육복' }, { day: 6, text: 'x' }, { day: 2 }, 'junk'] }));
  expect(loadSettings().weekly).toEqual([{ day: 3, text: '체육복' }]);
});

test('이전 자동 번역 조합은 끄고 새로 선택한 조합은 유지한다', () => {
  const both = ['ru', 'vi'];
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, languages: both }));
  expect(loadSettings().languages).toEqual([]);
  const store = createSettingsStore();
  store.update(s => { s.languages = both; });
  expect(loadSettings().languages).toEqual(both);
  expect(importSettings(exportSettings(store.get())).languages).toEqual(both);
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, languages: ['vi'] }));
  expect(loadSettings().languages).toEqual(['vi']);
});
