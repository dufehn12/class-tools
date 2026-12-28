// 사다리 타기 시험
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { makeCtx } from './helpers';
import { mountLadder } from '../src/features/ladder';
import { ROWS, makeRungs, parseLadder, partOf, trace } from '../src/features/ladder/logic';
import { readTool } from '../src/core/tools';

test('누구도 같은 곳에 도착하지 않고, 이웃한 가로줄은 맞닿지 않는다', () => {
  for (let n = 2; n <= 10; n++) for (let k = 0; k < 30; k++) {
    const rungs = makeRungs(n);
    expect(new Set(Array.from({ length: n }, (_, i) => trace(rungs, i).end)).size).toBe(n);
    for (const r of rungs) {
      expect(r.row).toBeLessThan(ROWS);
      expect(rungs.some(x => x.row === r.row && x.col === r.col + 1)).toBe(false);
    }
    for (let c = 0; c < n - 1; c++) expect(rungs.filter(r => r.col === c).length).toBeGreaterThanOrEqual(3);
  }
});

test('이상한 저장값에도 던지지 않고 칸 수를 맞춘다', () => {
  for (const raw of [null, 3, [], { top: 'x' }, { top: ['a'], rungs: [null] }, { top: [1, 'b', 'c'], bottom: ['x'], rungs: [{ row: 1, col: 0 }, { row: 1, col: 1 }, { row: 99, col: 0 }], opened: [9, 1, 1] }]) {
    const s = parseLadder(raw);
    expect(s.top.length).toBe(s.bottom.length);
    expect(s.top.every(Boolean) && s.bottom.every(Boolean)).toBe(true);
  }
  const s = parseLadder({ top: ['', 'b', 'c'], rungs: [{ row: 1, col: 0 }, { row: 1, col: 1 }], opened: [9, 1, 1] });
  expect(s.rungs).toEqual([{ row: 1, col: 0 }]);
  expect(s.opened).toEqual([1]);
});

test('길의 일부는 처음과 끝이 맞는다', () => {
  const p: [number, number][] = [[0, 0], [0, 10], [10, 10]];
  expect(partOf(p, 0.75)).toEqual([[0, 0], [0, 10], [5, 10]]);
  expect(partOf(p, 1)).toEqual(p);
});

let off = () => {};
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { off(); vi.useRealTimers(); document.body.innerHTML = ''; });
function screen() {
  const ctx = makeCtx();
  const el = document.createElement('div');
  document.body.append(el);
  off = mountLadder(el, ctx);
  return { ctx, el, $: (q: string) => document.querySelector<HTMLElement>(q)!, state: () => readTool(ctx, 'ladder', parseLadder) };
}

test('출발하면 하나씩 내려가 도착 칸에 이름이 적히고, 다시 열어도 남는다', () => {
  const { ctx, el, $, state } = screen();
  expect(el.querySelectorAll('.rail')).toHaveLength(4); // 가로줄은 아직 숨어 있다
  $('[data-action="go-2"]').click();
  $('[data-action="go-0"]').click(); // 내려가는 동안은 무시
  expect(state().opened).toEqual([2]);
  expect(el.querySelector('.ladder-end.on')).toBeNull();
  vi.advanceTimersByTime(2600);
  const { end } = trace(state().rungs, 2);
  expect(el.querySelectorAll('.ladder-end')[end].textContent).toContain('3번');
  off(); off = mountLadder(el, ctx);
  expect(el.querySelectorAll('.ladder-end.on')).toHaveLength(1);
  $('[data-action="all"]').click();
  expect(el.querySelectorAll('.ladder-end.on')).toHaveLength(4);
  $('[data-action="again"]').click();
  expect(state().opened).toEqual([]);
});

test('모둠 이름을 가져와 한 명만 당첨으로 만든다', () => {
  const { ctx, $, state } = screen();
  ctx.store.update(s => { s.tools.groups = { groups: ['해', '달', '별'].map(name => ({ name, ids: [] })) }; });
  $('[data-action="setup"]').click();
  $('[data-action="from-groups"]').click();
  $('[data-action="ends-one"]').click();
  $('[data-action="make"]').click();
  expect(state().top).toEqual(['해', '달', '별']);
  expect([...state().bottom].sort()).toEqual(['당첨', '통과', '통과']);
  expect(document.querySelector('.dialog-backdrop')).toBeNull();
});
