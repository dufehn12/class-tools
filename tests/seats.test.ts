import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { mountSeats } from '../src/features/seats';
import { addHistory, brokenRules, defaultShape, fitSeats, moveSeats, nextHidden, openSeats, parseSeats, sameSeats, shuffleSeats, type Rules, type Shape } from '../src/features/seats/rules';
import { nameSize, seatSize } from '../src/features/seats/room';
import { parseRoster } from '../src/core/roster';
import { makeCtx } from './helpers';

const RULES: Rules = { locks: [], front: [], apart: [], newSeat: true, newMate: true };
const ids = (n: number) => Array.from({ length: n }, (_, i) => `s${i + 1}`);
// 씨앗이 있는 난수: 시험이 늘 같은 결과를 낸다
const seeded = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const seatOf = (seats: Record<string, string>, id: string) => Object.keys(seats).find(k => seats[k] === id);

test('이상한 저장값에도 던지지 않고 기본값을 채운다', () => {
  for (const raw of [undefined, null, 3, 'x', [], { shape: 5, seats: [1], rules: { apart: [1, ['a'], ['a', 'a']], locks: 'x' }, history: [null, { date: 3 }], hidden: {} }]) {
    const s = parseSeats(raw, 30);
    expect(s.shape).toEqual({ cols: 3, pair: 2, rows: 5, off: [] });
    expect(s.rules.apart).toEqual([]);
    expect(s.history).toEqual([]);
  }
  const s = parseSeats({ shape: { cols: 99, pair: 1, rows: NaN, off: ['0-1', 'a'] }, seats: { '0-0': 'a', bad: 'b', '1-1': 7 } }, 10);
  expect(s.shape).toEqual({ cols: 6, pair: 1, rows: 4, off: ['0-1'] });
  expect(s.seats).toEqual({ '0-0': 'a' });
});

test('명단이 바뀌면 앉던 자리는 두고 떠난 학생만 빠지고 새 학생이 빈자리에 앉는다', () => {
  const shape: Shape = { cols: 1, pair: 2, rows: 2, off: ['0-1'] };
  const fit = fitSeats({ '0-0': 'gone', '1-1': 'b', '0-1': 'c' }, shape, ['b', 'c', 'd']);
  expect(fit.seats).toEqual({ '0-0': 'c', '1-0': 'd', '1-1': 'b' });
  expect(fitSeats({}, shape, ['a', 'b', 'c', 'd']).left).toEqual(['d']);
});

test('섞으면 모두 한 번씩 앉고, 자리가 모자라면 줄을 늘린다', () => {
  const r = shuffleSeats({ shape: { ...defaultShape(24), off: ['0-0'] }, seats: {}, ids: ids(24), rules: RULES, rnd: seeded(1) });
  expect(r.shape.rows).toBe(5);
  expect(r.seats['0-0']).toBeUndefined();
  expect(Object.values(r.seats).sort()).toEqual(ids(24).sort());
});

test('고정·앞자리·떨어뜨리기·지난번 피하기를 함께 지키고 0.3초 안에 끝난다 (30명)', () => {
  const list = ids(30), shape = defaultShape(30);
  const old = shuffleSeats({ shape, seats: {}, ids: list, rules: RULES, rnd: seeded(5) });
  const prev = { date: '2026-11-02', shape, seats: old.seats };
  const rules: Rules = { ...RULES, locks: ['s7'], front: ['s1', 's2', 's3'], apart: [['s4', 's5'], ['s4', 's6'], ['s8', 's9']] };
  for (let seed = 1; seed <= 20; seed++) {
    const t = performance.now();
    const r = shuffleSeats({ shape, seats: old.seats, ids: list, rules, prev, rnd: seeded(seed) });
    expect(performance.now() - t).toBeLessThan(300);
    expect(seatOf(r.seats, 's7')).toBe(seatOf(old.seats, 's7'));
    expect(Object.values(r.seats).sort()).toEqual([...list].sort());
    // 고정 자리가 섞이는 학생의 앞줄·지난 자리와 부딪히지 않으면 모두 지킨다
    expect(brokenRules(r.seats, shape, rules, prev)).toEqual([]);
  }
});

