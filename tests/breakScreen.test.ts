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
