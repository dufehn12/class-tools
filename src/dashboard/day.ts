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

// 다음 수업일: 주말과 쉬는 날(off: YYYY-MM-DD 목록)을 건너뛴다. 2주 안에 없으면(방학) null
export function nextSchoolDay(now: Date, off: ReadonlySet<string> = new Set()): Date | null {
  for (let i = 1; i <= 14; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    if (!isWeekend(d) && !off.has(ymd(d))) return d;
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
