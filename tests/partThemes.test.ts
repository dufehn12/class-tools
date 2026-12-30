// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { lake, waves } from '../src/features/noise/themes/lake';
import { fireflies, sway } from '../src/features/noise/themes/fireflies';
import { flower, look } from '../src/features/noise/themes/flower';
import type { Stage } from '../src/core/types';

const FILES = Object.keys(import.meta.glob('../public/noise/*.webp')).map(p => p.split('/').pop());
const STAGES: Stage[] = [0, 1, 2, 3];
const THEMES = [['lake', lake], ['fireflies', fireflies], ['flower', flower]] as const;
const mount = (t: typeof lake) => {
  const host = document.createElement('div');
  document.body.append(host);
  const theme = t.create(host);
  return { theme, wrap: host.querySelector<HTMLElement>('.theme')! };
};
const rises = (v: number[]) => v.every((n, i) => i === 0 || n > v[i - 1]);
afterEach(() => { vi.unstubAllGlobals(); document.body.replaceChildren(); });

test('소리가 커질수록 물결, 배, 풀숲이 더 크게 움직인다', () => {
  expect(rises(STAGES.map(s => waves(s).bob))).toBe(true);
  expect(rises(STAGES.map(s => waves(s).tilt))).toBe(true);
  expect(rises(STAGES.map(sway))).toBe(true);
  expect(waves(0).rows).toBe(0);
  expect(waves(3).rows).toBe(4);
});

test('단계마다 오리와 고슴도치가 정확히 하나씩 보인다', () => {
  for (const [t, name] of [[lake, 'duck'], [fireflies, 'hog']] as const) {
    const { wrap, theme } = mount(t);
    for (const s of STAGES) {
      const on = [...wrap.querySelectorAll<HTMLElement>(`[data-move="${name}"]`)].filter(el => el.dataset.show!.split(' ').includes(String(s)));
      expect(on).toHaveLength(1);
    }
    theme.destroy();
  }
});

test('꽃은 씨앗, 싹, 풀, 봉오리, 반쯤, 활짝 순서로 자라고, 핀 뒤에만 바람과 비에 모습이 바뀐다', () => {
  expect([0, 30, 60, 78, 95, 130].map(g => look(g, 0).name)).toEqual(['seed', 'sprout', 'young', 'bud', 'half', 'bloom']);
  expect(STAGES.map(s => look(130, s).name)).toEqual(['bloom', 'breeze', 'wind', 'closed']);
  expect(STAGES.map(s => look(30, s).name)).toEqual(['sprout', 'sprout', 'sprout', 'sprout']);
});

test.each(THEMES)('%s: 쓰는 그림 파일이 모두 있고, 하나라도 못 불러오면 옛 배경으로 한 번만 돌아간다', (_, t) => {
  const { wrap, theme } = mount(t);
  const imgs = [...wrap.querySelectorAll<HTMLImageElement>('img')];
  for (const el of imgs) expect(FILES).toContain(el.src.split('/').pop());
  wrap.querySelectorAll('.tp-bg').forEach(el => el.dispatchEvent(new Event('error')));
  expect(wrap.classList.contains('tp-old')).toBe(true);
  expect(wrap.querySelectorAll('.tp-old-bg')).toHaveLength(1);
  theme.destroy();
});

test('움직임 줄이기 설정이면 오리와 풀숲이 멈춰 있다', () => {
  const frames: FrameRequestCallback[] = [];
  vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => frames.push(f));
  vi.stubGlobal('cancelAnimationFrame', () => {});
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  for (const [t, name, still] of [[lake, 'duck', /^none$/], [fireflies, 'reedL', /^rotate\(0(\.00)?deg\)$/]] as const) {
    frames.length = 0;
    const { wrap, theme } = mount(t);
    theme.setStage(3);
    for (let i = 1; i <= 30; i++) frames.shift()!(i * 100);
    expect(wrap.querySelector<HTMLElement>(`[data-move="${name}"]`)!.style.transform).toMatch(still);
    theme.destroy();
  }
});
