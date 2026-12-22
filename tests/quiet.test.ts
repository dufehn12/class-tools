import { test, expect } from 'vitest';
import { QuietClock, freshDay, fmtDuration, parseWeek, weekDates } from '../src/features/noise/quiet';

const day = () => ({ date: '2026-12-21', quietSec: 0, bestSec: 0, done: false });

test('조용한 시간만 쌓고, 목표는 처음 넘을 때 한 번만 알린다', () => {
  const c = new QuietClock(day());
  expect(c.tick(50, true, 1)).toBe(false);
  expect(c.tick(30, false, 1)).toBe(false);
  expect(c.day.quietSec).toBe(50);
  expect(c.tick(20, true, 1)).toBe(true);
  expect(c.tick(20, true, 1)).toBe(false);
  expect(c.day.bestSec).toBe(50);
});

test('목표 0분이면 끈 것', () => { expect(new QuietClock(day()).tick(999, true, 0)).toBe(false); });

test('날짜가 바뀌면 새 하루로 시작한다', () => {
  const saved = { ...day(), quietSec: 300, done: true };
  expect(freshDay(saved, '2026-12-21')).toEqual(saved);
  expect(freshDay(saved, '2026-12-22')).toEqual({ date: '2026-12-22', quietSec: 0, bestSec: 0, done: false });
});

test('fmtDuration', () => { expect(fmtDuration(42.7)).toBe('42초'); expect(fmtDuration(125)).toBe('2분'); });

test('weekDates: 그 주 월~금, 주말이면 지난 월~금, 해가 바뀌어도 맞다', () => {
  const week = ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25'];
  for (const d of ['2026-12-21', '2026-12-25', '2026-12-27']) expect(weekDates(d)).toEqual(week);
  expect(weekDates('2027-01-01')[0]).toBe('2026-12-28');
});

test('parseWeek: 이상한 값과 지난주는 버린다', () => {
  for (const bad of [undefined, null, 3, 'x', []]) expect(parseWeek(bad, '2026-12-22')).toEqual({});
  expect(parseWeek({ '2026-12-21': 60.9, '2026-12-22': 'a', '2026-12-23': NaN, '2026-12-24': -1, '2026-12-18': 5 }, '2026-12-22')).toEqual({ '2026-12-21': 60 });
});
