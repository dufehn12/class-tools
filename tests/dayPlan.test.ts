import { expect, test, vi } from 'vitest';
import { changeOf, dayPlan, noChange, parseChange, setChange } from '../src/core/dayPlan';
import { dayState, nextSchoolDay, planMessage, plannedMessage, todayRows, todaysMessage } from '../src/dashboard/day';
import { allergyCodes, getMealWeek, type Weather } from '../src/dashboard/data';
import { playPlace, weatherTips } from '../src/dashboard/tips';
import { mountDashboard } from '../src/dashboard';
import { defaultSettings } from '../src/core/storage';
import { makeCtx } from './helpers';

// 2026-12-08 은 화요일
const at = (hm: string, day = 8) => new Date(2026, 11, day, Number(hm.slice(0, 2)), Number(hm.slice(3)));
const filled = (n: number) => { const s = defaultSettings(); s.timetable[2] = Array.from({ length: 6 }, (_, i) => (i < n ? 'math' : null)); return s; };
const change = (s: ReturnType<typeof defaultSettings>, c: object, day = '2026-12-08') => setChange(s, day, { ...noChange(), ...c }, '2026-12-08');

test('하루만 바꾼 과목·장소는 그날만 보이고, 지난 날 것은 치운다', () => {
  const s = filled(6);
  s.tools['day-change'] = { '2026-12-01': { cut: 5 }, 이상함: 3 };
  change(s, { subjects: { 1: 'music' }, notes: { 1: '음악실' } });
  const p = dayPlan(s, at('09:00'));
  expect([p.subjects[1], p.notes[1], p.changed]).toEqual(['music', '음악실', [false, true, false, false, false, false]]);
  expect(dayPlan(s, at('09:00', 15)).subjects[1]).toBe('math');
  expect(Object.keys(s.tools['day-change'] as object)).toEqual(['2026-12-08']);
  change(s, {});
  expect(s.tools['day-change']).toEqual({});
  s.tools['day-change'] = 'x';
  expect(changeOf(s, '2026-12-08')).toEqual(noChange());
  expect(parseChange({ cut: 99, last: -1, rest: 'x', subjects: { a: 'b', 0: 3 } })).toEqual(noChange());
});

test('지워진 과목으로 바꿔 둔 교시는 주간 시간표로 돌아간다', () => {
  const s = filled(6);
  change(s, { subjects: { 0: '없는과목' } });
  expect(dayPlan(s, at('09:00')).subjects[0]).toBe('math');
});

test('단축 수업은 교시마다 줄이고 뒤를 당긴다', () => {
  const s = filled(6);
  change(s, { cut: 5 });
  const { bell } = dayPlan(s, at('09:00'));
  expect(bell.slice(0, 2).map(p => [p.start, p.end])).toEqual([['09:00', '09:35'], ['09:45', '10:20']]);
  expect(bell[4].start).toBe('12:40'); // 점심 50분은 그대로
});

test('앞에서부터 채운 날은 뒤의 빈 교시를 수업 없음으로 본다. 덜 채운 시간표는 시정표대로', () => {
  expect(dayState(at('13:10'), filled(5)).kind).toBe('class');
  expect(dayState(at('13:45'), filled(5)).kind).toBe('after');
  expect(dayState(at('13:45'), filled(2)).kind).toBe('break');
  // 4교시만 하는 날은 점심을 먹고 끝난다
  expect(dayState(at('12:30'), filled(4)).kind).toBe('last-lunch');
  expect(dayState(at('13:05'), filled(4)).kind).toBe('after');
  expect(todayRows(at('10:00'), filled(4)).map(r => r.kind)).toEqual(['period', 'period', 'period', 'period', 'lunch']);
  const s = filled(6);
  change(s, { last: 3 });
  expect(dayState(at('11:25'), s).kind).toBe('after');
});

test('쉬는 날: 학사일정을 따르고, 선생님이 정한 것이 먼저다', () => {
  const s = filled(6);
  expect(dayState(at('10:00'), s, true)).toEqual({ kind: 'weekend', holiday: true });
  change(s, { rest: false });
  expect(dayState(at('10:00'), s, true).kind).toBe('class');
  change(s, { rest: true }, '2026-12-09');
  expect(nextSchoolDay(at('10:00'), new Set(), s)?.getDate()).toBe(10);
});

