import { test, expect, vi } from 'vitest';
import { dayState, todayRows, todaysMessage, weeklyNotes } from '../src/dashboard/day';
import { parseMeal, dustGrade, cityFromAddress, weatherKind, parseEvents, weekdayWindows, upcoming } from '../src/dashboard/data';
import { openWeather } from '../src/dashboard/big';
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
  expect(parseMeal(json)).toEqual({ dishes: ['발아현미밥', '설렁탕', '배추김치'], codes: [[], [5, 6, 13, 16], [9]], kcal: '661.6' });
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
  const ids = new Set(MASCOTS.map((_, d) => mascotFor('daily', at('10:00', 1 + d))));
  expect(ids.size).toBe(MASCOTS.length);
  expect(mascotFor('mofusand', at('10:00'))).toBe('mofusand');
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

const row = (d: string, n: string, g = '') => ({ AA_YMD: d, EVENT_NM: n, ...(g ? { ONE_GRADE_EVENT_YN: g[0], TW_GRADE_EVENT_YN: g[1],
  THREE_GRADE_EVENT_YN: g[2], FR_GRADE_EVENT_YN: g[3], FIV_GRADE_EVENT_YN: g[4], SIX_GRADE_EVENT_YN: g[5] } : {}) });

test('event parser drops 토요휴업일 and other grades', () => {
  const json = { SchoolSchedule: [{}, { row: [row('20261212', '토요휴업일', 'NNNNNN'), row('20270108', '졸업식', 'NNNNNY'),
    row('20270108', '종업식', 'YYYYYN'), row('20261225', '성탄절')] }] };
  expect(parseEvents(json, 2).map(e => e.name)).toEqual(['종업식', '성탄절']);
  expect(parseEvents(json, 0).map(e => e.name)).toEqual(['졸업식', '종업식', '성탄절']);
  expect(parseEvents(json, 0)[0].date).toBe('2027-01-08');
  expect(parseEvents({ RESULT: { CODE: 'INFO-200' } }, 0)).toEqual([]);
});

test('weekday windows skip weekends', () => {
  expect(weekdayWindows('2026-12-08', 14)).toEqual([['20261208', '20261211'], ['20261214', '20261218'], ['20261221', '20261221']]);
});

test('upcoming merges, hides, dedupes vacation days and limits', () => {
  const list = [{ name: '겨울방학', date: '2026-12-26', school: true }, { name: '겨울방학', date: '2026-12-28', school: true },
    { name: '현장체험', date: '2026-12-13' }, { name: '성탄절', date: '2026-12-25', school: true }, { name: '먼 날', date: '2027-02-01' },
    { name: '지난 날', date: '2026-12-07' }];
  expect(upcoming(list, ['성탄절'], '2026-12-08')).toEqual([
    { name: '현장체험', date: '2026-12-13', days: 5, school: false }, { name: '겨울방학', date: '2026-12-26', days: 18, school: true }]);
  expect(upcoming([{ name: '오늘 행사', date: '2026-12-08' }], [], '2026-12-08')[0].days).toBe(0);
});

test('dashboard shows D-day chips and click hides a school event', async () => {
  const ctx = makeCtx();
  ctx.store.update(s => {
    s.school = { name: '한빛초', office: 'J10', code: '1', city: '수원시', lat: 37, lon: 127 };
    s.events = [{ name: '현장체험', date: '2026-12-13' }];
  });
  const fetch = vi.fn(async (u: string) => ({ ok: true, json: async () =>
    u.includes('SchoolSchedule') && u.includes('AA_FROM_YMD=20261214') ? { SchoolSchedule: [{}, { row: [row('20261216', '학예회')] }] } : {} }));
  const el = document.createElement('div');
  const stop = mountDashboard(el, ctx, [], { fetch, now: () => at('10:00'), openBreak: vi.fn() });
  for (let i = 0; i < 10; i++) await new Promise(r => setTimeout(r, 0));
  const days = el.querySelector('.dash-days')!;
  expect(days.textContent).toContain('현장체험 5일 남음');
  expect(days.textContent).toContain('학예회 8일 남음');
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
  (days.querySelector('button') as HTMLButtonElement).click();
  expect(ctx.store.get().hiddenEvents).toEqual(['학예회']);
  expect(el.querySelector('.dash-days')!.textContent).not.toContain('학예회');
  confirm.mockRestore(); stop();
});

test('weekly notes timing', () => {
  const s = defaultSettings();
  s.weekly = [{ day: 2, text: '체육복' }, { day: 3, text: '실내화' }, { day: 1, text: '우유 당번' }];
  expect(weeklyNotes(s, new Date(2026, 11, 8, 10))).toEqual([{ label: '오늘', text: '체육복' }]);
  expect(weeklyNotes(s, new Date(2026, 11, 8, 13))).toEqual([{ label: '오늘', text: '체육복' }, { label: '내일', text: '실내화' }]);
  expect(weeklyNotes(s, new Date(2026, 11, 11, 13))).toEqual([{ label: '월요일', text: '우유 당번' }]);
  expect(weeklyNotes(s, new Date(2026, 11, 12, 13))).toEqual([]);
});

test('dashboard shows weekly notes under the message', () => {
  const ctx = makeCtx();
  ctx.store.update(s => { s.weekly = [{ day: 2, text: '체육복' }]; });
  const el = document.createElement('div');
  document.body.append(el);
  const stop = mountDashboard(el, ctx, [], { fetch: vi.fn(), now: () => at('10:00'), openBreak: vi.fn() });
  expect(el.querySelector('.dash-weekly')?.textContent).toContain('오늘: 체육복');
  stop(); el.remove();
});

test('눈·비·미세먼지가 겹친 날에도 그림, 모든 안내와 시간별 예보를 볼 수 있다', () => {
  const ctx = makeCtx();
  const close = openWeather(ctx, { temp: 0, max: 3, min: -4, code: 71, pm10: 200, pm25: 90, day: '2026-12-08',
    hours: [{ h: 15, temp: 3, code: 61, pop: 80 }] }, at('10:00'));
  try {
    expect(document.querySelector('.big-tips li:not([hidden]) [data-picture="wx-snow"]')).not.toBeNull();
    const seen = new Set<string>();
    for (let i = 0; i < 4; i++) {
      seen.add(document.querySelector('.big-tips li:not([hidden]) .ko')!.textContent!);
      expect(document.querySelector('.big-hours')!.textContent).toContain('15시');
      document.querySelector<HTMLButtonElement>('[data-action=next-tip]')!.click();
    }
    expect(seen.size).toBe(4);
  } finally { close(); }
});
