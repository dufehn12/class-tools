// 투표·주사위 시험
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeCtx } from './helpers';
import { numberRoster } from '../src/core/roster';
import { mountVote } from '../src/features/vote';
import { drawNumber, parseVote, PIPS, rollDice } from '../src/features/vote/model';

const click = (sel: string) => document.querySelector<HTMLElement>(sel)!.click();
const text = (sel: string) => document.querySelector(sel)?.textContent;
const key = (code: string, o: KeyboardEventInit = {}) => document.body.dispatchEvent(new KeyboardEvent('keydown', { code, key: code.slice(-1), bubbles: true, ...o }));

describe('셈', () => {
  it('이상한 저장값에도 던지지 않는다', () => {
    for (const x of [undefined, null, 1, [], { options: [null], past: [[1]], dice: 9, max: -4, drawn: ['a', 3, 3] }, { options: [null, { name: 3, count: 'x' }], past: [[1], [NaN, 2]] }]) {
      const s = parseVote(x);
      expect(s.options.length).toBeGreaterThanOrEqual(2);
      expect(s.past.every(p => p.length === s.options.length)).toBe(true);
      expect([1, 2, 3]).toContain(s.dice);
    }
  });
  it('주사위는 1~6이고 눈 수가 맞다', () => {
    expect(rollDice(3, () => 0)).toEqual([1, 1, 1]);
    expect(rollDice(1, () => 0.9999)).toEqual([6]);
    for (let n = 1; n <= 6; n++) expect(PIPS[n]).toHaveLength(n);
  });
  it('번호는 겹치지 않고 다 뽑으면 null', () => {
    expect(drawNumber(3, [1, 3], false, () => 0.9)).toBe(2);
    expect(drawNumber(3, [1, 2, 3], false, Math.random)).toBeNull();
    expect(drawNumber(3, [1, 2, 3], true, () => 0)).toBe(1);
  });
});

describe('화면', () => {
  let ctx: ReturnType<typeof makeCtx>, off: () => void;
  const now = new Date('2026-12-22T10:00');
  const open = () => { document.body.innerHTML = '<div id="a"></div>'; off = mountVote(document.getElementById('a')!, ctx, { now: () => now, rnd: () => 0.5 }); };
  beforeEach(() => {
    vi.useFakeTimers(); ctx = makeCtx();
    ctx.store.update(s => { s.roster = numberRoster(4); s.roster[0].away = '2026-12-22'; });
    open();
  });
  afterEach(() => { off(); vi.useRealTimers(); vi.restoreAllMocks(); });

  it('세기, 숫자 키, 남은 인원(결석 빼고)', () => {
    click('[data-action=plus-0]'); key('Digit2'); key('Digit2'); key('Digit2', { shiftKey: true });
    expect([...document.querySelectorAll('.vote-num')].map(x => x.textContent)).toEqual(['1', '1']);
    expect(text('.vote-status strong')).toBe('2 / 3명');
    expect(text('.vote-status .ko')).toBe('1명 남았어요');
    click('[data-action=zero]'); click('[data-action=undo]');
    expect(text('.vote-num')).toBe('1');
  });
  it('가리면 수와 막대가 보이지 않고 계속 셀 수 있다', () => {
    click('[data-action=hide]'); click('[data-action=plus-0]');
    expect(text('.vote-num')).toBe('?');
    expect(document.querySelector<HTMLElement>('.vote-fill')!.style.width).toMatch(/^0(px)?$/);
    expect(document.querySelector<HTMLButtonElement>('[data-action=minus-1]')!.disabled).toBe(false);
    click('[data-action=hide]');
    expect(text('.vote-num')).toBe('1');
  });
  it('글자만 고치면 센 수가 남고 새 투표는 0부터', () => {
    click('[data-action=plus-0]');
    click('[data-action=edit]'); click('[data-action=add-option]'); click('[data-action=save-vote]');
    expect([...document.querySelectorAll('.vote-num')].map(x => x.textContent)).toEqual(['1', '0', '0']);
    click('[data-action=edit]'); click('[data-action=new-vote]');
    expect(text('.vote-num')).toBe('0');
  });
  it('주사위는 0.8초 안에 멈추고 합을 보여 준다', () => {
    click('[data-value=dice]'); click('[data-value="2"]');
    key('Space'); key('Space');
    expect(text('.dice-sum')).toBe('');
    vi.advanceTimersByTime(800);
    expect(text('.dice-sum .ko')).toBe('합 8');
    expect(document.querySelectorAll('.die i.on')).toHaveLength(8);
  });
  it('움직임 줄이기면 바로 나온다', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    click('[data-value=dice]'); key('Space');
    expect(text('.dice-sum')).toBe('4');
    vi.unstubAllGlobals();
  });
  it('번호 뽑기: 반 번호까지, 한 번씩, 다 뽑으면 알린다', () => {
    click('[data-value=number]');
    for (let i = 0; i < 4; i++) { key('Space'); vi.advanceTimersByTime(800); }
    expect([...(ctx.store.get().tools.vote as { drawn: number[] }).drawn].sort()).toEqual([1, 2, 3, 4]);
    key('Space');
    expect(text('.number-box .ko')).toBe('번호를 모두 뽑았어요');
    click('[data-action=reset-drawn]');
    expect(text('.number-box')).toBe('?');
  });
  it('굴리는 중에 나가도 뒤늦게 바뀌지 않는다', () => {
    click('[data-value=number]'); key('Space'); off();
    vi.advanceTimersByTime(1000);
    expect((ctx.store.get().tools.vote as { drawn: number[] }).drawn).toEqual([]);
  });
});
