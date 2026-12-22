// 알림장에 넣을 글을 고르는 순수 함수: 자주 쓰는 문장, 내일 준비, 지난 알림장 찾기
import type { Settings, Weekday } from '../../core/types';
import { isObj } from '../../core/tools';
import { sortedBell } from '../break/schedule';
import { upcoming, type DayEvent } from '../../dashboard/data';
import { ymd } from '../../dashboard/day';
import type { Notices } from './store';

export const DAYS = ['일', '월', '화', '수', '목', '금', '토'];
export const PHRASES = ['가정통신문 부모님께 보여 드리기', '준비물 챙겨 오기', '차 조심, 낯선 사람 조심하기', '책 한 권 읽기', '실내화 가져가서 빨아 오기', '손 깨끗이 씻기'];

export interface NoticeTool { phrases: string[]; fit: boolean } // fit: 글씨를 화면에 맞추기

export const cleanPhrases = (list: unknown[]) =>
  [...new Set(list.filter((x): x is string => typeof x === 'string').map(x => x.trim()).filter(Boolean))].slice(0, 40);

export function parseNoticeTool(raw: unknown): NoticeTool {
  const o = isObj(raw) ? raw : {};
  return { phrases: Array.isArray(o.phrases) ? cleanPhrases(o.phrases) : [...PHRASES], fit: o.fit !== false };
}

export const toDate = (day: string, plus = 0) => new Date(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)) + plus);
export const shift = (day: string, n: number) => ymd(toDate(day, n));
const label = (day: string) => { const d = toDate(day); return `${d.getMonth() + 1}월 ${d.getDate()}일(${DAYS[d.getDay()]})`; };

// 다음 평일의 시간표와 매주 안내, 3일 안의 다가오는 날
export function prepLines(day: string, s: Settings, schoolEvents: DayEvent[]): string[] {
  let next = shift(day, 1);
  while ([0, 6].includes(toDate(next).getDay())) next = shift(next, 1);
  const wd = toDate(next).getDay() as Weekday;
  const names = sortedBell(s.bellSchedule).map((_, i) => s.subjects.find(x => x.id === s.timetable[wd]?.[i])?.ko).filter(Boolean);
  const events = upcoming([...s.events, ...schoolEvents.map(e => ({ ...e, school: true }))], s.hiddenEvents, day, 20);
  return [
    ...(names.length ? [`${label(next)} 시간표: ${names.join(', ')}`] : []),
    ...s.weekly.filter(w => w.day === wd && w.text.trim()).map(w => `${DAYS[wd]}요일: ${w.text.trim()}`),
    ...events.filter(e => e.days >= 1 && e.days <= 3).map(e => `${label(e.date)} ${e.name}`),
  ];
}

// 본문, 보낸 글, 밀려난 글에서 찾는다. 새 날짜부터
export function searchNotices(n: Notices, q: string): { day: string; text: string }[] {
  const want = q.trim().toLowerCase();
  return Object.keys(n).sort().reverse().flatMap(day => {
    const all = [...n[day].lines, ...n[day].copies.map(c => c.text), ...(n[day].history ?? []).flatMap(v => v.lines)].filter(l => l.trim());
    if (!all.some(l => l.toLowerCase().includes(want))) return [];
    const own = n[day].lines.filter(l => l.trim());
    // 찾은 줄을 앞에 보여 준다
    const hit = want ? all.filter(l => l.toLowerCase().includes(want)) : own.length ? own : all;
    return [{ day, text: hit.join(' · ') }];
  });
}
