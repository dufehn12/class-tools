import { test, expect, vi } from 'vitest';
import { mountNoise } from '../src/features/noise';
import { MicError } from '../src/features/noise/mic';
import { THEMES, themeById } from '../src/features/noise/themes';
import { makeCtx } from './helpers';

test('shows friendly message when mic denied', async () => {
  const el = document.createElement('div');
  mountNoise(el, makeCtx(), { startMic: () => Promise.reject(new MicError('denied')) });
  await vi.waitFor(() => expect(el.textContent).toContain('마이크를 허용해 주세요'));
  expect(el.querySelector('button')?.textContent).toContain('다시 시도');
});

test('retry calls startMic again', async () => {
  const el = document.createElement('div');
  const startMic = vi.fn(() => Promise.reject(new MicError('nomic')));
  mountNoise(el, makeCtx(), { startMic });
  await vi.waitFor(() => expect(el.textContent).toContain('마이크를 찾을 수 없어요'));
  el.querySelector('button')!.click();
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
