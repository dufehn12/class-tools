import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { mountSignal } from '../src/features/signal';
import { editTasks, parseLines, parseSignal, withTranslation } from '../src/features/signal/model';
import { resetTimers, state } from '../src/features/timer/engine';
import { leftOf } from '../src/features/timer/clock';
import { makeCtx } from './helpers';

let ctx: ReturnType<typeof makeCtx>, box: HTMLElement, off: () => void;
const $ = <T extends HTMLElement = HTMLButtonElement>(s: string) => document.querySelector(s) as T;
const key = (k: string, target: EventTarget = document.body) => target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
const saved = () => parseSignal(ctx.store.get().tools.signal);
beforeEach(() => { document.body.innerHTML = ''; ctx = makeCtx(); ctx.store.get().sound = false; box = document.createElement('div'); document.body.append(box); off = mountSignal(box, ctx); });
afterEach(() => { off(); resetTimers(); vi.useRealTimers(); vi.restoreAllMocks(); });

test('이상한 저장값에도 던지지 않고 기본값을 채운다', () => {
  for (const bad of [undefined, null, 3, 'x', [], { mode: 9, voice: 'a', light: {}, tasks: [null, 1, { text: ' ' }], presets: [null, { name: 3 }] }]) {
    const d = parseSignal(bad);
    expect(d).toMatchObject({ mode: 'solo', voice: 0, light: 'ready', tasks: [] });
  }
  expect(parseSignal(undefined).presets.length).toBeGreaterThan(0);
  expect(parseSignal({ presets: [] }).presets).toEqual([]); // 다 지운 것은 되살리지 않는다
});

test('할 일은 5줄까지, 그대로 남은 줄은 다 했어요를 지킨다', () => {
  expect(parseLines(' 가 \n\n나\n다\n라\n마\n바')).toEqual(['가', '나', '다', '라', '마']);
  expect(editTasks([{ text: '가', done: true }, { text: '나', done: true }], '다\n가')).toEqual([{ text: '다', done: false }, { text: '가', done: true }]);
});

test('아는 문장에는 번역이 붙는다', () => {
  expect(withTranslation('책 읽기', []).tr.vi).toBe('Đọc sách');
  expect(withTranslation('손 씻기', ctx.store.get().phrases).tr.ru).toBe('Помой руки');
  expect(withTranslation('책 24쪽', []).tr).toEqual({});
});

test('신호등: Space로 다음, 버튼으로 고르기, 저장', () => {
  key(' ');
  expect(saved().light).toBe('go');
  key(' ');
  expect(saved().light).toBe('stop');
  $('[data-light="ready"]').click();
  expect($('[data-light="ready"]').getAttribute('aria-pressed')).toBe('true');
  expect($('[data-light="ready"] [lang="ru"]').textContent).toBe('Приготовься');
});

test('활동 방식·목소리를 바꾸고 숫자 키도 듣는다', () => {
  $('.sg-mode [data-value="pair"]').click();
  expect($('.sg-mode .ko').textContent).toBe('짝과 해요');
  key('3');
  expect($('.sg-level').textContent).toBe('3');
  expect(saved()).toMatchObject({ mode: 'pair', voice: 3 });
});

test('할 일을 적고 다 했어요를 표시한다. 창이 열리면 단축키를 무시한다', () => {
  $('[data-action="edit-tasks"]').click();
  key('2');
  expect(saved().voice).toBe(0);
  $<HTMLTextAreaElement>('[data-field="tasks"]').value = '<b>읽기</b>';
  $('[data-quick="책 읽기"]').click();
  $('[data-action="save-tasks"]').click();
  expect([...document.querySelectorAll('.sg-task .ko')].map(x => x.textContent)).toEqual(['<b>읽기</b>', '책 읽기']);
  $('[data-task="0"]').click(); $('[data-task="1"]').click();
  expect($('.sg-task-title .ko').textContent).toBe('모두 다 했어요!');
  $('[data-action="uncheck"]').click();
  expect(saved().tasks.every(x => !x.done)).toBe(true);
});

