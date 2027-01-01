import { test, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../src/features/break/chime', () => ({ playChime: vi.fn() }));
import { playChime } from '../src/features/break/chime';
import { showBreakScreen } from '../src/features/break/breakScreen';
import { makeCtx } from './helpers';

const at = (hm: string) => new Date(`2026-12-08T${hm}:00`);
let t = 0;
const now = () => new Date(t);

beforeEach(() => { document.body.innerHTML = ''; vi.useFakeTimers(); vi.mocked(playChime).mockClear(); t = at('10:33').getTime(); });
afterEach(() => vi.useRealTimers());

test('countdown follows wall clock', () => {
  showBreakScreen(makeCtx(), { endAt: at('10:40'), subjectId: 'math', extras: [] }, now);
  expect(document.querySelector('.break-time')?.textContent).toBe('7:00');
  t += 5 * 60e3; vi.advanceTimersByTime(250); // 타이머는 한 번 돌았지만 실제 시각은 5분 흐름
  expect(document.querySelector('.break-time')?.textContent).toBe('2:00');
});

test('shows book task, toilet, extras in order with translations', () => {
  showBreakScreen(makeCtx(), { endAt: at('10:40'), subjectId: 'math', extras: ['water'] }, now);
  const cards = [...document.querySelectorAll('.task')].map(c => c.textContent);
  expect(cards).toHaveLength(3);
  expect(cards[0]).toContain('다음 시간 수학 책 꺼내 두기');
  expect(cards[0]).toContain('Достань учебник: Математика');
  expect(cards[1]).toContain('화장실 다녀오기');
  expect(cards[2]).toContain('물 마시기');
});

test('end screen appears at zero without chime by default', () => {
  showBreakScreen(makeCtx(), { endAt: at('10:34'), subjectId: null, extras: [] }, now);
  t += 61e3; vi.advanceTimersByTime(250);
  expect(document.querySelector('.break-end')?.textContent).toContain('수업 시작!');
  expect(playChime).not.toHaveBeenCalled();
  (document.querySelector('.break-end') as HTMLElement).click();
  expect(document.querySelector('.break-overlay')).toBeNull();
});

test('chime plays once when enabled', () => {
  const ctx = makeCtx(); ctx.store.update(s => { s.break.chime = true; });
  showBreakScreen(ctx, { endAt: at('10:34'), subjectId: null, extras: [] }, now);
  t += 61e3; vi.advanceTimersByTime(1000);
  expect(playChime).toHaveBeenCalledOnce();
});

test('close button ends the break', () => {
  showBreakScreen(makeCtx(), { endAt: at('10:40'), subjectId: null, extras: [] }, now);
  (document.querySelector('[data-action="close"]') as HTMLElement).click();
  expect(document.querySelector('.break-overlay')).toBeNull();
});

test('no book task for 창체', () => {
  showBreakScreen(makeCtx(), { endAt: at('10:40'), subjectId: 'activity', extras: [] }, now);
  expect([...document.querySelectorAll('.task')].map(c => c.textContent).join()).not.toContain('책');
});

test('book task shows the page', () => {
  const ctx = makeCtx();
  ctx.store.update(s => { s.subjects.find(x => x.id === 'math')!.page = 45; });
  showBreakScreen(ctx, { endAt: at('10:40'), subjectId: 'math', extras: [] }, now);
  const first = document.querySelector('.task')?.textContent;
  expect(first).toContain('수학 책 45쪽 펴 두기');
  expect(first).toContain('стр. 45');
  expect(first).toContain('trang 45');
});

const act = (a: string) => document.querySelector<HTMLButtonElement>(`[data-action="${a}"]`)!;
test('+1분/-1분은 끝나는 시각을 옮기고, 1분 아래로는 줄이지 않는다', () => {
  showBreakScreen(makeCtx(), { endAt: at('10:35'), subjectId: null, extras: [] }, now);
  act('plus').click();
  expect(document.querySelector('.break-time')?.textContent).toBe('3:00');
  act('minus').click(); act('minus').click();
  expect(document.querySelector('.break-time')?.textContent).toBe('1:00');
  expect(act('minus').disabled).toBe(true);
});
test('1분 전에는 앉을 준비를 알리고, 시간을 늘리면 돌아온다', () => {
  showBreakScreen(makeCtx(), { endAt: at('10:35'), subjectId: null, extras: [] }, now);
  const until = () => document.querySelector('.break-until')!.textContent;
  expect(until()).toContain('다음 수업까지');
  t += 60e3; vi.advanceTimersByTime(250);
  expect(until()).toContain('수업 시작까지');
  expect(until()).toContain('До урока');
  act('plus').click();
  expect(until()).toContain('다음 수업까지');
});
test('끝 화면은 다음 과목과 쪽수를 보이고 1분 뒤 첫 화면으로 간다', () => {
  const ctx = makeCtx();
  ctx.goHome = vi.fn();
  ctx.store.update(s => { s.subjects.find(x => x.id === 'math')!.page = 45; });
  showBreakScreen(ctx, { endAt: at('10:34'), subjectId: 'math', extras: [] }, now);
  t += 61e3; vi.advanceTimersByTime(250);
  expect(document.querySelector('.break-end-next')?.textContent).toContain('수학 45쪽');
  vi.advanceTimersByTime(59e3);
  expect(document.querySelector('.break-end')).not.toBeNull();
  vi.advanceTimersByTime(1e3);
  expect(document.querySelector('.break-overlay')).toBeNull();
  expect(ctx.goHome).toHaveBeenCalledOnce();
});
test('끝 화면을 눌러 닫으면 화면을 옮기지 않는다', () => {
  const ctx = makeCtx();
  ctx.goHome = vi.fn();
  showBreakScreen(ctx, { endAt: at('10:34'), subjectId: null, extras: [] }, now);
  t += 61e3; vi.advanceTimersByTime(250);
  document.querySelector<HTMLElement>('.break-end')!.click();
  vi.advanceTimersByTime(120e3);
  expect(ctx.goHome).not.toHaveBeenCalled();
});

test('수업 준비 때 놀이는 숨기고, 연장하면 체크한 상태가 돌아온다', () => {
  const close = showBreakScreen(makeCtx(), { endAt: at('10:35'), subjectId: 'math', place: 'in', extras: [] }, now);
  const list = document.querySelector<HTMLElement>('.tasks')!;
  const first = list.querySelector('button')!;
  first.click();
  act('minus').click();
  expect(list.hidden).toBe(true);
  expect(document.querySelector('.break-title')!.textContent).toContain('수업 준비');
  expect(document.querySelector('.break-ready')!.textContent).toContain('수학 책을 꺼내요');
  act('plus').click();
  expect(list.hidden).toBe(false);
  expect(first.getAttribute('aria-pressed')).toBe('true');
  expect(document.querySelector<HTMLElement>('.break-ready')!.hidden).toBe(true);
  close();
});

test('놀이 안내는 맨 아래에 따로 두고, 다 해도 그림이 남는다', () => {
  showBreakScreen(makeCtx(), { endAt: at('10:40'), subjectId: 'math', place: 'out', extras: ['water'] }, now);
  const cards = [...document.querySelectorAll<HTMLElement>('.task')];
  expect(cards).toHaveLength(4);
  expect(cards.map(c => c.classList.contains('free'))).toEqual([false, false, false, true]);
  expect(cards[3].textContent).toContain('밖에서 놀아도 돼요');
  cards[0].click();
  expect(cards[0].classList.contains('done')).toBe(true);
  expect(cards[0].querySelector('.task-icon')!.childElementCount).toBe(1);
});
test('다음 수업은 과목과 시작 시각을 보이고, 시간을 바꾸면 시각만 숨긴다', () => {
  const close = showBreakScreen(makeCtx(), { endAt: at('10:40'), subjectId: 'math', extras: [] }, now);
  const start = document.querySelector<HTMLElement>('.break-next-at')!;
  expect(document.querySelector('.break-next-name .ko')!.textContent).toBe('3교시 수학');
  expect(start.textContent).toBe('10:40 시작');
  expect(start.hidden).toBe(false);
  act('plus').click();
  expect(start.hidden).toBe(true);
  expect(document.querySelector('.break-next-name .ko')!.textContent).toBe('3교시 수학');
  act('minus').click();
  expect(start.hidden).toBe(false);
  close();
});
test('남은 수업이 없으면 다음 수업 안내를 비운다', () => {
  t = at('15:00').getTime();
  showBreakScreen(makeCtx(), { endAt: at('15:10'), subjectId: null, extras: [] }, now);
  expect(document.querySelector('.break-next')!.childElementCount).toBe(0);
});
test('3분 전부터 시계 색을 바꾸고, 5분 이하로 쉴 때는 바꾸지 않는다', () => {
  const near = () => document.querySelector('.break-overlay')!.classList.contains('near');
  const close = showBreakScreen(makeCtx(), { endAt: at('10:40'), subjectId: null, extras: [] }, now);
  expect(near()).toBe(false);
  t += 4 * 60e3; vi.advanceTimersByTime(250);
  expect(near()).toBe(true);
  close();
  showBreakScreen(makeCtx(), { endAt: new Date(t + 3 * 60e3), subjectId: null, extras: [] }, now);
  expect(near()).toBe(false);
});
