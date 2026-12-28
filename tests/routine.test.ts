import { afterEach, beforeEach, expect, test } from 'vitest';
import { mountRoutine } from '../src/features/routine';
import { mountQuestion } from '../src/features/question';
import { parseHabits, setFor } from '../src/features/routine/model';
import { parseQuestion } from '../src/features/question/data';
import { makeCtx } from './helpers';

const at = (hm: string, day = 8) => new Date(2026, 11, day, Number(hm.slice(0, 2)), Number(hm.slice(3)));
let ctx: ReturnType<typeof makeCtx>, box: HTMLElement, off = () => {};
const $ = <T extends HTMLElement = HTMLButtonElement>(s: string) => document.querySelector(s) as T;
beforeEach(() => { document.body.innerHTML = ''; ctx = makeCtx(); box = document.createElement('div'); document.body.append(box); });
afterEach(() => { off(); off = () => {}; });

test('때에 맞는 묶음으로 열리고, 표시는 오늘만 남는다', () => {
  let now = at('08:30');
  off = mountRoutine(box, ctx, () => now);
  expect($('.segmented .selected').textContent).toBe('아침에 할 일');
  $('[data-habit="0"]').click();
  expect($('[data-habit="0"]').getAttribute('aria-pressed')).toBe('true');
  off();
  now = at('08:30', 9);
  off = mountRoutine(box, ctx, () => now);
  expect($('[data-habit="0"]').getAttribute('aria-pressed')).toBe('false');
  expect([setFor('lunch'), setFor('after'), setFor('class')]).toEqual(['lunch', 'home', 'morning']);
});

test('다 하면 알려 주고, 할 일을 고칠 수 있다', () => {
  off = mountRoutine(box, ctx, () => at('08:30'));
  $('[data-action="habit-edit"]').click();
  $<HTMLTextAreaElement>('[data-field="habits"]').value = '손 씻기\n\n 우유 마시기 ';
  $('[data-action="save-habits"]').click();
  expect(document.querySelectorAll('.rt-item')).toHaveLength(2);
  $('[data-habit="0"]').click(); $('[data-habit="1"]').click();
  expect($('.rt-head').textContent).toContain('모두 했어요!');
});

test('이상한 저장값에도 던지지 않는다', () => {
  for (const raw of [null, 3, 'x', { sets: 3, done: [] }, { sets: { morning: [1, ''] } }]) {
    expect(() => parseHabits(raw)).not.toThrow();
    expect(() => parseQuestion(raw)).not.toThrow();
  }
  expect(parseHabits({ sets: { morning: [1, ''] } }).sets.morning).toEqual([]);
});

test('질문: 날마다 하나로 시작하고, 한 바퀴 도는 동안 겹치지 않는다', () => {
  off = mountQuestion(box, ctx, { now: () => at('08:30'), rnd: () => 0.3 });
  $('[data-value="choose"]').click();
  const seen = new Set<string>();
  for (let i = 0; i < 7; i++) { seen.add($('.qs-text .ko').textContent!); $('[data-action="next"]').click(); }
  expect(seen.size).toBe(7);
  $('[data-action="frame"]').click();
  expect($('.qs-frame')).toBeNull();
  $('[data-action="edit-questions"]').click();
  $<HTMLTextAreaElement>('[data-field="questions"]').value = '우리 반 질문이에요?';
  $('[data-action="save-questions"]').click();
  expect($('.qs-text .ko').textContent).toBe('우리 반 질문이에요?');
});
