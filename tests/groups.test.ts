import { afterEach, expect, test, vi } from 'vitest';
import { mountGroups } from '../src/features/groups';
import { bestLayout, brokenRules, groupCount, groupsFromSeats, makeGroups, matesOf, parseGroupsState, rolesOf, type Pair } from '../src/features/groups/logic';
import { numberRoster } from '../src/core/roster';
import { readTool, writeTool } from '../src/core/tools';
import { makeCtx } from './helpers';

const ids = (n: number) => Array.from({ length: n }, (_, i) => `s${i}`);
const wrap = (l: string[][]) => l.map((x, i) => ({ name: `${i}`, ids: x }));

test('빠짐없이, 인원 차이는 1명까지', () => {
  for (let n = 1; n <= 31; n++) for (const g of [1, 2, 5, 8]) {
    if (g > n) continue;
    const r = makeGroups(ids(n), g, { apart: [], together: [] });
    expect(r.flat().sort()).toEqual(ids(n).sort());
    const len = r.map(x => x.length);
    expect(Math.max(...len) - Math.min(...len)).toBeLessThanOrEqual(1);
  }
});

test('한 모둠 인원으로 나눌 때 혼자 남는 모둠이 없다', () => {
  const by = (total: number, size: number) => groupCount(total, { by: 'size', count: 6, size });
  expect([by(24, 4), by(23, 4), by(25, 4), by(25, 2), by(3, 2), by(1, 4), by(0, 4)]).toEqual([6, 6, 7, 12, 1, 1, 0]);
  expect(groupCount(3, { by: 'count', count: 6, size: 4 })).toBe(3);
});

test('떨어뜨릴 짝과 같이 둘 짝을 지킨다', () => {
  const apart: Pair[] = [['s0', 's1'], ['s1', 's2'], ['s0', 's2'], ['s3', 's4'], ['s5', 's6'], ['s7', 's0']];
  const together: Pair[] = [['s0', 's9'], ['s9', 's10'], ['s1', 's11'], ['s2', 's12']];
  for (let i = 0; i < 30; i++) expect(brokenRules(wrap(makeGroups(ids(24), 6, { apart, together })), { apart, together })).toEqual([]);
});

test('다 지킬 수 없으면 가장 가까운 결과와 까닭을 준다', () => {
  const tri: Pair[] = [['s0', 's1'], ['s1', 's2'], ['s0', 's2']];
  const few = { apart: tri, together: [] };
  expect(brokenRules(wrap(makeGroups(ids(8), 2, few)), few)).toMatchObject([{ kind: 'apart', why: 'few' }]);
  const big = { apart: [], together: [['s0', 's1'], ['s1', 's2']] as Pair[] };
  expect(brokenRules(wrap(makeGroups(ids(8), 4, big)), big)).toMatchObject([{ kind: 'together', why: 'big' }]);
  const clash = { apart: [['s0', 's1']] as Pair[], together: [['s0', 's1']] as Pair[] };
  expect(brokenRules(wrap(makeGroups(ids(8), 2, clash)), clash)).toMatchObject([{ why: 'clash' }]);
});

test('30명까지 모든 모둠 수에서 이름이 2.4u 이상', () => {
  for (let g = 2; g <= 15; g++) expect(bestLayout(g, Math.ceil(30 / g), 3).fs).toBeGreaterThanOrEqual(2.4);
  expect(bestLayout(8, 4, 3).fs).toBeGreaterThanOrEqual(3);
});

test('이상한 저장값에도 던지지 않고, 한 학생은 한 모둠에만', () => {
  for (const raw of [null, 1, [], { groups: 3, apart: [1, ['a']], saved: [null] }]) expect(parseGroupsState(raw)).toMatchObject({ groups: [], apart: [], saved: [] });
  expect(parseGroupsState({ groups: [{ ids: ['a', 'a', 2] }, { name: '별', ids: ['a', 'b'] }] }).groups).toEqual([{ name: '1모둠', ids: ['a'] }, { name: '별', ids: ['b'] }]);
});

let off = () => {};
afterEach(() => { off(); vi.unstubAllGlobals(); document.body.innerHTML = ''; });
function screen(n = 8, before: (ctx: ReturnType<typeof makeCtx>) => void = () => {}) {
  const ctx = makeCtx();
  ctx.store.update(s => { s.roster = numberRoster(n); });
  before(ctx);
  const el = document.createElement('div');
  document.body.append(el);
  off = mountGroups(el, ctx, { now: () => new Date(2026, 11, 22) });
  return { ctx, el, click: (q: string) => document.querySelector<HTMLElement>(q)!.click(), state: () => readTool(ctx, 'groups', parseGroupsState) };
}

test('한 번 눌러 짜고, 이름 둘을 눌러 맞바꾸고, 되돌린다', () => {
  const { click, state } = screen(8, ctx => writeTool(ctx, 'groups', { count: 2 }));
  click('[data-action="shuffle"]');
  const was = state().groups;
  expect(was.map(g => g.ids.length)).toEqual([4, 4]);
  const [a, b] = [was[0].ids[0], was[1].ids[0]];
  click(`[data-student="${a}"]`); click(`[data-student="${b}"]`);
  expect(state().groups[0].ids).toContain(b);
  expect(state().groups[1].ids).toContain(a);
  click('[data-action="undo"]');
  expect(state().groups).toEqual(was);
});