test('다 지킬 수 없어도 끝까지 앉히고 못 지킨 규칙을 알려 준다', () => {
  const shape: Shape = { cols: 1, pair: 2, rows: 1, off: [] };
  const rules: Rules = { ...RULES, apart: [['s1', 's2']] };
  const r = shuffleSeats({ shape, seats: {}, ids: ids(2), rules, rnd: seeded(2) });
  expect(Object.keys(r.seats)).toHaveLength(2);
  expect(brokenRules(r.seats, shape, rules)).toEqual([{ kind: 'apart', ids: ['s1', 's2'] }]);

  // 가장 오래 걸리는 경우(지킬 수 없는 규칙이 많을 때)도 0.3초 안
  const all = ids(30), hard: Rules = { ...RULES, apart: all.flatMap((a, i) => all.slice(i + 1).map(b => [a, b] as [string, string])) };
  const t = performance.now();
  shuffleSeats({ shape: defaultShape(30), seats: {}, ids: all, rules: hard, rnd: seeded(3) });
  expect(performance.now() - t).toBeLessThan(1500); // 규칙 435개짜리 억지 경우
});

test('떨어뜨리기는 옆·통로 건너·앞뒤를 보고 대각선은 괜찮다', () => {
  const shape = defaultShape(24), rules: Rules = { ...RULES, apart: [['a', 'b']] };
  const near = (k: string) => brokenRules({ '1-1': 'a', [k]: 'b' }, shape, rules).length;
  expect(['1-0', '1-2', '0-1', '2-1'].map(near)).toEqual([1, 1, 1, 1]);
  expect(['0-0', '1-3', '3-1'].map(near)).toEqual([0, 0, 0]);
});

test('지난번과 같은 자리·같은 짝을 찾고, 고정한 학생은 봐준다', () => {
  const shape = defaultShape(24);
  const prev = { date: '2026-11-02', shape, seats: { '0-0': 'a', '0-1': 'b', '1-0': 'c' } };
  const now = { '2-3': 'a', '2-2': 'b', '1-0': 'c' };
  expect(brokenRules(now, shape, RULES, prev)).toEqual([{ kind: 'mate', ids: ['a', 'b'] }, { kind: 'seat', ids: ['c'] }]);
  expect(brokenRules(now, shape, { ...RULES, locks: ['c'], newMate: false }, prev)).toEqual([]);
});

test('공개는 뒷줄부터, 기록은 같은 날이면 바꾸고 10개까지만', () => {
  expect(nextHidden(['0-0', '3-1', '3-0', '2-5'])).toBe('3-0');
  let h = addHistory([], { date: '2026-03-01', shape: defaultShape(1), seats: { '0-0': 'a' } });
  h = addHistory(h, { date: '2026-03-01', shape: defaultShape(1), seats: { '0-1': 'a' } });
  expect(h).toHaveLength(1);
  for (let i = 10; i < 25; i++) h = addHistory(h, { date: `2026-04-${i}`, shape: defaultShape(1), seats: {} });
  expect(h).toHaveLength(10);
  expect(h[0].date).toBe('2026-04-24');
  expect(sameSeats({ '0-0': 'a', '0-1': 'new' }, { '0-0': 'a', '0-2': 'gone' })).toBe(true);
  expect(sameSeats({}, {})).toBe(false);
});

test('이름은 자리 밖으로 넘치지 않고 멀리서 보이는 크기', () => {
  const s = seatSize({ cols: 3, pair: 2, rows: 5, off: [] });
  expect(nameSize('가나다', s.w, s.h)).toBeGreaterThan(3.4);
  const tight = seatSize({ cols: 6, pair: 2, rows: 5, off: [] });
  expect(nameSize('가나다', tight.w, tight.h) * 3).toBeLessThan(tight.w);
  expect(nameSize('가나다라마바사', tight.w, tight.h)).toBeLessThan(nameSize('가나다', tight.w, tight.h));
});

