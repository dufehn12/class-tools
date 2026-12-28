// 투표·주사위 시험
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeCtx } from './helpers';
import { numberRoster } from '../src/core/roster';
import { mountVote } from '../src/features/vote';
import { answerOf, arrange, beats, diceFor, drawNumber, parseVote, PIPS, rollDice, topOptions, wheelAngle, wheelItems } from '../src/features/vote/model';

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
  it('셈 주사위: 빼기는 큰 수가 앞, 개수는 셈에 맞춘다', () => {
    expect(arrange([2, 5], 'sub')).toEqual([5, 2]);
    expect([answerOf([5, 2], 'sub'), answerOf([5, 2], 'mul'), answerOf([1, 2, 3], 'add')]).toEqual([3, 10, 6]);
    expect([diceFor({ dice: 1, calc: 'sum' }), diceFor({ dice: 3, calc: 'add' }), diceFor({ dice: 3, calc: 'mul' })]).toEqual([1, 3, 2]);
    expect(rollDice(1, () => 0.9999, 20)).toEqual([20]);
  });
  it('돌림판: 늘 앞으로 돌고, 고른 칸 가운데가 바늘에 선다', () => {
    for (const from of [0, 77, 359]) for (let i = 0; i < 5; i++) {
      const to = wheelAngle(from, i, 5);
      expect(to - from).toBeGreaterThanOrEqual(4 * 360);
      expect(to - from).toBeLessThan(5 * 360);
      expect((to + (i + 0.5) * 72) % 360).toBeCloseTo(0);
    }
    expect(wheelItems([' 가 ', '가', '', 3, '나'])).toEqual(['가', '나']);
  });
  it('가장 많은 것과 이기는 손', () => {
    const o = (...n: number[]) => n.map(count => ({ name: 'ㄱ', count }));
    expect(topOptions(o(1, 3, 3))).toEqual([1, 2]);
    expect(topOptions(o(0, 0))).toEqual([]);
    expect(beats).toEqual({ scissors: 'rock', rock: 'paper', paper: 'scissors' });
  });
  it('예전 저장값의 투표는 그대로 두고 새 칸만 채운다', () => {
    const s = parseVote({ tab: 'dice', question: 'ㄱ', options: [{ name: '가', count: 2 }, { name: '나', count: 1 }], past: [], dice: 2, max: 0, again: true, drawn: [3] });
    expect(s).toMatchObject({ tab: 'dice', question: 'ㄱ', options: [{ name: '가', count: 2 }, { name: '나', count: 1 }], dice: 2, again: true, drawn: [3], sides: 6, calc: 'sum', log: [] });
    expect(s.wheel.items.length).toBeGreaterThan(1);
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
  it('새 투표를 시작하면 앞 투표가 지난 투표에 남고, 결과를 열면 가장 많은 것에 별이 붙는다', () => {
    click('[data-action=hide]'); click('[data-action=plus-1]');
    const stars = () => [...document.querySelectorAll<HTMLElement>('.vote-top')].map(x => !x.hidden);
    expect(stars()).toEqual([false, false]);
    click('[data-action=hide]');
    expect(stars()).toEqual([false, true]);
    click('[data-action=edit]'); click('[data-action=new-vote]');
    click('[data-action=log]');
    expect(text('.vote-log')).toContain('12월 22일'); expect(text('.vote-log .top')).toBe('반대 1명');
  });
  it('셈 문제: Space로 굴리고, 한 번 더 누르면 답, 또 누르면 다시', () => {
    click('[data-value=dice]'); click('[data-value=mul]');
    key('Space'); vi.advanceTimersByTime(800);
    expect(text('.dice-answer')).toBe('?');
    key('Space');
    expect(text('.dice-answer')).toBe('16');
    key('Space');
    expect(text('.dice-answer')).toBe('?');
    vi.advanceTimersByTime(800);
    click('[data-value="1"]');
    expect(document.querySelector('.dice-answer')).toBeNull();
  });
  it('돌림판: 나온 것은 빼고, 다 나오면 알리고, 다시 넣는다', () => {
    click('[data-value=wheel]'); click('[data-action=edit-wheel]');
    document.querySelector<HTMLTextAreaElement>('[data-field=wheel]')!.value = '가\n책 읽기'; click('[data-action=save-wheel]');
    click('[data-value=out]');
    key('Space'); key('Space');
    expect(text('.wheel-say .ko')).toBe('무엇이 나올까요?');
    vi.advanceTimersByTime(3100);
    expect(text('.wheel-say .ko')).toBe('책 읽기'); expect(text('.wheel-say')).toContain('Đọc sách');
    key('Space'); vi.advanceTimersByTime(3100);
    expect(text('.wheel-say .ko')).toBe('가');
    expect(document.querySelector<HTMLButtonElement>('[data-action=spin]')!.disabled).toBe(true);
    click('[data-action=wheel-reset]');
    expect(document.querySelectorAll('.wheel-disc path')).toHaveLength(2);
  });
  it('가위바위보: 세 박자 뒤 손과 이긴 손을 보여 주고, 도중에 나가도 괜찮다', () => {
    click('[data-value=rps]'); key('Space');
    expect(text('.rps-beat')).toBe('가위');
    vi.advanceTimersByTime(1700);
    expect(text('.rps-name .ko')).toBe('바위'); expect(text('.rps-win .ko')).toBe('이긴 손: 보');
    key('Space'); click('[data-value=vote]'); vi.advanceTimersByTime(3000);
    expect(document.querySelector('.vote-rows')).not.toBeNull();
  });
});