test('결석은 빼고 짜고, 나중에 온 친구는 골라서 모둠에 넣는다', () => {
  const { ctx, click, state } = screen(5, c => { writeTool(c, 'groups', { count: 2 }); c.store.update(s => { s.roster[0].away = '2026-12-22'; }); });
  click('[data-action="shuffle"]');
  const id = ctx.store.get().roster[0].id;
  expect(state().groups.flatMap(g => g.ids)).not.toContain(id);
  click('[data-action="away"]'); click(`[data-away="${id}"]`); click('.dialog .primary');
  click(`.groups-foot [data-student="${id}"]`); click('[data-action="move"]');
  expect(state().groups[0].ids).toContain(id);
});

test('모둠 이름은 다시 섞어도 남고, 보관했다 다시 연다', () => {
  const { el, click, state } = screen(6, c => writeTool(c, 'groups', { count: 2 }));
  click('[data-action="shuffle"]');
  const input = el.querySelector<HTMLInputElement>('[data-group="0"]')!;
  input.value = '별'; input.dispatchEvent(new Event('change'));
  const kept = state().groups;
  click('[data-action="saved"]'); click('[data-action="keep"]'); click('.dialog .actions .btn');
  click('[data-action="shuffle"]');
  expect(state().groups[0].name).toBe('별');
  click('[data-action="saved"]'); click('[data-action="open"]');
  expect(state().groups).toEqual(kept);
  expect(document.querySelector('.dialog')).toBeNull();
});

test('떨어뜨릴 짝은 교사 창에만 보이고, 못 지키면 까닭을 창에서 알린다', () => {
  const { ctx, el, click } = screen(2, c => writeTool(c, 'groups', { by: 'size', size: 2 }));
  const [a, b] = ctx.store.get().roster;
  click('[data-action="rules"]');
  expect(document.querySelector('.groups-two')).toBeNull();
  click('[data-action=reveal-private]');
  const sel = (f: string, v: string) => { document.querySelector<HTMLSelectElement>(`[data-field="${f}"]`)!.value = v; };
  click('[data-action="add-apart"]');
  expect(document.querySelector('.groups-msg')!.textContent).toContain('두 명');
  sel('a', a.id); sel('b', b.id);
  click('[data-action="add-apart"]'); click('[data-action="rules-shuffle"]');
  expect(document.querySelector('.groups-broken')!.textContent).toContain('떨어뜨리기');
  expect(el.textContent).not.toContain('떨어뜨');
  off(); off = () => {};
  expect(document.querySelector('.dialog')).toBeNull();
});

test('지워진 학생이 있어도 열리고, 명단이 없으면 안내한다', () => {
  const { el } = screen(2, c => writeTool(c, 'groups', { groups: [{ name: '별', ids: ['gone'] }] }));
  expect(el.querySelectorAll('.groups-card .groups-name')).toHaveLength(0);
  expect(el.querySelectorAll('.groups-foot .groups-name')).toHaveLength(2);
  off();
  off = () => {};
  expect(screen(0).el.querySelector('.tool-empty')).not.toBeNull();
});

test('지난번 모둠 친구는 되도록 피하고, 선생님 규칙이 늘 먼저다', () => {
  const old = wrap(makeGroups(ids(24), 6, { apart: [], together: [] }));
  const avoid = matesOf(old);
  expect(avoid).toHaveLength(36);
  const again = (groups: string[][]) => matesOf(wrap(groups)).filter(([a, b]) => avoid.some(p => p.includes(a) && p.includes(b))).length;
  const together: Pair[] = [avoid[0]];
  for (let i = 0; i < 5; i++) {
    expect(again(makeGroups(ids(24), 6, { apart: [], together: [] }, Math.random, avoid))).toBeLessThanOrEqual(3);
    expect(brokenRules(wrap(makeGroups(ids(24), 6, { apart: [], together }, Math.random, avoid)), { apart: [], together })).toEqual([]);
  }
});

test('모둠 역할: 빠지는 역할이 없고, 돌리면 다음 친구에게 간다', () => {
  const r = (turn: number) => ({ on: true, names: ['가', '나', '다', '라'], turn });
  for (const size of [1, 2, 3, 4, 6]) for (const turn of [0, 1, 5]) {
    const all = Array.from({ length: size }, (_, k) => rolesOf(k, size, r(turn))).flat();
    expect(all.sort()).toEqual(['가', '나', '다', '라']);
  }
  expect(rolesOf(0, 4, r(1))).toEqual(['나']);
});

test('자리표로 모둠을 만든다: 온 친구만, 분단대로 또는 앞뒤 네 명씩', () => {
  const seats = Object.fromEntries(ids(12).map((id, i) => [`${Math.floor(i / 4)}-${i % 4}`, id])); // 2분단 짝꿍, 3줄
  const raw = { shape: { cols: 2, pair: 2, rows: 3, off: [] }, seats };
  const col = groupsFromSeats(raw, ids(12).slice(1), 'col');
  expect(col.map(g => [g.name, g.ids.length])).toEqual([['1분단', 5], ['2분단', 6]]);
  const four = groupsFromSeats(raw, ids(12), 'four');
  expect(four.map(g => g.ids.length)).toEqual([4, 2, 4, 2]);
  expect(four[0].ids).toEqual(['s0', 's1', 's4', 's5']);
  expect(groupsFromSeats('x', ids(3), 'col')).toEqual([]);
});
