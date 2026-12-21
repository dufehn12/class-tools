import { test, expect } from 'vitest';
import { QuietClock, freshDay, fmtDuration } from '../src/features/noise/quiet';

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