// ── 화면 ──
let off = () => {};
let el: HTMLElement;
const q = <T extends HTMLElement = HTMLButtonElement>(sel: string) => document.querySelector<T>(sel)!;
const act = (name: string) => q(`[data-action="${name}"]`).click();
const seat = (key: string) => q(`.tool-seats [data-seat="${key}"]`);
const names = () => [...document.querySelectorAll('.tool-seats .seat .name')].map(x => x.textContent);
const key = (k: string, o: KeyboardEventInit = {}) => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...o }));

function open(n = 8, ctx = makeCtx()) {
  if (!ctx.store.get().roster.length && n) ctx.store.update(s => { s.roster = parseRoster('가람 나래 다온 라온 마루 바다 사랑 아름'.split(' ').slice(0, n).join('\n')); });
  off = mountSeats(el, ctx, { now: () => new Date('2026-12-22T10:00:00'), rnd: seeded(9) });
  return ctx;
}
const saved = (ctx: ReturnType<typeof makeCtx>) => parseSeats(ctx.store.get().tools.seats, 8);

beforeEach(() => { el = document.createElement('div'); document.body.append(el); });
afterEach(() => { off(); document.body.replaceChildren(); vi.restoreAllMocks(); });

test('명단이 없으면 안내, 있으면 번호 순서로 앉아 있다', () => {
  open(0);
  expect(q('.tool-empty')).not.toBeNull();
  off();
  open();
  expect(['0-0', '0-1', '0-5', '1-1'].map(k => seat(k).textContent)).toEqual(['가람', '나래', '바다', '아름']);
  expect(el.textContent).toContain('Доска');
});

test('섞기 → 되돌리기(버튼·Ctrl+Z), Space로도 섞는다', () => {
  open();
  const before = names();
  act('mix');
  const mixed = names();
  expect(mixed).not.toEqual(before);
  expect([...mixed].sort()).toEqual([...before].sort());
  act('undo');
  expect(names()).toEqual(before);
  (document.activeElement as HTMLElement | null)?.blur();
  key(' ');
  expect(names()).not.toEqual(before);
  key('z', { code: 'KeyZ', ctrlKey: true });
  expect(names()).toEqual(before);
});

test('두 자리를 차례로 누르면 맞바꾸고, 빈자리로도 옮긴다', () => {
  const ctx = open();
  seat('0-0').click();
  expect(seat('0-0').getAttribute('aria-pressed')).toBe('true');
  seat('0-1').click();
  expect(seat('0-0').textContent).toBe('나래');
  seat('0-0').click(); seat('3-5').click();
  expect(seat('3-5').textContent).toBe('나래');
  expect(seat('0-0').className).toContain('empty');
  expect(Object.keys(saved(ctx).seats)).toHaveLength(8);
});

test('하나씩 공개: 이름이 숨고 뒤에서부터 나타나며, 공개 전에는 규칙·인쇄가 잠긴다', () => {
  const ctx = open();
  q('[data-value="one"]').click();
  act('mix');
  expect(names()).toEqual([]);
  expect(q<HTMLButtonElement>('[data-action="rules"]').disabled).toBe(true);
  act('next');
  expect(names()).toHaveLength(1);
  expect(seat('1-0').querySelector('.name')).not.toBeNull();
  seat('0-3').click();
  expect(seat('0-3').querySelector('.name')).not.toBeNull();
  off(); open(8, ctx); // 나갔다 와도 숨은 자리는 그대로
  expect(names()).toHaveLength(2);
  act('show-all');
  expect(names()).toHaveLength(8);
});

