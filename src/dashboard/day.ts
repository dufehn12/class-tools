import type { Period, Settings } from '../core/types';
import { dayPlan, LUNCH_GAP_MIN } from '../core/dayPlan';
import { isObj } from '../core/tools';
import { dayNumber } from '../ui/mascots';

export interface Slot { index: number; period: Period; subjectId: string | null; note?: string; changed?: boolean }
export type DayState =
  | { kind: 'weekend'; holiday?: boolean }
  | { kind: 'before'; next: Slot; startsAt: Date }
  | { kind: 'class'; slot: Slot; startsAt: Date; endsAt: Date }
  | { kind: 'break'; next: Slot; startsAt: Date }
  | { kind: 'lunch'; next: Slot; startsAt: Date }
  | { kind: 'last-lunch'; endsAt: Date } // 점심을 먹고 집에 가는 날
  | { kind: 'after' };

export type Row = { kind: 'period'; slot: Slot } | { kind: 'lunch'; start: string };

const at = (now: Date, hm: string) => {
  const [h, m] = hm.split(':').map(Number);
  const d = new Date(now);
  d.setHours(h, m, 0, 0);
  return d;
};
const minutes = (hm: string) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3));

export const isWeekend = (d: Date) => d.getDay() === 0 || d.getDay() === 6;

const slotsOf = (plan: ReturnType<typeof dayPlan>): Slot[] => plan.bell.map((period, index) => ({ index, period, subjectId: plan.subjects[index],
  ...(plan.notes[index] ? { note: plan.notes[index] } : {}), ...(plan.changed[index] ? { changed: true } : {}) }));

export function todayRows(now: Date, s: Settings): Row[] {
  const out: Row[] = [];
  const plan = dayPlan(s, now);
  const list = slotsOf(plan);
  list.forEach((slot, i) => {
    const prev = list[i - 1];
    if (prev && minutes(slot.period.start) - minutes(prev.period.end) >= LUNCH_GAP_MIN) out.push({ kind: 'lunch', start: prev.period.end });
    out.push({ kind: 'period', slot });
  });
  if (plan.tailLunch) out.push({ kind: 'lunch', start: plan.tailLunch.start });
  return out;
}

// off: 학사일정의 쉬는 날. 선생님이 그날만 정한 것(수업하는 날/쉬는 날)이 있으면 그것이 먼저다
export function dayState(now: Date, s: Settings, off = false): DayState {
  if (isWeekend(now)) return { kind: 'weekend' };
  const plan = dayPlan(s, now);
  if (plan.rest ?? off) return { kind: 'weekend', holiday: true };
  const list = slotsOf(plan);
  if (!list.length) return { kind: 'after' };
  for (let i = 0; i < list.length; i++) {
    const slot = list[i];
    const start = at(now, slot.period.start), end = at(now, slot.period.end);
    if (now < start) {
      if (i === 0) return { kind: 'before', next: slot, startsAt: start };
      const gap = minutes(slot.period.start) - minutes(list[i - 1].period.end);
      return { kind: gap >= LUNCH_GAP_MIN ? 'lunch' : 'break', next: slot, startsAt: start };
    }
    if (now < end) return { kind: 'class', slot, startsAt: start, endsAt: end };
  }
  if (plan.tailLunch && now < at(now, plan.tailLunch.end)) return { kind: 'last-lunch', endsAt: at(now, plan.tailLunch.end) };
  return { kind: 'after' };
}

export const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const FALLBACK_MESSAGE = '오늘도 즐겁게 지내요!';

// 미리 써 둔 한마디: 날짜별로 두었다가 그날이 되면 보인다
const PLAN_KEY = 'message-plan';
export function plannedMessage(s: Settings, day: string): string {
  const all = s.tools[PLAN_KEY];
  const v = isObj(all) ? all[day] : '';
  return typeof v === 'string' ? v.trim() : '';
}
export function planMessage(s: Settings, day: string, text: string, today: string): void {
  const all = isObj(s.tools[PLAN_KEY]) ? s.tools[PLAN_KEY] : {};
  const next = Object.fromEntries(Object.entries(all).filter(([k]) => k >= today && k !== day));
  if (text.trim()) next[day] = text.trim();
  s.tools[PLAN_KEY] = next;
}

// 오늘 쓴 한마디가 있으면 그것, 없으면 기본 문구를 날마다 돌려 가며
export function todaysMessage(s: Settings, now: Date): { text: string; custom: boolean } {
  if (s.message.date === ymd(now) && s.message.text.trim()) return { text: s.message.text.trim(), custom: true };
  const planned = plannedMessage(s, ymd(now));
  if (planned) return { text: planned, custom: true };
  const list = s.message.defaults.filter(x => typeof x === 'string' && x.trim());
  if (!list.length) return { text: FALLBACK_MESSAGE, custom: false };
  return { text: list[dayNumber(now) % list.length].trim(), custom: false };
}

// 다음 수업일: 주말과 쉬는 날(off: YYYY-MM-DD 목록, s가 있으면 선생님이 하루만 정한 것도)을 건너뛴다. 2주 안에 없으면(방학) null
export function nextSchoolDay(now: Date, off: ReadonlySet<string> = new Set(), s?: Settings): Date | null {
  for (let i = 1; i <= 14; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    if (!isWeekend(d) && !((s && dayPlan(s, d).rest) ?? off.has(ymd(d)))) return d;
  }
  return null;
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
// "내일" / 이레 안이면 "월요일" / 더 멀면 "1월 4일"
export function dayName(now: Date, d: Date): string {
  const n = dayNumber(d) - dayNumber(now);
  return n === 1 ? '내일' : n < 7 ? `${WEEKDAYS[d.getDay()]}요일` : `${d.getMonth() + 1}월 ${d.getDate()}일`;
}

// 수업이 끝난 뒤와 주말: 다음 수업일의 매주 안내만
export const notesFor = (s: Settings, now: Date, d: Date) =>
  s.weekly.filter(w => w.day === d.getDay()).map(w => ({ label: dayName(now, d), text: w.text }));

// 매주 안내: 그날은 "오늘", 낮 12시부터는 다음 수업일 것도 (금요일 오후엔 "월요일")
export function weeklyNotes(s: Settings, now: Date): { label: string; text: string }[] {
  const wd = now.getDay();
  const out = s.weekly.filter(w => w.day === wd).map(w => ({ label: '오늘', text: w.text }));
  if (now.getHours() >= 12) {
    const next = wd === 5 ? 1 : (wd + 1) % 7;
    const label = wd === 5 ? '월요일' : '내일';
    out.push(...s.weekly.filter(w => w.day === next).map(w => ({ label, text: w.text })));
  }
  return out;
}
