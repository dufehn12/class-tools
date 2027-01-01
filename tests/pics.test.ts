import { test, expect, vi, beforeEach, afterEach } from 'vitest';
import { DEFAULT_SUBJECTS } from '../src/data/subjects';
import { subjectPic, voicePic, weatherPic, dustPic } from '../src/ui/pics';
import { mountDashboard } from '../src/dashboard';
import { openWeather } from '../src/dashboard/big';
import { showBreakScreen } from '../src/features/break/breakScreen';
import { WORDS } from '../src/features/words/data';
import { wordIcon } from '../src/features/words/pics';
import { makeCtx } from './helpers';

const SUBJECTS = import.meta.glob<string>('../src/assets/subjects/*.svg', { eager: true, query: '?inline', import: 'default' });
const FILES = Object.keys(import.meta.glob('../public/pics/*.svg'));
const at = (hm: string) => new Date(`2026-12-08T${hm}:00`); // 화요일
const spare = () => document.createElement('i');
const has = (img: HTMLImageElement) => FILES.includes('../public/' + img.getAttribute('src')!.replace(/^.*?(pics\/)/, '$1'));

beforeEach(() => { document.body.innerHTML = ''; });
afterEach(() => vi.useRealTimers());

test('기본 과목은 모두 그림이 있고, 직접 넣은 과목은 없다', () => {
  for (const s of DEFAULT_SUBJECTS) {
    const img = subjectPic(s.id)!;
    expect(img.getAttribute('src'), s.id).toBe(SUBJECTS['../src/assets/subjects/' + img.dataset.picture + '.svg']);
  }
  for (const id of ['custom-1', 'constructor', '', null, undefined]) expect(subjectPic(id)).toBeNull();
});

test('목소리·날씨·미세먼지 그림 파일이 모두 있다', () => {
  const all = [...[0, 1, 2, 3].flatMap(n => [voicePic(n), dustPic(n, spare)]),
    ...(['sun', 'partly', 'cloud', 'fog', 'rain', 'snow', 'storm'] as const).map(k => weatherPic(k, spare))];
  for (const img of all) expect(has(img), img.src).toBe(true);
});

test('못 불러온 그림은 예전 그림으로 바뀌거나 사라진다', () => {
  const a = weatherPic('sun', spare), b = voicePic(1);
  document.body.append(a, b);
  a.dispatchEvent(new Event('error')); b.dispatchEvent(new Event('error'));
  expect(document.body.innerHTML).toBe('<i></i>');
});

test('시간표에는 지금 과목 또는 다음 과목에만 그림이 붙는다', () => {
  const pics = (hm: string, ids: string[]) => {
    const ctx = makeCtx(); ctx.store.update(s => { s.timetable[2] = ids; });
    const root = document.createElement('div'); document.body.append(root);
    const off = mountDashboard(root, ctx, [], { fetch: vi.fn() as any, now: () => at(hm), openBreak: vi.fn() });
    const got = [...root.querySelectorAll('.dash-tt-list li')].filter(li => li.querySelector('.subj-pic')).map(li => `${li.className}:${li.querySelector('span')!.textContent}`);
    off(); root.remove();
    return got;
  };
  expect(pics('10:00', ['korean', 'math', 'art', 'pe'])).toEqual(['cur:수학']);
  expect(pics('09:45', ['korean', 'math', 'art', 'pe'])).toEqual(['next:수학']);
  expect(pics('10:00', ['korean', 'custom-1', 'art', 'pe'])).toEqual([]);
});

test('쉬는 시간: 책 카드와 끝 화면에 과목 그림, 다른 카드는 그대로', () => {
  vi.useFakeTimers();
  let t = at('10:33').getTime();
  showBreakScreen(makeCtx(), { endAt: at('10:34'), subjectId: 'math', extras: ['water'] }, () => new Date(t));
  expect([...document.querySelectorAll('.task')].map(c => c.querySelectorAll('.subj-pic').length)).toEqual([1, 0, 0]);
  t += 61e3; vi.advanceTimersByTime(250);
  expect(document.querySelector('.break-end-next .subj-pic')?.getAttribute('data-picture')).toContain('subj-math');
  expect(document.querySelector('.break-end-next')?.textContent).toContain('수학');
});

test('날씨 크게 보기: 날씨와 미세먼지가 함께 새 그림이고 글자도 남는다', () => {
  const close = openWeather(makeCtx(), { temp: 3, max: 6, min: -2, code: 71, pm10: 90, pm25: 20, hours: [], day: '' } as any, at('10:00'));
  const now = document.querySelector('.big-now')!;
  expect(now.querySelector('.wx-pic')?.getAttribute('src')).toContain('wx-snow');
  expect(now.querySelector('.dash-dust .dust-pic')?.getAttribute('src')).toContain('dust-2');
  expect(now.textContent).toContain('미세먼지 나쁨');
  close();
});

test('2학년 통합교과 여덟 권은 서로 다른 표지로 구분한다', () => {
  const ids = ['me', 'nature', 'village', 'world', 'season', 'figure', 'things', 'memory'];
  expect(new Set(ids.map(id => subjectPic(id)!.src)).size).toBe(8);
});

test('기본 할 일은 모두 다른 그림이고 물컵은 말 카드와 같다', () => {
  const ctx = makeCtx();
  const extras = ctx.store.get().phrases.filter(p => p.id !== 'toilet').map(p => p.id);
  const close = showBreakScreen(ctx, { endAt: at('10:40'), subjectId: null, extras }, () => at('10:30'));
  const icons = [...document.querySelectorAll('.task-icon svg')].map(svg => svg.innerHTML);
  expect(new Set(icons).size).toBe(11);
  const water = WORDS.find(w => w.group === 'help' && w.id === 'water')!;
  expect(icons[extras.indexOf('water') + 1]).toBe(wordIcon(water.icon).innerHTML);
  close();
});

test('변경하거나 직접 추가한 할 일 기호는 그대로 보인다', () => {
  const ctx = makeCtx();
  ctx.store.update(s => {
    s.phrases.find(p => p.id === 'water')!.icon = '🥛';
    s.phrases.push({ id: 'custom-1', custom: true, icon: '🐳', ko: '고래', tr: { ru: '', vi: '' } });
  });
  const close = showBreakScreen(ctx, { endAt: at('10:40'), subjectId: null, extras: ['water', 'custom-1'] }, () => at('10:30'));
  expect([...document.querySelectorAll('.task-icon')].slice(1).map(e => e.textContent)).toEqual(['🥛', '🐳']);
  close();
});