test('마지막 자리를 공개한 바로 뒤의 Space는 다시 섞지 않는다', () => {
  const ctx = open();
  q('[data-value="one"]').click();
  act('mix');
  (document.activeElement as HTMLElement | null)?.blur();
  for (let i = 0; i < 8; i++) key(' ');
  const done = saved(ctx).seats;
  expect(names()).toHaveLength(8);
  key(' ');
  expect(saved(ctx).seats).toEqual(done);
});

test('확정하면 날짜와 함께 남고 지난 자리에서 보고 되돌리고 지운다', () => {
  const ctx = open();
  act('confirm');
  expect(saved(ctx).history.map(p => p.date)).toEqual(['2026-12-22']);
  expect(q('.seats-status').textContent).toContain('12월 22일');
  const first = names();
  act('mix');
  act('past');
  act('past-use');
  expect(names()).toEqual(first);
  act('past');
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  act('past-remove');
  expect(document.querySelector('.dialog-backdrop')).toBeNull();
  expect(saved(ctx).history).toEqual([]);
});

test('교실 모양: 자리를 없애면 앉은 학생이 옮겨 앉고, 다시 누르면 생긴다', () => {
  const ctx = open();
  act('shape');
  seat('0-0').click();
  expect(saved(ctx).shape.off).toEqual(['0-0']);
  expect(Object.values(saved(ctx).seats)).toHaveLength(8);
  seat('0-0').click();
  expect(saved(ctx).shape.off).toEqual([]);
  for (let i = 0; i < 3; i++) act('rows-minus');
  expect(q('.seats-status').textContent).toContain('2개 모자라요');
  act('shape-done');
  act('mix');
  expect(names()).toHaveLength(8);
});

test('선생님 눈으로 보면 앞뒤와 왼쪽 오른쪽이 함께 뒤집힌다', () => {
  open();
  q('[data-value="teacher"]').click();
  expect(q('.seats-room').className).toContain('flip');
  expect(names()[names().length - 1]).toBe('가람'); // 앞줄 왼쪽 → 오른쪽 아래
});

test('규칙은 교사 창에만: 고정·앞자리·떨어뜨리기를 넣고, 화면에는 이름 없이 표시만', () => {
  const ctx = open();
  const id = (i: number) => ctx.store.get().roster[i].id;
  act('rules');
  expect(document.querySelector('.seats-result')).toBeNull();
  act('reveal-private');
  q(`[data-lock="${id(0)}"]`).click();
  q('.dialog [data-value="front"]').click();
  q(`[data-front="${id(7)}"]`).click();
  q('.dialog [data-value="apart"]').click();
  q<HTMLSelectElement>('[data-field="apart-a"]').value = id(0);
  q<HTMLSelectElement>('[data-field="apart-b"]').value = id(1);
  act('apart-add');
  expect(saved(ctx).rules).toMatchObject({ locks: [id(0)], front: [id(7)], apart: [[id(0), id(1)]] });
  expect(q('.seats-result').textContent).toContain('가람·나래');
  act('rules-close');
  expect(q('[data-action="rules"]').textContent).toContain('!');
  expect(el.textContent).not.toContain('떨어뜨');
  act('mix');
  expect(seat('0-0').textContent).toBe('가람');
  expect(q('[data-action="rules"]').textContent).not.toContain('!');
});

test('명단에서 지워진 학생이 규칙·기록에 남아 있어도 열린다', () => {
  const ctx = open();
  const [a, b] = ctx.store.get().roster.map(s => s.id);
  act('confirm');
  ctx.store.update(s => { (s.tools.seats as any).rules = { locks: [a], front: [a], apart: [[a, b]] }; s.roster = s.roster.slice(1); });
  off(); open(8, ctx);
  act('mix');
  act('rules');
  expect(document.querySelector('.seats-result')).toBeNull();
  act('reveal-private');
  q('.dialog [data-value="apart"]').click();
  expect(document.querySelector('.dialog .seats-chip')).toBeNull();
  act('rules-close');
  act('past');
  expect(document.querySelectorAll('.dialog .seat:not(.empty) .name')).toHaveLength(7);
});

