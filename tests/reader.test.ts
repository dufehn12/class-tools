// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { reader, swing } from '../src/features/noise/themes/reader';
import type { Stage } from '../src/core/types';

const STAGES: Stage[] = [0, 1, 2, 3];
const mount = () => {
  const host = document.createElement('div');
  document.body.append(host);
  return { host, theme: reader.create(host), wrap: host.querySelector<HTMLElement>('.theme-reader')! };
};
afterEach(() => { vi.unstubAllGlobals(); document.body.replaceChildren(); });

test('소리가 커질수록 전등과 커튼이 더 크게 흔들린다', () => {
  for (const k of ['lamp', 'curtain'] as const) {
    const v = STAGES.map(s => swing(s)[k]);
    expect([...v].sort((a, b) => a - b)).toEqual(v);
    expect(new Set(v).size).toBe(4);
  }
});

test('단계마다 아이 얼굴과 커튼이 정확히 하나씩 보인다', () => {
  const { wrap, theme } = mount();
  const shownAt = (s: Stage, re: RegExp) => [...wrap.querySelectorAll<HTMLImageElement>('.rd-part')]
    .filter(el => re.test(el.src) && (!el.dataset.show || el.dataset.show.split(' ').includes(String(s)))).length;
  for (const s of STAGES) {
    expect(shownAt(s, /reader-(head-\d|ears)/)).toBe(1);
    expect(shownAt(s, /reader-(body|ears)/)).toBe(1);
    expect(shownAt(s, /reader-curtain/)).toBe(1);
  }
  theme.destroy();
});

test('부품을 하나라도 못 불러오면 옛 그림 4장으로 한 번만 돌아간다', () => {
  const { wrap, theme } = mount();
  expect(wrap.querySelectorAll('.rd-old-bg')).toHaveLength(0);
  wrap.querySelectorAll('.rd-part').forEach(el => el.dispatchEvent(new Event('error')));
  expect(wrap.classList.contains('rd-old')).toBe(true);
  expect(wrap.querySelectorAll('.rd-old-bg')).toHaveLength(4);
  theme.destroy();
});

test('움직임 줄이기 설정이면 전등과 커튼이 멈춰 있다', () => {
  const frames: FrameRequestCallback[] = [];
  vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => frames.push(f));
  vi.stubGlobal('cancelAnimationFrame', () => {});
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  const { wrap, theme } = mount();
  theme.setStage(2);
  for (let i = 1; i <= 40; i++) frames.shift()!(i * 100);
  const css = (m: string) => wrap.querySelector<HTMLElement>(`[data-move="${m}"]`)!.style.transform;
  expect(css('lamp')).toMatch(/^rotate\(0(\.00)?deg\)$/);
  expect(css('curtain')).toMatch(/^skewX\(0(\.00)?deg\)$/);
  theme.destroy();
});
