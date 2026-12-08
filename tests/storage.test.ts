import { test, expect, beforeEach } from 'vitest';
import {
  STORAGE_KEY, loadSettings, defaultSettings, exportSettings, importSettings, ImportError, createSettingsStore,
} from '../src/core/storage';

beforeEach(() => localStorage.clear());

test('returns defaults when empty', () => {
  const s = loadSettings();
  expect(s.languages).toEqual(['ru', 'vi']);
  expect(s.noise).toEqual({ theme: 'house', thresholdDb: -35, showNumber: true });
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
  expect(s.noise).toEqual({ theme: 'bear', thresholdDb: -35, showNumber: true });
  expect(s.languages).toEqual(['ru', 'vi']);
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
  expect(defaultSettings().languages).toEqual(['ru', 'vi']);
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