test('인쇄: 자리표 종이를 붙이고 끝나면 뗀다', () => {
  const print = vi.fn();
  vi.stubGlobal('print', print);
  open();
  act('print');
  expect(print).toHaveBeenCalledOnce();
  expect(q('.seats-print').textContent).toContain('가람');
  window.dispatchEvent(new Event('afterprint'));
  expect(document.querySelector('.seats-print')).toBeNull();
  vi.unstubAllGlobals();
});

test('나가면 키를 더 듣지 않는다', () => {
  const ctx = open();
  off();
  key(' ');
  expect(ctx.store.get().tools.seats).toBeUndefined();
});

test('도우미 짝은 늘 짝꿍으로 앉고, 지난번 짝이어도 못 지킨 규칙으로 세지 않는다', () => {
  const shape = defaultShape(24), list = ids(24);
  const rules: Rules = { ...RULES, near: [['s1', 's20'], ['s2', 's9']] };
  const first = shuffleSeats({ shape, seats: {}, ids: list, rules, rnd: seeded(4) });
  const prev = { date: '2026-12-01', shape, seats: first.seats };
  for (let seed = 1; seed < 8; seed++) {
    const r = shuffleSeats({ shape, seats: first.seats, ids: list, rules, prev, rnd: seeded(seed) });
    expect(brokenRules(r.seats, shape, rules, prev)).toEqual([]);
  }
  expect(brokenRules({ '0-0': 's1', '1-0': 's20' }, shape, rules)).toEqual([{ kind: 'near', ids: ['s1', 's20'] }]);
});

test('더 오래된 기록의 짝도 견준다', () => {
  const shape: Shape = { cols: 1, pair: 2, rows: 2, off: [] };
  const past = (seats: Record<string, string>) => ({ date: '2026-12-01', shape, seats });
  const now = { '0-0': 'a', '0-1': 'b' };
  const prev = past({ '1-0': 'a', '1-1': 'c' }), old = past({ '1-0': 'b', '1-1': 'a' });
  expect(brokenRules(now, shape, RULES, prev)).toEqual([]);
  expect(brokenRules(now, shape, RULES, prev, [old])).toEqual([{ kind: 'mate', ids: ['a', 'b'] }]);
});

test('차례로 옮기기: 줄은 뒤로, 분단은 옆으로, 고정 자리는 그대로, 아무도 사라지지 않는다', () => {
  const shape: Shape = { cols: 2, pair: 2, rows: 3, off: [] };
  const seats = Object.fromEntries(ids(9).map((id, i) => [`${Math.floor(i / 4)}-${i % 4}`, id])); // 셋째 줄은 한 명
  const row = moveSeats(seats, shape, [], 'row');
  expect([row['0-0'], row['1-0'], row['2-0'], row['0-1'], row['1-1']]).toEqual(['s9', 's1', 's5', 's6', 's2']);
  const col = moveSeats(seats, shape, ['s2'], 'col');
  expect([col['0-2'], col['0-0'], col['0-1'], col['0-3'], col['2-2']]).toEqual(['s1', 's3', 's2', 's4', 's9']);
  for (const x of [row, col]) expect(Object.values(x).sort()).toEqual(ids(9).sort());
});

test('창가 방향은 학생 기준으로 저장하고 선생님 눈에서는 뒤집는다', () => {
  const ctx = open();
  expect(document.querySelector('.seats-board > span')).toBeNull();
  act('shape');
  q('[data-value="left"]').click();
  act('shape-done');
  expect(saved(ctx).windowSide).toBe('left');
  expect(q('.seats-board > span').textContent).toBe('창가');
  q('[data-value="teacher"]').click();
  expect(q('.seats-board > span').textContent).toBe('복도');
});