test('조합을 저장하고 다시 부른다', () => {
  $('.sg-mode [data-value="group"]').click(); key('2');
  $('[data-action="presets"]').click();
  $<HTMLInputElement>('[data-field="preset-name"]').value = '우리 모둠';
  $('[data-action="preset-save"]').click();
  const i = saved().presets.findIndex(p => p.name === '우리 모둠');
  $('[data-preset="0"]').click();
  expect($('.tool-dialog')).toBeNull();
  expect(saved()).toMatchObject({ mode: 'solo', voice: 0, tasks: [{ text: '책 읽기', done: false }] });
  $('[data-action="presets"]').click();
  $(`[data-preset="${i}"]`).click();
  expect(saved()).toMatchObject({ mode: 'group', voice: 2, tasks: [] });
});

test('나가면 리스너를 정리한다', () => {
  off(); key('3');
  expect(ctx.store.get().tools.signal).toBeUndefined();
  expect(box.childElementCount).toBe(0);
  off = () => {};
});

// ── 남은 시간·다 했으면·주목
const remount = (now: () => Date) => { off(); off = mountSignal(box, ctx, { now }); };
test('여기서 시작한 시간이 끝나면 알리고 신호등이 멈춤으로 바뀐다', () => {
  vi.useFakeTimers();
  let t = 1e12;
  remount(() => new Date(t));
  $('[data-light="go"]').click();
  $('[data-action="time-3"]').click();
  expect($('.sg-time b').textContent).toBe('3:00');
  expect(document.querySelector('.timer-pill')).toBeNull(); // 화면에 이미 크게 보인다
  t += 60e3; vi.advanceTimersByTime(100);
  expect($('.sg-time b').textContent).toBe('2:00');
  t += 120e3; vi.advanceTimersByTime(100);
  expect($('.sg-time').textContent).toContain('시간이 다 됐어요');
  expect(document.querySelector('.timer-alert')).toBeNull();
  expect(saved().light).toBe('stop');
  $('[data-light="go"]').click(); vi.advanceTimersByTime(200);
  expect(saved().light).toBe('go'); // 끝난 뒤 다시 바꾼 것은 그대로
  $('[data-action="time-stop"]').click();
  expect($('[data-action="time-3"]')).not.toBeNull();
});
test('다른 화면에서 시작한 타이머는 신호등을 바꾸지 않고, 나가면 알약으로 이어진다', () => {
  vi.useFakeTimers();
  let t = 1e12;
  remount(() => new Date(t));
  $('[data-light="go"]').click();
  state.timer = { steps: [{ name: '', sec: 60 }], index: 0, total: 60e3, endAt: t + 60e3, left: null, done: false, from: 0, span: 60e3, told: false };
  $('[data-action="time-add"]')?.click();
  off();
  expect(document.querySelector('.timer-pill')).not.toBeNull();
  off = mountSignal(box, ctx, { now: () => new Date(t) });
  t += 180e3; vi.advanceTimersByTime(100);
  expect(state.timer?.done).toBe(true);
  expect(saved().light).toBe('go');
});
test('자주 쓰는 활동에 시간과 다 했으면을 함께 담는다', () => {
  $('[data-action="presets"]').click(); $('[data-preset="2"]').click();
  expect(Math.round(leftOf(state.timer!, Date.now()) / 60e3)).toBe(10);
  expect($('.sg-next').hidden).toBe(false);
  expect($('.sg-next').textContent).toContain('Đọc sách');
  $('[data-action="presets"]').click();
  $<HTMLInputElement>('[data-field="preset-name"]').value = '새것'; $('[data-action="preset-save"]').click();
  expect(saved().presets.at(-1)).toMatchObject({ name: '새것', min: 10, next: '책 읽기' });
  expect(parseSignal({ presets: [{ name: '예전 것', mode: 'pair', voice: 1, light: 'go', tasks: ['ㄱ'] }] }).presets[0]).toEqual({ name: '예전 것', mode: 'pair', voice: 1, light: 'go', tasks: ['ㄱ'], next: '', min: 0 });
});
test('주목: A 키로 화면 가득 띄우고 Space로 닫는다. 신호등은 그대로', () => {
  vi.useFakeTimers();
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'ㅁ', code: 'KeyA', bubbles: true }));
  expect($('.sg-look').textContent).toContain('선생님을 봐요');
  vi.advanceTimersByTime(2000);
  expect($('.sg-look-count').textContent).toBe('3');
  vi.advanceTimersByTime(5000);
  expect($('.sg-look-count svg')).not.toBeNull();
  key(' ');
  expect($('.sg-look')).toBeNull();
  expect(saved().light).toBe('ready');
});
