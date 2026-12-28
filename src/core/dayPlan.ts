// 그날의 진짜 시간표: 주간 시간표·시정표에 '하루만 바꾸기'(특별실, 바뀐 과목, 단축 수업, 쉬는 날)를 얹는다.
// 첫 화면, 쉬는 시간, 알림장이 모두 이 함수로 시간표를 읽는다.
import type { Period, Settings, Weekday } from './types';
import { isObj } from './tools';

export interface DayChange {
  subjects: Record<string, string | null>; // 교시 순서(0부터) → 과목 id, null = 수업 없음
  notes: Record<string, string>;           // 교시 순서 → 장소나 메모
  cut: number;                              // 단축 수업: 교시마다 줄이는 분
  last: number;                             // 몇 교시까지 하는지, 0 = 시간표대로
  rest: boolean | null;                     // true 쉬는 날, false 수업하는 날, null 학사일정대로
}
export interface DayPlan { bell: Period[]; subjects: (string | null)[]; notes: string[]; changed: boolean[]; rest: boolean | null; tailLunch: { start: string; end: string } | null }

export const LUNCH_GAP_MIN = 40; // 교시 사이가 이만큼 길면 점심으로 본다
const KEY = 'day-change';
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const toMin = (hm: string) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3));
const toHm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const noChange = (): DayChange => ({ subjects: {}, notes: {}, cut: 0, last: 0, rest: null });
const isIndex = (k: string) => /^\d{1,2}$/.test(k);

export function parseChange(raw: unknown): DayChange {
  const out = noChange();
  if (!isObj(raw)) return out;
  if (isObj(raw.subjects)) for (const [k, v] of Object.entries(raw.subjects)) if (isIndex(k) && (v === null || typeof v === 'string')) out.subjects[k] = v;
  if (isObj(raw.notes)) for (const [k, v] of Object.entries(raw.notes)) if (isIndex(k) && typeof v === 'string' && v.trim()) out.notes[k] = v.trim().slice(0, 20);
  if (raw.cut === 5 || raw.cut === 10) out.cut = raw.cut;
  if (Number.isInteger(raw.last) && (raw.last as number) > 0) out.last = raw.last as number;
  if (typeof raw.rest === 'boolean') out.rest = raw.rest;
  return out;
}

export function changeOf(s: Settings, day: string): DayChange {
  const all = s.tools[KEY];
  return parseChange(isObj(all) ? all[day] : null);
}
export const isChanged = (c: DayChange) => JSON.stringify(c) !== JSON.stringify(noChange());

// 그날 것만 고쳐 넣는다. 지난 날 것은 치운다
export function setChange(s: Settings, day: string, c: DayChange, today: string): void {
  const all = isObj(s.tools[KEY]) ? s.tools[KEY] : {};
  const next: Record<string, unknown> = Object.fromEntries(Object.entries(all).filter(([k]) => DAY.test(k) && k >= today && k !== day));
  const clean = parseChange(c);
  if (isChanged(clean)) next[day] = clean;
  s.tools[KEY] = next;
}

export function dayPlan(s: Settings, d: Date): DayPlan {
  const wd = d.getDay();
  const weekend = wd === 0 || wd === 6;
  const base = [...s.bellSchedule].sort((a, b) => a.start.localeCompare(b.start));
  const c = weekend ? noChange() : changeOf(s, dayKey(d));
  const week = base.map((_, i) => (weekend ? null : s.timetable[wd as Weekday]?.[i] ?? null));
  const known = new Set(s.subjects.map(x => x.id));
  const subjects = week.map((id, i) => { const v = c.subjects[i]; return v === undefined || (v !== null && !known.has(v)) ? id : v; });

  // 단축 수업: 교시마다 줄이고 뒤 교시를 그만큼 당긴다. 쉬는 시간·점심 길이는 그대로
  let bell = base.map((p, i) => {
    const len = toMin(p.end) - toMin(p.start);
    return c.cut && len > c.cut ? { ...p, start: toHm(toMin(p.start) - c.cut * i), end: toHm(toMin(p.end) - c.cut * (i + 1)) } : p;
  });

  // 마지막 교시: 정한 것이 없으면, 1교시부터 빈칸 없이 셋 넘게 채운 날만 뒤의 빈 교시를 수업 없음으로 본다
  // (시간표를 채우는 중이거나 안 채운 반은 시정표대로)
  let count = bell.length;
  if (c.last) count = Math.min(c.last, bell.length);
  else {
    const filled = subjects.findIndex(x => !x);
    if (filled >= 3 && subjects.slice(filled).every(x => !x)) count = filled;
  }
  const after = bell[count];
  const lastEnd = bell[count - 1]?.end;
  const tailLunch = after && lastEnd && toMin(after.start) - toMin(lastEnd) >= LUNCH_GAP_MIN ? { start: lastEnd, end: after.start } : null;
  bell = bell.slice(0, count);
  return {
    bell, tailLunch, rest: c.rest,
    subjects: subjects.slice(0, count),
    notes: bell.map((_, i) => c.notes[i] ?? ''),
    changed: bell.map((_, i) => subjects[i] !== week[i]),
  };
}
