import type { Period, Settings, Weekday } from '../core/types';
import { sortedBell } from '../features/break/schedule';
import { dayNumber } from '../ui/mascots';

export interface Slot { index: number; period: Period; subjectId: string | null }
export type DayState =
  | { kind: 'weekend' }
  | { kind: 'before'; next: Slot; startsAt: Date }
  | { kind: 'class'; slot: Slot; startsAt: Date; endsAt: Date }
  | { kind: 'break'; next: Slot; startsAt: Date }
  | { kind: 'lunch'; next: Slot; startsAt: Date }
  | { kind: 'after' };

export type Row = { kind: 'period'; slot: Slot } | { kind: 'lunch'; start: string };

const LUNCH_GAP_MIN = 40; // 교시 사이가 이만큼 길면 점심으로 본다

const at = (now: Date, hm: string) => {
  const [h, m] = hm.split(':').map(Number);
  const d = new Date(now);
  d.setHours(h, m, 0, 0);
  return d;
};
const minutes = (hm: string) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3));

export const isWeekend = (d: Date) => d.getDay() === 0 || d.getDay() === 6;

function slots(now: Date, s: Settings): Slot[] {
  const bell = sortedBell(s.bellSchedule);
  const day = now.getDay() as Weekday;
  return bell.map((period, index) => ({ index, period, subjectId: isWeekend(now) ? null : s.timetable[day]?.[index] ?? null }));
}

export function todayRows(now: Date, s: Settings): Row[] {
  const out: Row[] = [];
  const list = slots(now, s);
  list.forEach((slot, i) => {
    const prev = list[i - 1];
    if (prev && minutes(slot.period.start) - minutes(prev.period.end) >= LUNCH_GAP_MIN) out.push({ kind: 'lunch', start: prev.period.end });
    out.push({ kind: 'period', slot });
  });
  return out;
}

export function dayState(now: Date, s: Settings): DayState {
  if (isWeekend(now)) return { kind: 'weekend' };
  const list = slots(now, s);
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
  return { kind: 'after' };
}

export const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const FALLBACK_MESSAGE = '오늘도 즐겁게 지내요!';

// 오늘 쓴 한마디가 있으면 그것, 없으면 기본 문구를 날마다 돌려 가며
export function todaysMessage(s: Settings, now: Date): { text: string; custom: boolean } {
  if (s.message.date === ymd(now) && s.message.text.trim()) return { text: s.message.text.trim(), custom: true };
  const list = s.message.defaults.filter(x => typeof x === 'string' && x.trim());
  if (!list.length) return { text: FALLBACK_MESSAGE, custom: false };
  return { text: list[dayNumber(now) % list.length].trim(), custom: false };
}
