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

const calibButton = (el: HTMLElement) => Array.from(el.querySelectorAll('button')).find(b => b.textContent?.includes('교실 소리 맞추기'))!;

test('교실 소리 맞추기: 평소 목소리가 조용할 때와 같으면 바닥 소리 + 20dB로 정한다', async () => {
  vi.useFakeTimers();
  try {
    const ctx = makeCtx(); const el = document.createElement('div');
    mountNoise(el, ctx, { startMic: async () => ({ readDbfs: () => -55, stop() {} }) });
    await vi.advanceTimersByTimeAsync(0);
    ctx.store.update(s => { s.noise.thresholdDb = -20; });
    calibButton(el).click();
    expect(el.textContent).toContain('조용히');
    await vi.advanceTimersByTimeAsync(10300);
    expect(ctx.store.get().noise.thresholdDb).toBe(-35);
    expect(el.textContent).toContain('기준을 맞췄어요');
    expect((el.querySelector('input[type=range]') as HTMLInputElement).value).toBe('35');
  } finally { vi.useRealTimers(); }
});

test('교실 소리 맞추기: 소리가 안 들어오면 기준을 바꾸지 않고 안내한다', async () => {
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

test('교실 소리 맞추기: 이미 시끄러우면 기준을 바꾸지 않고 다시 하라고 안내한다', async () => {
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

const FAKE: Parameters<typeof vi.useFakeTimers>[0] = { toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date', 'performance', 'requestAnimationFrame', 'cancelAnimationFrame'] };
const stageOf = (el: HTMLElement) => el.querySelector('[data-stage]')?.getAttribute('data-stage');
const press = (key: string, code = '') => document.dispatchEvent(new KeyboardEvent('keydown', { key, code, bubbles: true }));

test('교실 소리 맞추기: 평소 목소리를 재면 조용할 때와 목소리의 가운데를 기준으로 삼는다', async () => {
  vi.useFakeTimers();
  try {
    const ctx = makeCtx(); const el = document.createElement('div'); let level = -55;
    mountNoise(el, ctx, { startMic: async () => ({ readDbfs: () => level, stop() {} }) });
    await vi.advanceTimersByTimeAsync(0);
    calibButton(el).click();
    await vi.advanceTimersByTimeAsync(5050);
    expect(el.textContent).toContain('평소 목소리');
    level = -25;
    await vi.advanceTimersByTimeAsync(5200);
    expect(ctx.store.get().noise.thresholdDb).toBe(-40);
  } finally { vi.useRealTimers(); }
});

test('숫자 키 0~3으로 목소리 단계를 바꾸고 표지에 이름이 보인다', async () => {
  const ctx = makeCtx(); const el = document.createElement('div');
  const un = mountNoise(el, ctx, { startMic: async () => ({ readDbfs: () => -60, stop() {} }) });
  const sign = () => el.querySelector('.noise-level b')!.textContent! + el.querySelector('.noise-level .ko')!.textContent;
  expect(sign()).toBe('0조용히');
  expect(el.querySelectorAll('.noise-level .tr')).toHaveLength(2); // 러시아어·베트남어 함께
  press('2');
  expect(ctx.store.get().noise.level).toBe(2);
  expect(sign()).toBe('2모둠 이야기');
  expect(el.querySelector('.noise-bar [data-value="2"]')?.getAttribute('aria-pressed')).toBe('true');
  (el.querySelector('.noise-level') as HTMLButtonElement).click();
  expect(ctx.store.get().noise.level).toBe(3);
  un();
});

test('목소리 단계가 높으면 같은 소리에도 덜 반응한다', async () => {
  vi.useFakeTimers(FAKE);
  try {
    const ctx = makeCtx(); ctx.store.update(s => { s.noise.level = 3; }); // 기준 -35 + 18 = -17
    const el = document.createElement('div');
    const un = mountNoise(el, ctx, { startMic: async () => ({ readDbfs: () => -30, stop() {} }) });
    await vi.advanceTimersByTimeAsync(3000);
    expect(stageOf(el)).toBe('0');
    un();
  } finally { vi.useRealTimers(); }
});

test('마이크 없이 쓰기: 「쉿!」(H 키)을 누르면 3단계로 반응했다가 돌아온다', async () => {
  vi.useFakeTimers(FAKE);
  try {
    const el = document.createElement('div');
    const un = mountNoise(el, makeCtx(), { startMic: () => Promise.reject(new MicError('denied')) });
    await vi.advanceTimersByTimeAsync(0);
    Array.from(el.querySelectorAll('button')).find(b => b.textContent === '마이크 없이 쓰기')!.click();
    expect(el.querySelector<HTMLElement>('.noise-msg')!.hidden).toBe(true);
    await vi.advanceTimersByTimeAsync(2000);
    press('ㅗ', 'KeyH'); // 한글 자판이어도 H 자리면 된다
    await vi.advanceTimersByTimeAsync(500);
    expect(stageOf(el)).toBe('3');
    await vi.advanceTimersByTimeAsync(6000);
    expect(stageOf(el)).toBe('0');
    un();
  } finally { vi.useRealTimers(); }
});

test('시끄러울 때 "부드럽게"면 장면은 2단계까지만, 빨간 테두리는 설정대로 켜진다', async () => {
  vi.useFakeTimers(FAKE);
  try {
    const ctx = makeCtx(); ctx.store.update(s => { s.noise.loud = 'gentle'; s.noise.alertBorder = true; });
    const el = document.createElement('div');
    const un = mountNoise(el, ctx, { startMic: async () => ({ readDbfs: () => -10, stop() {} }) });
    await vi.advanceTimersByTimeAsync(4000);
    expect(stageOf(el)).toBe('2');
    expect(el.querySelector('.noise-alert')?.classList.contains('on')).toBe(true);
    un();
  } finally { vi.useRealTimers(); }
});

test('조용한 시간이 쌓여 목표를 넘으면 축하하고, 시끄러운 동안은 쌓이지 않는다', async () => {
  vi.useFakeTimers(FAKE);
  try {
    const ctx = makeCtx(); ctx.store.update(s => { s.noise.goalMin = 1; });
    const el = document.createElement('div'); let level = -60;
    const un = mountNoise(el, ctx, { startMic: async () => ({ readDbfs: () => level, stop() {} }) });
    await vi.advanceTimersByTimeAsync(30_000);
    level = -10;
    await vi.advanceTimersByTimeAsync(20_000); // 시끄러운 20초는 세지 않는다
    expect(ctx.store.get().noise.today.done).toBe(false);
    level = -60;
    await vi.advanceTimersByTimeAsync(45_000);
    expect(el.textContent).toContain('목표 달성!');
    un();
    const today = ctx.store.get().noise.today;
    expect(today.done).toBe(true);
    expect(today.quietSec).toBeGreaterThan(60);
    expect(today.quietSec).toBeLessThan(85);
  } finally { vi.useRealTimers(); }
});

// 가짜 시계로 화면 하나를 띄워 시험한다
async function withClock(run: () => Promise<void>) {
  vi.useFakeTimers(FAKE);
  try { await run(); } finally { vi.useRealTimers(); }
}
const micAt = (db: number) => ({ startMic: async () => ({ readDbfs: () => db, stop() {} }) });

test('교사용 막대는 5초 동안 안 쓰면 흐려지고 마우스·키에 다시 나타난다', () => withClock(async () => {
  const el = document.createElement('div');
  const un = mountNoise(el, makeCtx(), micAt(-60));
  const idle = () => el.querySelector('.noise')!.classList.contains('idle');
  await vi.advanceTimersByTimeAsync(4900);
  expect(idle()).toBe(false);
  await vi.advanceTimersByTimeAsync(200);
  expect(idle()).toBe(true);
  document.dispatchEvent(new Event('pointermove'));
  expect(idle()).toBe(false);
  await vi.advanceTimersByTimeAsync(5100);
  expect(idle()).toBe(true);
  press('Shift');
  expect(idle()).toBe(false);
  un();
}));

test('화면 안에서 장면을 바꾸면 저장되고 지금 단계가 새 장면에 바로 보인다', () => withClock(async () => {
  const ctx = makeCtx(); const el = document.createElement('div');
  const un = mountNoise(el, ctx, micAt(-10));
  await vi.advanceTimersByTimeAsync(8000);
  expect(stageOf(el)).toBe('3');
  expect(el.querySelectorAll('.noise-themes button')).toHaveLength(THEMES.length);
  el.querySelector<HTMLButtonElement>('.noise-themes [data-value="lake"]')!.click();
  await vi.advanceTimersByTimeAsync(50);
  expect(ctx.store.get().noise.theme).toBe('lake');
  expect(el.querySelectorAll('.theme')).toHaveLength(1);
  expect(el.querySelector('.theme-lake')?.getAttribute('data-stage')).toBe('3');
  expect(el.querySelector('.noise-goal-label')?.textContent).toBe('호수가 잔잔했던 시간');
  un();
}));

test('마이크 허용을 기다리는 동안 설명이 보이고, 마이크 없이 쓰다가 다시 켤 수 있다', () => withClock(async () => {
  const el = document.createElement('div'); const rejects: ((e: unknown) => void)[] = [];
  const startMic = vi.fn(() => new Promise<never>((_, rej) => { rejects.push(rej); }));
  const un = mountNoise(el, makeCtx(), { startMic });
  const msg = () => el.querySelector<HTMLElement>('.noise-msg')!;
  expect(msg().hidden).toBe(true);
  await vi.advanceTimersByTimeAsync(700);
  expect(msg().hidden).toBe(false);
  expect(msg().textContent).toContain('허용');
  el.querySelector<HTMLButtonElement>('[data-action="no-mic"]')!.click();
  rejects[0](new MicError('denied')); // 뒤늦게 거절해도 안내가 다시 덮지 않는다
  await vi.advanceTimersByTimeAsync(1000);
  expect(msg().hidden).toBe(true);
  el.querySelector<HTMLButtonElement>('[data-action="mic"]')!.click();
  expect(startMic).toHaveBeenCalledTimes(2);
  un();
}));

test('허용을 기다리는 사이 다시 켜면 먼저 온 마이크는 끈다', async () => {
  const el = document.createElement('div'); const oks: ((m: unknown) => void)[] = [];
  const stops = [vi.fn(), vi.fn()];
  const un = mountNoise(el, makeCtx(), { startMic: () => new Promise<any>(r => { oks.push(r); }) });
  el.querySelector<HTMLButtonElement>('[data-action="mic"]')!.click();
  oks.forEach((ok, i) => ok({ readDbfs: () => -60, stop: stops[i] }));
  await vi.waitFor(() => expect(stops[0]).toHaveBeenCalledOnce());
  expect(stops[1]).not.toHaveBeenCalled();
  un();
  expect(stops[1]).toHaveBeenCalledOnce();
});

test('교실 소리 맞추기를 그만두면 기준은 그대로다', () => withClock(async () => {
  const ctx = makeCtx(); const el = document.createElement('div');
  const un = mountNoise(el, ctx, micAt(-58));
  await vi.advanceTimersByTimeAsync(0);
  calibButton(el).click();
  expect(el.textContent).toContain('1 / 2');
  await vi.advanceTimersByTimeAsync(2050);
  expect(el.querySelector('.noise-count')?.textContent).toBe('3');
  press('Escape');
  await vi.advanceTimersByTimeAsync(12000);
  expect(el.querySelector<HTMLElement>('.noise-msg')!.hidden).toBe(true);
  expect(ctx.store.get().noise.thresholdDb).toBe(-35);
  un();
}));

test('이번 주 기록: 오늘 조용했던 초를 저장하고 막대 5개로 보여 준다. 주말에는 적지 않는다', () => withClock(async () => {
  vi.setSystemTime(new Date(2026, 11, 22, 10, 0)); // 화요일
  const ctx = makeCtx(); ctx.store.update(s => { s.tools['noise-week'] = { '2026-12-21': 300, '2026-12-18': 999, x: 'y' }; });
  const el = document.createElement('div');
  let un = mountNoise(el, ctx, micAt(-60));
  expect(el.querySelectorAll('.noise-week-day')).toHaveLength(5);
  expect(el.querySelector('.noise-week-day.today')?.textContent).toBe('화');
  await vi.advanceTimersByTimeAsync(31_000);
  un();
  const saved = { ...ctx.store.get().tools['noise-week'] as Record<string, number> };
  expect(Object.keys(saved).sort()).toEqual(['2026-12-21', '2026-12-22']);
  expect(saved['2026-12-22']).toBeGreaterThan(25);
  vi.setSystemTime(new Date(2026, 11, 26, 10, 0)); // 토요일
  un = mountNoise(document.createElement('div'), ctx, micAt(-60));
  await vi.advanceTimersByTimeAsync(31_000);
  un();
  expect(ctx.store.get().tools['noise-week']).toEqual(saved);
}));
