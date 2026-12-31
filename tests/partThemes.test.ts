// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { lake, waves } from '../src/features/noise/themes/lake';
import { fireflies, sway } from '../src/features/noise/themes/fireflies';
import { flower, look } from '../src/features/noise/themes/flower';
import { moon, lively, STAR_MS } from '../src/features/noise/themes/moon';
import { dino, dig, FOSSIL_MS } from '../src/features/noise/themes/dino';
import { Collector, parseBag, pickNext, emptyBag, type Bag } from '../src/features/noise/themes/collect';
import { DINOS, FINDS, STARS } from '../src/features/noise/themes/finds';
import type { Stage } from '../src/core/types';

const FILES = Object.keys(import.meta.glob('../public/noise/*.webp')).map(p => p.split('/').pop());
const STAGES: Stage[] = [0, 1, 2, 3];
const THEMES = [['lake', lake], ['fireflies', fireflies], ['flower', flower], ['moon', moon], ['dino', dino]] as const;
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

test('단계마다 주인공이 정확히 하나씩 보인다', () => {
  for (const [t, name] of [[lake, 'duck'], [fireflies, 'hog'], [moon, 'robot'], [dino, 'kid']] as const) {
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
  const imgs = [...wrap.querySelectorAll<HTMLImageElement>('img[src]')]; // 빈 별자리 자리는 뺀다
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

test('달 기지와 공룡은 조용할 때 가장 많이 움직이고 시끄러우면 멎는다', () => {
  for (const f of [lively, dig]) {
    expect(rises([...STAGES].reverse().map(f))).toBe(true);
    expect(f(3)).toBe(0);
  }
});

test('별자리와 공룡은 50가지씩이고 이름이 겹치지 않으며 그림이 모두 있다', () => {
  for (const names of [STARS, DINOS]) expect([names.length, new Set(names).size]).toEqual([50, 50]);
  for (const set of Object.values(FINDS)) expect(set.names.map((_, n) => set.file(n)).filter(f => !FILES.includes(f))).toEqual([]);
});

test('무작위로 고르되 없는 것이 먼저 나오고, 다 모은 뒤에는 바로 앞의 것만 피한다', () => {
  expect(pickNext([0, 2], 4, -1, () => 0)).toBe(1);
  expect(pickNext([0, 2], 4, -1, () => 0.99)).toBe(3);
  for (let i = 0; i < 50; i++) expect(pickNext([0, 1, 2], 3, 1)).not.toBe(1);
});

test('조용한 동안에만 쌓이고 50번이면 겹치지 않게 다 모인다', () => {
  const c = new Collector(50, 1000);
  expect(c.tick(900, 0)).toBeNull();
  expect(c.tick(5000, 1)).toBeNull();
  expect(c.progress).toBeCloseTo(0.9);
  for (let i = 0; i < 50; i++) { while (c.tick(100, 0) === null); c.next(); }
  expect(new Set(c.bag.got).size).toBe(50);
  while (c.tick(100, 0) === null); // 다 모은 뒤에 또 나와도 수는 그대로
  expect(c.bag.got).toHaveLength(50);
});

test('시끄러우면 진행 중인 것만 일부 되돌아가고, 한 번에 절반 넘게 잃지 않는다', () => {
  const c = new Collector(50, 1000);
  while (c.tick(100, 0) === null);
  c.next();
  c.tick(800, 0);
  c.tick(1000, 2);
  expect(c.progress).toBeCloseTo(0.76); // 시끄러움: 1초에 4%
  c.tick(1000, 3);
  expect(c.progress).toBeCloseTo(0.68); // 아주 시끄러움: 1초에 8%
  for (let i = 0; i < 60; i++) { c.tick(1000, 3); c.tick(1000, 1); }
  expect(c.progress).toBeCloseTo(0.4); // 처음 0.8의 절반에서 멈춘다
  expect(c.bag.got).toHaveLength(1); // 찾은 것은 그대로
  c.tick(100, 0);
  c.tick(60000, 3);
  expect(c.progress).toBeCloseTo(0.25); // 조용해졌다가 다시 시끄러우면 또 절반까지
});

test('저장된 도감이 망가져 있으면 쓸 수 있는 것만 살린다', () => {
  expect(parseBag(undefined, 50)).toEqual(emptyBag());
  expect(parseBag({ got: [3, 3, 99, -1, '4', 7], now: 80, ms: 500 }, 50)).toEqual({ got: [3, 7], now: -1, ms: 0 });
  expect(parseBag({ got: [1], now: 2, ms: NaN }, 50)).toEqual({ got: [1], now: 2, ms: 0 });
});

test.each([['moon', moon, STAR_MS], ['dino', dino, FOSSIL_MS]] as const)('%s: 찾으면 이름을 알리고 저장하며, 껐다 켜도 이어지고, 시끄러우면 일부 되돌아간다', (id, t, need) => {
  let frame: FrameRequestCallback | null = null;
  vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => { frame = f; return 1; });
  vi.stubGlobal('cancelAnimationFrame', () => {});
  let saved: Bag = emptyBag();
  const keep = { load: () => structuredClone(saved), save: (b: Bag) => { saved = structuredClone(b); } };
  const open = (stage: Stage) => {
    const host = document.createElement('div');
    const theme = t.create(host, keep);
    theme.setStage(stage);
    return { theme, text: () => host.querySelector('.theme-caption-text[data-show="0"]')!.textContent!,
      run: (ms: number) => { for (let now = 0; now < ms;) frame!((now += 90)); } };
  };
  const a = open(0);
  a.run(need * 0.6);
  a.theme.destroy();
  const target = saved.now, half = saved.ms;
  expect(half).toBeGreaterThan(need * 0.5);

  const loud = open(3);
  loud.run(need);
  loud.theme.destroy();
  expect(saved.now).toBe(target);
  expect(saved.ms).toBeCloseTo(half / 2);

  const b = open(0);
  b.run(need * 0.75);
  expect(saved.got).toEqual([target]);
  expect(b.text()).toContain(FINDS[id].names[target]);
  b.theme.destroy();
});
