// 점수·칭찬 온도계 시험
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeCtx } from './helpers';
import { mountScore } from '../src/features/score';
import { addPraise, groupNames, parseScore, resize, ticks, undoPraise } from '../src/features/score/model';

const click = (sel: string) => document.querySelector<HTMLElement>(sel)!.click();
const key = (code: string, o: KeyboardEventInit = {}) => document.body.dispatchEvent(new KeyboardEvent('keydown', { code, key: code.slice(-1), bubbles: true, ...o }));
const nums = () => [...document.querySelectorAll('.score-num')].map(x => x.textContent);

describe('셈', () => {
  it('이상한 저장값에도 던지지 않는다', () => {
    for (const x of [undefined, null, 3, 'a', [], { teams: [null, { name: 5, score: -3 }], past: [1, [null]], thermo: { goal: 'x', count: 1e9, past: [NaN] } }]) {
      const s = parseScore(x);
      expect(s.teams.length).toBeGreaterThanOrEqual(2);
      expect(s.teams.every(t => t.score >= 0 && t.name)).toBe(true);
      expect(s.thermo.count).toBeLessThanOrEqual(s.thermo.goal);
    }
  });
  it('모둠 수는 2~8', () => { expect(resize([], 1)).toHaveLength(2); expect(resize([], 20)).toHaveLength(8); });
  it('온도계는 목표에서 멈추고 목표는 한 번만 알린다', () => {
    const t = { goal: 6, reward: '', count: 0, past: [] };
    expect(addPraise(t, 5)).toBe('added');
    expect(addPraise(t, 5)).toBe('goal');
    expect(t.count).toBe(6);
    expect(addPraise(t, 1)).toBeNull();
    undoPraise(t);
    expect(t.count).toBe(5);
  });
  it('눈금과 모둠 이름 읽기', () => {
    expect(ticks(50)).toEqual([13, 25, 38, 50]);
    expect(ticks(1)).toEqual([1]);
    expect(groupNames({ groups: [{ name: '해' }, null] })).toEqual(['해', '2모둠']);
    expect(groupNames('x')).toEqual([]);
  });
});

describe('화면', () => {
  let ctx: ReturnType<typeof makeCtx>, off: () => void;
  const open = () => { document.body.innerHTML = '<div id="a"></div>'; off = mountScore(document.getElementById('a')!, ctx); };
  beforeEach(() => { vi.useFakeTimers(); ctx = makeCtx(); open(); });
  afterEach(() => { off(); vi.useRealTimers(); vi.restoreAllMocks(); });

  it('+1, −1, 되돌리기, 0으로, 다시 열어도 남기', () => {
    click('[data-action=plus-0]'); click('[data-action=plus-0]'); click('[data-action=minus-0]');
    expect(nums()[0]).toBe('1');
    expect(document.querySelector<HTMLButtonElement>('[data-action=minus-1]')!.disabled).toBe(true);
    click('[data-action=zero]');
    expect(nums()[0]).toBe('0');
    click('[data-action=undo]');
    expect(nums()[0]).toBe('1');
    off(); open();
    expect(nums()[0]).toBe('1');
  });
  it('숫자 키로 올리고 내리며 창이 열리면 무시한다', () => {
    key('Digit2'); key('Digit2'); key('Digit2', { shiftKey: true }); key('Numpad1', { key: 'End' });
    expect(nums().slice(0, 2)).toEqual(['0', '1']);
    click('[data-action=teams]');
    key('Digit2');
    expect(nums()[1]).toBe('1');
  });
  it('모둠 짜기에서 이름을 가져오고 점수는 지킨다', () => {
    click('[data-action=plus-0]');
    ctx.store.update(s => { s.tools.groups = { groups: [{ name: '<b>해</b>', ids: ['없는 id'] }, { name: '달', ids: [] }] }; });
    click('[data-action=teams]'); click('[data-action=import-groups]'); click('[data-action=save-teams]');
    expect([...document.querySelectorAll('.score-name')].map(x => x.textContent)).toEqual(['<b>해</b>', '달']);
    expect(nums()).toEqual(['1', '0']);
  });
  it('온도계: Space로 올리고 목표에서 한 번 축하한 뒤 저절로 닫힌다', () => {
    click('[data-value=thermo]');
    click('[data-action=goal]');
    document.querySelector<HTMLInputElement>('[data-field=goal]')!.value = '6';
    click('[data-action=save-goal]');
    click('[data-action=praise-5]');
    expect(document.querySelector('.thermo-left .ko')!.textContent).toBe('1개 남았어요');
    key('Space');
    expect(document.querySelectorAll('.score-party')).toHaveLength(1);
    vi.advanceTimersByTime(6000);
    expect(document.querySelector('.score-party')).toBeNull();
    off(); open();
    expect(document.querySelector('.score-party')).toBeNull();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    click('[data-action=restart]');
    expect(document.querySelector('.thermo-now')!.textContent).toBe('0');
  });
  it('나가면 키와 창이 정리된다', () => {
    click('[data-action=teams]');
    off();
    expect(document.querySelector('.dialog-backdrop')).toBeNull();
    key('Digit1');
    expect(ctx.store.get().tools.score).toBeUndefined();
  });
});
