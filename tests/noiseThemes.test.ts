import { test, expect, vi } from 'vitest';
import { grow, growth } from '../src/features/noise/themes/flower';
import { fireflyTarget, MAX } from '../src/features/noise/themes/fireflies';
import { liveTheme, STAGE_HOLD_MS } from '../src/features/noise/themes/types';
import type { Stage } from '../src/core/types';
import { themeById } from '../src/features/noise/themes';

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
  expect(growth(450).extra).toEqual([1, 1, 1, 1, 1, 1]);
  let prev = growth(0);
  for (let g = 1; g < 460; g++) {
    const p = growth(g);
    expect(p.stem).toBeGreaterThanOrEqual(prev.stem);
    expect(p.bloom).toBeGreaterThanOrEqual(prev.bloom);
    prev = p;
  }
});

test('fireflies gather when quiet, wait when a bit loud, hide when loud', () => {
  expect(MAX).toBe(40);
  expect(fireflyTarget(0, 5)).toBe(MAX);
  expect(fireflyTarget(1, 5)).toBe(5);
  expect(fireflyTarget(2, 30)).toBeLessThan(30);
  expect(fireflyTarget(2, 3)).toBe(3);
  expect(fireflyTarget(3 as Stage, 30)).toBe(0);
});

test('liveTheme applies first setStage immediately and holds subsequent changes for 1.5s', () => {
  vi.useFakeTimers();
  try {
    const host = document.createElement('div');
    const t = liveTheme('hold-test', { ko: '테스트', tr: {} }, () => ({}));
    const inst = t.create(host);
    const wrap = host.querySelector('[data-stage]')!;

    // 첫 호출은 즉시 적용
    inst.setStage(3);
    expect(wrap.getAttribute('data-stage')).toBe('3');
    expect(wrap.getAttribute('data-dir')).toBe('up');

    // 1.5초 이내 변경은 보류되어 깜빡임을 방지
    vi.advanceTimersByTime(500);
    inst.setStage(1);
    expect(wrap.getAttribute('data-stage')).toBe('3');

    // 1.5초 경과 후 반영
    vi.advanceTimersByTime(STAGE_HOLD_MS - 500);
    expect(wrap.getAttribute('data-stage')).toBe('1');
    expect(wrap.getAttribute('data-dir')).toBe('down');

    inst.destroy();
  } finally {
    vi.useRealTimers();
  }
});

test('dragon theme is registered and shows one picture per stage', () => {
  const t = themeById('dragon');
  expect(t.id).toBe('dragon');
  const host = document.createElement('div');
  t.create(host);
  expect([...host.querySelectorAll('img[data-show]')].map(i => i.getAttribute('data-show'))).toEqual(['1', '2', '3']);
});

// 부품 층: 그림 5장이 모두 불러와져야 켜지고, 하나라도 실패하면 옛 그림 방식 그대로
const fakeImage = (ok: (src: string) => boolean) =>
  class {
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    set src(s: string) { queueMicrotask(() => (ok(s) ? this.onload : this.onerror)?.()); }
  };

test('dragon parts layer turns on only after every picture loads', async () => {
  vi.stubGlobal('Image', fakeImage(() => true));
  try {
    const host = document.createElement('div');
    const inst = themeById('dragon').create(host);
    const wrap = host.querySelector('.theme')!;
    expect(wrap.classList.contains('dr-on')).toBe(false);
    expect(host.querySelectorAll('.dr-part').length).toBe(4);
    await new Promise(r => setTimeout(r, 0));
    expect(wrap.classList.contains('dr-on')).toBe(true);
    expect(host.querySelector('.theme-caption-text[data-show="1"]')!.textContent).toBe('어? 용이 뒤척여요');
    inst.destroy();
  } finally { vi.unstubAllGlobals(); }
});

test('dragon keeps the old pictures when a part fails to load', async () => {
  vi.stubGlobal('Image', fakeImage(src => !src.includes('dragon-tail')));
  try {
    const host = document.createElement('div');
    const inst = themeById('dragon').create(host);
    await new Promise(r => setTimeout(r, 0));
    expect(host.querySelector('.theme')!.classList.contains('dr-on')).toBe(false);
    expect(host.querySelector('.theme-caption-text[data-show="1"]')!.textContent).toBe('어? 용이 한쪽 눈을 떴어요');
    inst.destroy();
  } finally { vi.unstubAllGlobals(); }
});

test('dragon pauses its loops while the tab is hidden', () => {
  const host = document.createElement('div');
  const inst = themeById('dragon').create(host);
  const wrap = host.querySelector('.theme')!;
  const desc = Object.getOwnPropertyDescriptor(document, 'hidden');
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
  document.dispatchEvent(new Event('visibilitychange'));
  expect(wrap.classList.contains('dr-paused')).toBe(true);
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
  document.dispatchEvent(new Event('visibilitychange'));
  expect(wrap.classList.contains('dr-paused')).toBe(false);
  inst.destroy();
  if (desc) Object.defineProperty(document, 'hidden', desc); else delete (document as unknown as Record<string, unknown>).hidden;
});
