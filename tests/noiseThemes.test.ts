import { test, expect } from 'vitest';
import { grow, growth } from '../src/features/noise/themes/flower';
import { fireflyTarget, MAX } from '../src/features/noise/themes/fireflies';
import type { Stage } from '../src/core/types';

test('flower grows only when quiet and never shrinks', () => {
  expect(grow(10, 1000, 0)).toBe(11);
  expect(grow(10, 1000, 1)).toBe(10.5);
  expect(grow(10, 1000, 2)).toBe(10);
  expect(grow(10, 1000, 3)).toBe(10);
});

test('flower reaches full bloom in about two quiet minutes, garden after', () => {
  expect(growth(0).seed).toBe(true);
  expect(growth(60).bloom).toBe(0);
  expect(growth(120).bloom).toBe(1);
  expect(growth(120).extra[0]).toBe(0);
  expect(growth(400).extra).toEqual([1, 1, 1, 1]);
  let prev = growth(0);
  for (let g = 1; g < 420; g++) { const p = growth(g); expect(p.stem).toBeGreaterThanOrEqual(prev.stem); expect(p.bloom).toBeGreaterThanOrEqual(prev.bloom); prev = p; }
});

test('fireflies gather when quiet, wait when a bit loud, hide when loud', () => {
  expect(fireflyTarget(0, 5)).toBe(MAX);
  expect(fireflyTarget(1, 5)).toBe(5);
  expect(fireflyTarget(2, 30)).toBeLessThan(30);
  expect(fireflyTarget(2, 3)).toBe(3);
  expect(fireflyTarget(3 as Stage, 30)).toBe(0);
});
