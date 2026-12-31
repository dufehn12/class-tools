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
  expect(until()).toContain('자리에 앉을 준비를 해요');
  expect(until()).toContain('Пора садиться');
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