test('한마디 미리 쓰기: 그날이 되면 보이고 지난 것은 치운다', () => {
  const s = defaultSettings();
  planMessage(s, '2026-12-09', ' 내일은 체험 학습! ', '2026-12-08');
  expect(todaysMessage(s, at('10:00')).custom).toBe(false);
  expect(todaysMessage(s, at('08:00', 9))).toEqual({ text: '내일은 체험 학습!', custom: true });
  planMessage(s, '2026-12-10', '다음', '2026-12-10');
  expect(plannedMessage(s, '2026-12-09')).toBe('');
});

test('알레르기 번호 읽기: 괄호, 붙여 쓴 번호, 동그라미 번호', () => {
  expect(allergyCodes('설렁탕 (5.6.13.16)')).toEqual([5, 6, 13, 16]);
  expect(allergyCodes('설렁탕5.6.13.')).toEqual([5, 6, 13]);
  expect(allergyCodes('돈가스①⑲')).toEqual([1, 19]);
  expect(allergyCodes('우유200')).toEqual([]);
  expect(allergyCodes('우유(200)')).toEqual([]);
});

test('한 주 급식은 점심만 한 번에 부른다', async () => {
  localStorage.clear();
  const fetch = vi.fn(async () => ({ ok: true, json: async () => ({ mealServiceDietInfo: [{}, { row: [{ MLSV_YMD: '20261208', DDISH_NM: '밥<br/>우유(2)', CAL_INFO: '600 Kcal' }] }] }) }));
  const r = await getMealWeek({ name: '한빛초', office: 'J10', code: '1', city: '', lat: 0, lon: 0 }, '2026-12-07', fetch);
  expect(r).toEqual({ '2026-12-08': { dishes: ['밥', '우유'], codes: [[], [2]], kcal: '600' } });
  expect((fetch.mock.calls as unknown as string[][])[0][0]).toMatch(/MMEAL_SC_CODE=2&MLSV_FROM_YMD=20261207&MLSV_TO_YMD=20261211/);
});

const wx = (o: Partial<Weather> = {}): Weather => ({ temp: 15, max: 18, min: 10, code: 0, pm10: 20, pm25: 10, day: '2026-12-08', hours: [], ...o });
test('날씨 도움말: 앞으로 올 비만, 오늘 것만', () => {
  const hours = [{ h: 8, temp: 9, code: 61, pop: 90 }, { h: 15, temp: 9, code: 61, pop: 80 }];
  expect(weatherTips(wx({ hours }), at('10:00'), '2026-12-08')[0].ko).toContain('오후 3시쯤 비');
  expect(weatherTips(wx({ hours: hours.slice(0, 1) }), at('10:00'), '2026-12-08')[0].ko).toContain('밖에서 놀기 좋아요');
  expect(weatherTips(wx({ hours, day: '2026-12-07' }), at('10:00'), '2026-12-08').some(t => t.ko.includes('비'))).toBe(false);
  expect(weatherTips(wx({ pm10: 200 }), at('10:00'), '2026-12-08')[0].ko).toContain('공기가 나빠요');
  expect(playPlace(wx({ code: 61 }))?.place).toBe('in');
  expect(playPlace(wx({ code: 71 }))?.place).toBe('in');
  expect(weatherTips(wx({ code: 71 }), at('10:00'), '2026-12-08')[0].icon).toBe('snow');
  expect(playPlace(wx())?.place).toBe('out');
  expect(playPlace(null)).toBeNull();
});

test('첫 화면에서 하루만 바꾸면 시간표와 지금 칸이 함께 바뀐다', () => {
  const ctx = makeCtx();
  ctx.store.update(s => { s.timetable[2] = ['math', 'math', 'math', 'math', 'math', 'math']; });
  const el = document.createElement('div');
  document.body.append(el);
  const stop = mountDashboard(el, ctx, [], { fetch: vi.fn(), now: () => at('10:00'), openBreak: vi.fn() });
  (el.querySelector('[data-action="change-day"]') as HTMLButtonElement).click();
  const pick = document.querySelector<HTMLSelectElement>('[data-change="1"]')!;
  pick.value = 'music'; pick.dispatchEvent(new Event('change'));
  const note = document.querySelector<HTMLInputElement>('[data-note="1"]')!;
  note.value = '음악실'; note.dispatchEvent(new Event('change'));
  expect(el.querySelector('.dash-now-big')?.textContent).toBe('음악');
  expect(el.querySelector('.dash-now-label')?.textContent).toContain('음악실');
  expect(el.querySelector('.dash-tt-list .cur')?.textContent).toContain('바뀜');
  expect(ctx.store.get().timetable[2][1]).toBe('math');
  stop();
  expect(document.querySelector('.day-dialog')).toBeNull();
  el.remove();
});
