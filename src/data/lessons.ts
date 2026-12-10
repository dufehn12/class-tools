import type { Settings, Weekday } from '../core/types';
import { sortedBell } from '../features/break/schedule';
import { isWeekend, ymd } from '../dashboard/day';
import { pageOf } from './subjects';

// 지도서에서 뽑은 차시별 교과서 시작 쪽. 키: '학년-학기/과목id', 값의 n번째 = n+1차시 시작 쪽.
// 묶음 차시(예: 3~4차시 12~15쪽)는 같은 쪽을 두 번 적는다 → 두 시간 머문다.
export const LESSONS: Record<string, number[]> = {};

const semesterOf = (d: Date) => (d.getMonth() >= 2 && d.getMonth() <= 7 ? 1 : 2); // 3~8월 1학기

// 쪽 → 차시 번호. 시작 쪽과 같으면 그 쪽으로 시작하는 첫 차시, 중간 쪽이면 그 쪽 이하로 시작하는 마지막 차시
export function lessonAt(list: number[], page: number): number {
  const exact = list.indexOf(page);
  if (exact >= 0) return exact;
  let i = 0;
  list.forEach((p, j) => { if (p <= page) i = j; });
  return i;
}

const toMin = (hm: string) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3));

// 오늘 끝났는데 아직 안 센 교시마다 그 과목을 다음 차시 쪽으로 넘긴다. s를 고치고, 고쳤으면 true
export function advanceLessons(s: Settings, now: Date, table: Record<string, number[]> = LESSONS): boolean {
  if (isWeekend(now)) return false;
  const today = ymd(now);
  const [day, last] = s.lessonsDone.split('#');
  const from = day === today ? Number(last) + 1 : 0;
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const row = s.timetable[now.getDay() as Weekday] ?? [];
  let done = -1;
  sortedBell(s.bellSchedule).forEach((period, i) => {
    if (i < from || toMin(period.end) > nowMin) return;
    done = i;
    const b = s.subjects.find(x => x.id === row[i]);
    const list = b && s.classroom.grade ? table[`${s.classroom.grade}-${semesterOf(now)}/${b.id}`] : undefined;
    const p = pageOf(b);
    if (!b || !list?.length || p === null) return; // 쪽을 한 번도 안 적었으면 어느 차시인지 모른다
    const cur = b.lesson !== undefined && list[b.lesson] === p ? b.lesson : lessonAt(list, p); // 손으로 고친 쪽이면 다시 찾는다
    b.lesson = Math.min(cur + 1, list.length - 1);
    b.page = list[b.lesson];
  });
  if (done < 0) return false;
  s.lessonsDone = `${today}#${done}`;
  return true;
}
