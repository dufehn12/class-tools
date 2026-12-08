import { test, expect } from 'vitest';
import { rmsToDbfs, Smoother, NOISE_SMOOTHING, stageFor, displayNumber } from '../src/features/noise/meter';

test('rmsToDbfs', () => {
  expect(rmsToDbfs(new Float32Array(128))).toBe(-100);
  expect(rmsToDbfs(new Float32Array(128).fill(1))).toBeCloseTo(0);
  expect(rmsToDbfs(new Float32Array(128).fill(0.1))).toBeCloseTo(-20);
});
test('a short cough does not raise the stage', () => {
  const s = new Smoother({ ...NOISE_SMOOTHING, initial: -60 });
  for (let t = 0; t < 100; t += 10) s.update(-20, 10);
  expect(stageFor(s.value, -35)).toBe(0);
});
test('sustained noise raises the stage', () => {
  const s = new Smoother({ ...NOISE_SMOOTHING, initial: -60 });
  for (let t = 0; t < 3000; t += 10) s.update(-20, 10);
  expect(stageFor(s.value, -35)).toBeGreaterThanOrEqual(2);
});
test('calming down is slower than getting loud', () => {
  const up = new Smoother({ ...NOISE_SMOOTHING, initial: -60 });
  const down = new Smoother({ ...NOISE_SMOOTHING, initial: -20 });
  for (let t = 0; t < 1000; t += 10) { up.update(-20, 10); down.update(-60, 10); }
  expect(up.value - -60).toBeGreaterThan(-20 - down.value);
});
test('stageFor boundaries', () => {
  expect([stageFor(-46, -35), stageFor(-45, -35), stageFor(-35, -35), stageFor(-27, -35)]).toEqual([0, 1, 2, 3]);
});
test('displayNumber clamps', () => {
  expect(displayNumber(-100)).toBe(0); expect(displayNumber(-35)).toBe(65); expect(displayNumber(50)).toBe(120);
});
