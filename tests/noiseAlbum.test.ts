// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { createSettingsStore } from '../src/core/storage';
import { mountNoise } from '../src/features/noise';

let stop = () => {};
beforeEach(() => localStorage.clear());
afterEach(() => { stop(); vi.restoreAllMocks(); document.body.replaceChildren(); });

function open(theme: string, bag?: unknown) {
  const store = createSettingsStore();
  store.update(s => { s.noise.theme = theme; if (bag) s.tools[`noise-bag-${theme}`] = bag; });
  const el = document.createElement('div');
  document.body.append(el);
  stop = mountNoise(el, { store, langs: () => [], goHome() {} }, { startMic: async () => ({ readDbfs: () => -90, stop() {} }) });
  return { el, store, card: () => el.querySelector<HTMLElement>('.noise-find')! };
}

test('모으는 테마에서만 오른쪽에 최근에 찾은 것과 모은 수가 보인다', () => {
  const { el, card } = open('moon', { got: [3, 0], now: 5, ms: 10 });
  expect(card().hidden).toBe(false);
  expect(card().textContent).toBe('토끼2 / 50');
  el.querySelector<HTMLElement>('.noise-themes [data-value="lake"]')!.click();
  expect(card().hidden).toBe(true);
  el.querySelector<HTMLElement>('.noise-themes [data-value="dino"]')!.click();
  expect(card().textContent).toBe('공룡 화석 도감0 / 50');
});

test('도감에는 50칸이 있고 찾은 것만 이름이 보인다', () => {
  const { card } = open('dino', { got: [10, 36], now: 1, ms: 0 });
  card().click();
  const cells = [...document.querySelectorAll('.album-cell')];
  expect(cells).toHaveLength(50);
  expect(cells.filter(c => c.classList.contains('has')).map(c => c.textContent)).toEqual(['트리케라톱스', '티라노사우루스']);
  expect(cells.filter(c => c.textContent === '?')).toHaveLength(48);
  stop();
  stop = () => {};
  expect(document.querySelector('.album')).toBeNull(); // 화면을 나가면 창도 닫힌다
});

test('처음부터 다시 모으기는 물어본 뒤에만 비우고, 다른 도감은 그대로 둔다', () => {
  const { store, card } = open('moon', { got: [1, 2, 3], now: 4, ms: 50 });
  store.update(s => { s.tools['noise-bag-dino'] = { got: [7], now: 8, ms: 1 }; });
  const ask = vi.spyOn(window, 'confirm').mockReturnValue(false);
  const got = (id: string) => (store.get().tools[`noise-bag-${id}`] as { got: number[] }).got;
  card().click();
  document.querySelector<HTMLElement>('[data-action="album-reset"]')!.click();
  expect(got('moon')).toEqual([1, 2, 3]);
  ask.mockReturnValue(true);
  document.querySelector<HTMLElement>('[data-action="album-reset"]')!.click();
  expect(got('moon')).toEqual([]);
  expect(card().textContent).toBe('별자리 도감0 / 50');
  expect(got('dino')).toEqual([7]);
});
