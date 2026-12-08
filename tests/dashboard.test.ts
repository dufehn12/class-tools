import { test, expect, vi } from 'vitest';
import { dayState, todayRows, todaysMessage } from '../src/dashboard/day';
import { parseMeal, dustGrade, cityFromAddress, weatherKind } from '../src/dashboard/data';
import { mountDashboard } from '../src/dashboard';
import { defaultSettings } from '../src/core/storage';
import { mascotFor, MASCOTS } from '../src/ui/mascots';
import { makeCtx } from './helpers';

// 2026-12-08 은 화요일
const at = (hm: string, day = 8) => new Date(2026, 11, day, Number(hm.slice(0, 2)), Number(hm.slice(3)));

test('day state follows the bell schedule', () => {
  const s = defaultSettings();
  s.timetable[2][1] = 'math';
  expect(dayState(at('08:30'), s).kind).toBe('before');
  const c = dayState(at('10:00'), s);
  expect(c.kind).toBe('class');
  if (c.kind === 'class') expect(c.slot.subjectId).toBe('math');
  expect(dayState(at('09:45'), s).kind).toBe('break');
  expect(dayState(at('12:30'), s).kind).toBe('lunch'); // 4교시 12:10 끝, 5교시 13:00
  expect(dayState(at('15:00'), s).kind).toBe('after');
  expect(dayState(at('10:00', 12), s).kind).toBe('weekend'); // 토요일
});

test('today rows put lunch in the long gap', () => {
  const rows = todayRows(at('10:00'), defaultSettings());
  expect(rows.map(r => r.kind)).toEqual(['period', 'period', 'period', 'period', 'lunch', 'period', 'period']);
});

test('message: today custom text, otherwise rotating defaults', () => {
  const s = defaultSettings();
  const m = todaysMessage(s, at('10:00'));
  expect(m.custom).toBe(false);
  expect(s.message.defaults).toContain(m.text);
  s.message = { ...s.message, text: '강당에 가요', date: '2026-12-08' };
  expect(todaysMessage(s, at('10:00'))).toEqual({ text: '강당에 가요', custom: true });
  expect(todaysMessage(s, at('10:00', 9)).custom).toBe(false); // 다음 날엔 기본 문구
});

test('meal parser strips allergy numbers and line breaks', () => {
  const json = { mealServiceDietInfo: [{}, { row: [{ MMEAL_SC_CODE: '2', DDISH_NM: '발아현미밥 <br/>설렁탕 (5.6.13.16)<br/>배추김치 (9)', CAL_INFO: '661.6 Kcal' }] }] };
  expect(parseMeal(json)).toEqual({ dishes: ['발아현미밥', '설렁탕', '배추김치'], kcal: '661.6' });
  expect(parseMeal({ RESULT: { CODE: 'INFO-200' } })).toBeNull();
});

test('dust grade uses the worse of PM10 and PM2.5', () => {
  expect(dustGrade(20, 10)).toBe(0);
  expect(dustGrade(20, 40)).toBe(2);
  expect(dustGrade(200, null)).toBe(3);
  expect(dustGrade(null, null)).toBeNull();
});

test('city and weather helpers', () => {
  expect(cityFromAddress('경기도 수원시 팔달구 예시로 1')).toBe('수원시');
  expect(weatherKind(0)).toBe('sun');
  expect(weatherKind(61)).toBe('rain');
  expect(weatherKind(73)).toBe('snow');
});

test('mascot of the day rotates, fixed choice sticks', () => {
  const ids = new Set([0, 1, 2, 3, 4, 5].map(d => mascotFor('daily', at('10:00', 1 + d))));
  expect(ids.size).toBe(MASCOTS.length);
  expect(mascotFor('panda', at('10:00'))).toBe('panda');
});

test('dashboard without school asks to pick one and makes no requests', () => {
  const ctx = makeCtx();
  const fetch = vi.fn();
  const el = document.createElement('div');
  const stop = mountDashboard(el, ctx, [], { fetch, now: () => at('10:00'), openBreak: vi.fn() });
  expect(el.textContent).toContain('설정에서 학교를 고르면');
  expect(fetch).not.toHaveBeenCalled();
  stop();
});

test('editing the message on the dashboard saves it for today', () => {
  const ctx = makeCtx();
  const el = document.createElement('div');
  document.body.append(el);
  const stop = mountDashboard(el, ctx, [], { fetch: vi.fn(), now: () => at('10:00'), openBreak: vi.fn() });
  (el.querySelector('[data-action="edit-message"]') as HTMLButtonElement).click();
  (el.querySelector('[data-field="message"]') as HTMLTextAreaElement).value = '실내화 챙기기';
  (el.querySelector('[data-action="save-message"]') as HTMLButtonElement).click();
  expect(ctx.store.get().message).toMatchObject({ text: '실내화 챙기기', date: '2026-12-08' });
  expect(el.querySelector('.dash-msg-text')?.textContent).toBe('실내화 챙기기');
  stop(); el.remove();
});

test('break button on the dashboard opens the break dialog', () => {
  const ctx = makeCtx();
  const openBreak = vi.fn();
  const el = document.createElement('div');
  const stop = mountDashboard(el, ctx, [], { fetch: vi.fn(), now: () => at('10:00'), openBreak });
  (el.querySelector('[data-action="break"]') as HTMLButtonElement).click();
  expect(openBreak).toHaveBeenCalledOnce();
  stop();
});

test('now card shows page for next and current book', () => {
  const ctx = makeCtx();
  ctx.store.update(s => { s.timetable[2][2] = 'math'; s.timetable[2][3] = 'activity'; s.subjects.find(x => x.id === 'math')!.page = 45; });
  let t = at('10:33');
  const el = document.createElement('div');
  const stop = mountDashboard(el, ctx, [], { fetch: vi.fn(), now: () => t, openBreak: vi.fn() });
  expect(el.querySelector('.dash-now')?.textContent).toContain('45쪽');
  t = at('10:45'); ctx.store.update(() => {});
  expect(el.querySelector('[data-action="page"]')?.textContent).toBe('45쪽');
  const prompt = vi.spyOn(window, 'prompt').mockReturnValue('50');
  (el.querySelector('[data-action="page"]') as HTMLButtonElement).click();
  expect(prompt).toHaveBeenCalled();
  expect(ctx.store.get().subjects.find(x => x.id === 'math')!.page).toBe(50);
  t = at('11:35'); ctx.store.update(() => {}); // 4교시 창체: 책 없음
  expect(el.querySelector('[data-action="page"]')).toBeNull();
  prompt.mockRestore(); stop();
});
