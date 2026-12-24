import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { mountPick } from '../src/features/pick';
import { drawNames, fitNames, forDay, parsePick, undoDraw, type PickState } from '../src/features/pick/logic';
import { numberRoster } from '../src/core/roster';
import { readTool, writeTool } from '../src/core/tools';
import { makeCtx } from './helpers';

const IDS = ['a', 'b', 'c', 'd', 'e'];
const start = (o: Partial<PickState> = {}): PickState => ({ ...parsePick(undefined), day: 'd', ...o });
const now = () => new Date(2026, 11, 22, 10);

test('모두 한 번씩: 한 바퀴 동안 아무도 겹치지 않고, 다음에 새로 시작한다', () => {
  let s = start();
  const got: string[] = [];
  for (let i = 0; i < 5; i++) { const r = drawNames(s, IDS); s = r.state; got.push(...r.ids); }
  expect([...got].sort()).toEqual(IDS);
  const next = drawNames(s, IDS);
  expect(next.ids).toHaveLength(1);
  expect(next.state.used).toEqual(next.ids);
  expect(undoDraw(next.state).used).toEqual(s.used);
});

test('남은 친구보다 많이 뽑으면 남은 친구가 먼저, 한 번에 같은 친구는 없다', () => {
  const r = drawNames(start({ count: 3, used: ['a', 'b', 'c', 'd'] }), IDS);
  expect(r.ids[0]).toBe('e');
  expect(new Set(r.ids).size).toBe(3);
  expect(r.state.used).toEqual(r.ids.slice(1));
  expect(drawNames(start({ count: 5 }), ['a', 'b']).ids).toHaveLength(2);
});

test('이번만 빼기는 한 번만, 결석은 후보가 아니다', () => {
  const r = drawNames(start({ skip: ['a'], count: 5 }), ['a', 'b', 'c']);
  expect([...r.ids].sort()).toEqual(['b', 'c']);
  expect(r.state.skip).toEqual([]);
  expect(drawNames(start({ skip: ['a'] }), ['a']).ids).toEqual([]);
});

test('고르게 뽑는다', () => {
  const n: Record<string, number> = {};
  for (let i = 0; i < 5000; i++) { const id = drawNames(start({ mode: 'free' }), IDS).ids[0]; n[id] = (n[id] ?? 0) + 1; }
  for (const id of IDS) expect(Math.abs(n[id] - 1000)).toBeLessThan(200);
});

test('아무나는 바퀴를 건드리지 않고, 날이 바뀌면 오늘 기록만 비운다', () => {
  const r = drawNames(start({ mode: 'free', used: ['a'] }), IDS);
  expect(r.state.used).toEqual(['a']);
  expect(undoDraw(r.state).used).toEqual(['a']);
  expect(forDay(r.state, 'e')).toMatchObject({ used: ['a'], log: [], day: 'e' });
});

test('긴 이름은 아래로 쌓고 짧은 이름은 옆으로 놓아 크게 보이고, 칸을 넘지 않는다', () => {
  expect(fitNames(['가람', '나래'], 2, 86, 27, 22).cols).toBe(2);
  expect(fitNames(['응우옌 티 프엉 안', '박하늘'], 2, 86, 27, 22).cols).toBe(1);
  for (const n of ['가람', '김가나다', '알렉산드라', '응우옌 티 프엉 안']) for (let c = 1; c <= 5; c++) {
    const { cols, size } = fitNames([n], c, 86, 27, 22);
    expect(size * Math.ceil(c / cols) * 1.12).toBeLessThanOrEqual(27.01);
    expect(size).toBeGreaterThan(4);
  }
});

test('이상한 저장값에도 던지지 않는다', () => {
  for (const raw of [null, 3, 'x', [], { used: 3, log: [null, { ids: [1] }], count: 'x', skip: {} }, { count: 99 }]) {
    expect(parsePick(raw)).toMatchObject({ mode: 'once', count: 1, used: [], log: [] });
  }
});

