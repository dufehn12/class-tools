import { test, expect } from 'vitest';
import { findNextPeriod, subjectIdFor, formatRemaining, manualEnd } from '../src/features/break/schedule';
import { DEFAULT_BELL } from '../src/data/bell';

const at = (hm: string) => new Date(`2026-12-08T${hm}:00`); // 화요일

test('during break after 2교시 → 3교시', () => {
  expect(findNextPeriod(at('10:33'), DEFAULT_BELL)?.period.label).toBe('3교시');
});
test('class ran over past next start → following period', () => {
  expect(findNextPeriod(at('10:41'), DEFAULT_BELL)?.period.label).toBe('4교시');
});
test('after last period → null', () => { expect(findNextPeriod(at('14:35'), DEFAULT_BELL)).toBeNull(); });
test('unsorted bell is handled', () => {
  const bell = [DEFAULT_BELL[2], DEFAULT_BELL[0], DEFAULT_BELL[1]];
  const r = findNextPeriod(at('09:45'), bell)!;
  expect(r.period.label).toBe('2교시'); expect(r.index).toBe(1);
  expect(r.start.getTime()).toBe(at('09:50').getTime());
});
test('subjectIdFor weekday and weekend', () => {
  const tt = { 1: [], 2: [null, null, 'math'], 3: [], 4: [], 5: [] };
  expect(subjectIdFor(at('10:33'), 2, tt)).toBe('math');
  expect(subjectIdFor(at('10:33'), 0, tt)).toBeNull();
  expect(subjectIdFor(new Date('2026-12-12T10:33:00'), 2, tt)).toBeNull(); // 토요일
});
test('formatRemaining', () => {
  expect(formatRemaining(-5)).toBe('0:00'); expect(formatRemaining(200)).toBe('0:01');
  expect(formatRemaining(9 * 60e3 + 5e3)).toBe('9:05'); expect(formatRemaining(3725e3)).toBe('1:02:05');
});
test('manualEnd', () => { expect(manualEnd(at('12:10'), 10).getTime()).toBe(at('12:20').getTime()); });
