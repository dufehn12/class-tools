import { test, expect, vi } from 'vitest';
import { mountNoise } from '../src/features/noise';
import { MicError } from '../src/features/noise/mic';
import { THEMES, themeById } from '../src/features/noise/themes';
import { makeCtx } from './helpers';

test('shows friendly message when mic denied', async () => {
  const el = document.createElement('div');
  mountNoise(el, makeCtx(), { startMic: () => Promise.reject(new MicError('denied')) });
  await vi.waitFor(() => expect(el.textContent).toContain('마이크를 허용해 주세요'));
  expect(el.querySelector('.noise-msg button')?.textContent).toContain('다시 시도');
});

test('retry calls startMic again', async () => {
  const el = document.createElement('div');
  const startMic = vi.fn(() => Promise.reject(new MicError('nomic')));
  mountNoise(el, makeCtx(), { startMic });
  await vi.waitFor(() => expect(el.textContent).toContain('마이크를 찾을 수 없어요'));
  el.querySelector<HTMLButtonElement>('.noise-msg button')!.click();
  await vi.waitFor(() => expect(startMic).toHaveBeenCalledTimes(2));
});

test('unmount stops mic', async () => {
  const stop = vi.fn(); const el = document.createElement('div');
  const un = mountNoise(el, makeCtx(), { startMic: async () => ({ readDbfs: () => -60, stop }) });
  await new Promise(r => setTimeout(r, 0));
  un();
  expect(stop).toHaveBeenCalledOnce();
});

test('mic that resolves after unmount is stopped', async () => {
  const stop = vi.fn(); let resolve!: (m: any) => void;
  const un = mountNoise(document.createElement('div'), makeCtx(), { startMic: () => new Promise(r => { resolve = r; }) });
  un();
  resolve({ readDbfs: () => -60, stop });
  await vi.waitFor(() => expect(stop).toHaveBeenCalledOnce());
});

test('themeById falls back to first theme', () => { expect(themeById('nope').id).toBe('reader'); });

test('each theme sets data-stage', () => {
  for (const t of THEMES) {
    const h = document.createElement('div'); const i = t.create(h); i.setStage(3);
    expect(h.querySelector('[data-stage]')?.getAttribute('data-stage')).toBe('3'); i.destroy();
  }
});

test('mic unplugged mid-lesson shows message', async () => {
  const el = document.createElement('div'); let ended!: () => void;
  mountNoise(el, makeCtx(), { startMic: async () => ({ readDbfs: () => -60, stop() {}, onEnd(cb: () => void) { ended = cb; } }) });
  await vi.waitFor(() => expect(ended).toBeTypeOf('function'));
  ended();
  expect(el.textContent).toContain('마이크를 찾을 수 없어요');
});

const calibButton = (el: HTMLElement) => Array.from(el.querySelectorAll('button')).find(b => b.textContent?.includes('조용 5초'))!;

test('조용 5초 맞추기: 5초 재서 시끄러움 기준을 바닥 소리 + 20dB로 정한다', async () => {
  vi.useFakeTimers();
  try {
    const ctx = makeCtx(); const el = document.createElement('div');
    mountNoise(el, ctx, { startMic: async () => ({ readDbfs: () => -55, stop() {} }) });
    await vi.advanceTimersByTimeAsync(0);
    ctx.store.update(s => { s.noise.thresholdDb = -20; });
    calibButton(el).click();
    expect(el.textContent).toContain('조용히');
    await vi.advanceTimersByTimeAsync(5200);
    expect(ctx.store.get().noise.thresholdDb).toBe(-35);
    expect(el.textContent).toContain('기준을 맞췄어요');
    expect((el.querySelector('input[type=range]') as HTMLInputElement).value).toBe('-35');
  } finally { vi.useRealTimers(); }
});

test('조용 5초 맞추기: 소리가 안 들어오면 기준을 바꾸지 않고 안내한다', async () => {
  vi.useFakeTimers();
  try {
    const ctx = makeCtx(); const el = document.createElement('div');
    mountNoise(el, ctx, { startMic: async () => ({ readDbfs: () => -100, stop() {} }) });
    await vi.advanceTimersByTimeAsync(0);
    calibButton(el).click();
    await vi.advanceTimersByTimeAsync(5200);
    expect(ctx.store.get().noise.thresholdDb).toBe(-35);
    expect(el.textContent).toContain('마이크를 확인');
  } finally { vi.useRealTimers(); }
});

test('조용 5초 맞추기: 이미 시끄러우면 기준을 바꾸지 않고 다시 하라고 안내한다', async () => {
  vi.useFakeTimers();
  try {
    const ctx = makeCtx(); const el = document.createElement('div');
    mountNoise(el, ctx, { startMic: async () => ({ readDbfs: () => -20, stop() {} }) });
    await vi.advanceTimersByTimeAsync(0);
    calibButton(el).click();
    await vi.advanceTimersByTimeAsync(5200);
    expect(ctx.store.get().noise.thresholdDb).toBe(-35);
    expect(el.textContent).toContain('조용할 때');
  } finally { vi.useRealTimers(); }
});

test('탭이 다시 보이면 숨어 있던 동안의 옛 평균을 버리고 지금 소리부터 잰다', async () => {
  const ctx = makeCtx(); const el = document.createElement('div'); let level = -60;
  const un = mountNoise(el, ctx, { startMic: async () => ({ readDbfs: () => level, stop() {} }) });
  await vi.waitFor(() => expect(el.querySelector('.noise-number')?.textContent).toBe('약 40'));
  level = -20;
  document.dispatchEvent(new Event('visibilitychange'));
  expect(el.querySelector('.noise-number')?.textContent).toBe('약 80');
  un();
});

test('측정을 시작할 때 설정의 말소리 필터 값을 마이크에 넘긴다', async () => {
  const ctx = makeCtx(); ctx.store.update(s => { s.noise.bandFilter = false; });
  const startMic = vi.fn(async (_o?: { bandFilter: boolean }) => ({ readDbfs: () => -60, stop() {} }));
  mountNoise(document.createElement('div'), ctx, { startMic });
  await vi.waitFor(() => expect(startMic).toHaveBeenCalledWith({ bandFilter: false }));
});