let off = () => {};
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { off(); vi.useRealTimers(); vi.unstubAllGlobals(); document.body.innerHTML = ''; });
function screen(n = 4, still = false) {
  vi.stubGlobal('matchMedia', () => ({ matches: still }));
  const ctx = makeCtx();
  ctx.store.update(s => { s.roster = numberRoster(n); });
  const el = document.createElement('div');
  document.body.append(el);
  off = mountPick(el, ctx, { now });
  const $ = (q: string) => el.querySelector<HTMLElement>(q)!;
  return { ctx, el, $, state: () => readTool(ctx, 'pick', parsePick) };
}
const space = (t: EventTarget = document) => t.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }));

test('Space로 뽑고 1.2초 안에 공개하며, 도는 동안 또 눌러도 한 번이다', () => {
  const { ctx, el, $, state } = screen();
  space(); space();
  expect(state().log).toHaveLength(1); // 공개 전에 이미 저장
  expect($('.pick-names').className).toContain('spin');
  vi.advanceTimersByTime(1200);
  const id = state().log[0].ids[0];
  expect($('.pick-names').textContent).toBe(`${ctx.store.get().roster.find(s => s.id === id)!.no}번`);
  expect($('.pick-left').textContent).toContain('3명');
  off(); off = mountPick(el, ctx, { now }); // 새로고침
  expect($('.pick-names').textContent).toMatch(/번$/);
  $('[data-action="undo"]').click();
  expect(state()).toMatchObject({ used: [], log: [] });
});

test('뽑으면 이름판을 접고, 이름판 버튼으로 다시 펼치고, 되돌려 아무도 없으면 펼친다', () => {
  const { $ } = screen(4, true);
  const wide = () => $('.pick-layout').classList.contains('wide');
  expect(wide()).toBe(false);
  space(); expect(wide()).toBe(true);
  expect($('[data-action="board"]').textContent).toBe('남은 친구 3명');
  $('[data-action="board"]').click(); expect(wide()).toBe(false);
  space(); expect(wide()).toBe(true);
  $('[data-action="undo"]').click(); $('[data-action="undo"]').click(); expect(wide()).toBe(false);
});

test('움직임 줄이기면 바로 보여 준다', () => {
  const { $ } = screen(3, true);
  $('[data-action="draw"]').click();
  expect($('.pick-names').textContent).toMatch(/번$/);
  expect($('.pick-names').className).not.toContain('spin');
});

test('이름을 눌러 이번만 빼고, 결석으로 바꾸면 명단에 오늘 날짜가 남는다', () => {
  const { ctx, el, $, state } = screen();
  const id = ctx.store.get().roster[1].id;
  $(`[data-student="${id}"]`).click();
  expect(state().skip).toEqual([id]);
  el.querySelector<HTMLElement>('[data-value="away"]')!.click();
  $(`[data-student="${id}"]`).click();
  expect(ctx.store.get().roster[1].away).toBe('2026-12-22');
  expect($(`[data-student="${id}"]`).textContent).toContain('결석');
  $(`[data-student="${id}"]`).click();
  expect(ctx.store.get().roster[1].away).toBe('');
});

test('창이 열려 있으면 Space를 무시하고, 지워진 학생이 저장돼 있어도 열린다', () => {
  const { ctx, el, state } = screen();
  writeTool(ctx, 'pick', { used: ['gone'], day: '2026-12-22', log: [{ ids: ['gone'], once: true }] });
  off(); off = mountPick(el, ctx, { now });
  expect(el.querySelector('.pick-left')!.textContent).toContain('4명');
  const d = document.createElement('div'); d.className = 'dialog-backdrop'; document.body.append(d);
  space();
  expect(state().log).toHaveLength(1);
});

test('명단이 없으면 넣기를 안내하고, 나가면 타이머와 키를 정리한다', () => {
  const { ctx, el, state } = screen(0);
  expect(el.querySelector('.tool-empty')).not.toBeNull();
  ctx.store.update(s => { s.roster = numberRoster(3); });
  off(); space();
  expect(state().log).toHaveLength(0);
});
