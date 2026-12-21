import { test, expect } from 'vitest';
import { rmsToDbfs, Smoother, NOISE_SMOOTHING, stageFor, displayNumber, calibrateThreshold, levelThreshold } from '../src/features/noise/meter';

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

const quiet = (db: number, n = 50) => Array.from({ length: n }, () => db);
test('calibrateThreshold: threshold sits 20 dB above the quiet floor', () => {
  expect(calibrateThreshold(quiet(-55))).toEqual({ ok: true, thresholdDb: -35 });
});
test('calibrateThreshold: a few coughs do not move the floor', () => {
  const samples = [...quiet(-55, 45), -20, -20, -20, -20, -20];
  expect(calibrateThreshold(samples)).toEqual({ ok: true, thresholdDb: -35 });
});
test('calibrateThreshold: stays inside the slider range', () => {
  expect(calibrateThreshold(quiet(-80))).toEqual({ ok: true, thresholdDb: -60 });
  expect(calibrateThreshold(quiet(-35))).toEqual({ ok: true, thresholdDb: -15 });
});
test('calibrateThreshold: no signal, already loud, or too few samples fail with a reason', () => {
  expect(calibrateThreshold(quiet(-100))).toEqual({ ok: false, reason: 'silent' });
  expect(calibrateThreshold(quiet(-20))).toEqual({ ok: false, reason: 'loud' });
  expect(calibrateThreshold(quiet(-55, 5))).toEqual({ ok: false, reason: 'few' });
});

test('calibrateThreshold: 평소 목소리가 충분히 크면 둘의 가운데, 아니면 바닥 + 20dB', () => {
  expect(calibrateThreshold(quiet(-55), quiet(-25))).toEqual({ ok: true, thresholdDb: -40 });
  expect(calibrateThreshold(quiet(-55), quiet(-50))).toEqual({ ok: true, thresholdDb: -35 });
});

test('levelThreshold: 목소리 단계만큼 기준이 오르고, 이상한 값은 0단계로 본다', () => {
  expect(levelThreshold(-35, 0)).toBe(-35);
  expect(levelThreshold(-35, 3)).toBe(-17);
  expect(levelThreshold(-35, 9)).toBe(-35);
});
