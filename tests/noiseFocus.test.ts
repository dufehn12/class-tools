// 집중 시간·숨 고르기 시험
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { breathAt, focusLeft, startFocus, tickFocus } from '../src/features/noise/focus';
import { mountNoise } from '../src/features/noise';
import { makeCtx } from './helpers';

test('조용했던 만큼만 쌓이고, 시끄러워도 줄지 않는다', () => {
  const f = startFocus(1, 1000);
  tickFocus(f, 500, true); tickFocus(f, 900, false); tickFocus(f, 500, true);
  expect(f.quietMs).toBe(1000);
  expect(focusLeft(f, 31_000)).toBe(30_000);
  expect(focusLeft(f, 99_000)).toBe(0);
});
test('숨은 4초씩 들이쉬고 내쉬기 다섯 번', () => {
  expect(breathAt(0)).toEqual({ round: 1, phase: 'in' });
  expect(breathAt(4000)).toEqual({ round: 1, phase: 'out' });
  expect(breathAt(39_999)).toEqual({ round: 5, phase: 'out' });
  expect(breathAt(40_000)).toBeNull();
});

let el: HTMLElement, off: () => void, level: number;
const $ = (s: string) => document.querySelector<HTMLElement>(s)!;
beforeEach(async () => {
  vi.useFakeTimers(); level = -60;
  // 3분을 1/60초씩 그리면 느리다: 한 장면을 0.25초로
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => setTimeout(() => cb(performance.now()), 250));
  vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id));
  document.body.innerHTML = '<div id="a"></div>'; el = $('#a');
  off = mountNoise(el, makeCtx(), { startMic: async () => ({ readDbfs: () => level, stop() {} }) });
  await vi.advanceTimersByTimeAsync(0);
});
afterEach(() => { off(); vi.unstubAllGlobals(); vi.useRealTimers(); });

test('집중 시간: 고르면 줄어들고, 끝나면 조용했던 시간을 알려 준다', async () => {
  $('[data-action="focus"]').click(); $('[data-action="focus-3"]').click();
  expect($('.dialog')).toBeNull();
  await vi.advanceTimersByTimeAsync(60_000);
  expect($('.noise-focus b').textContent).toMatch(/^(2:0\d|1:59)$/);
  await vi.advanceTimersByTimeAsync(121_000);
  expect($('.noise-focus').hidden).toBe(true);
  expect($('.noise-msg').textContent).toContain('집중 시간이 끝났어요');
  expect($('.noise-msg').textContent).toContain('3분 가운데');
  $('[data-action="focus-again"]').click();
  expect($('.noise-focus').hidden).toBe(false);
  $('[data-action="focus"]').click(); // 그만두면 안내 없이 닫힌다
  expect($('.noise-focus').hidden).toBe(true);
  expect($('.noise-msg').hidden).toBe(true);
});
test('숨 고르기: 안내가 번갈아 나오고 스스로 닫히며, Esc로 멈춘다', async () => {
  $('[data-action="breath"]').click();
  expect($('.noise-say').textContent).toContain('들이쉬어요');
  await vi.advanceTimersByTimeAsync(4000);
  expect($('.noise-say').textContent).toContain('내쉬어요');
  await vi.advanceTimersByTimeAsync(36_000);
  expect($('.noise-say').textContent).toContain('편안해졌어요');
  await vi.advanceTimersByTimeAsync(4100);
  expect($('.noise-msg').hidden).toBe(true);
  $('[data-action="breath"]').click();
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  expect($('.noise-msg').hidden).toBe(true);
});
test('나가면 고르는 창과 타이머를 치운다', () => {
  $('[data-action="focus"]').click(); off();
  expect($('.dialog')).toBeNull();
});
