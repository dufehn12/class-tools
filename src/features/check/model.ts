// 제출 확인의 저장 모양과 셈. 낸 사람은 학생 id로 적어 이름이 바뀌어도 이어진다
import { isObj } from '../../core/tools';
import { cleanText } from '../../core/lines';
import { isAway, labelOf } from '../../core/roster';
import type { Student } from '../../core/types';

export const LISTS_MAX = 8, NAME_LEN = 14;
export interface CheckList { id: string; name: string; date: string; done: string[]; countOnly?: boolean }
export interface CheckState { lists: CheckList[]; current: string; numbers: boolean }

export function parseCheck(raw: unknown): CheckState {
  const r = isObj(raw) ? raw : {};
  const seen = new Set<string>();
  const lists = (Array.isArray(r.lists) ? r.lists : []).filter(isObj)
    .map(x => ({
      id: typeof x.id === 'string' ? x.id : '', name: cleanText(x.name, NAME_LEN) || '낼 것',
      countOnly: x.countOnly === true, date: typeof x.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x.date) ? x.date : '',
      done: [...new Set((Array.isArray(x.done) ? x.done : []).filter((d): d is string => typeof d === 'string'))],
    }))
    .filter(x => x.id && !seen.has(x.id) && seen.add(x.id)).slice(0, LISTS_MAX);
  return { lists, current: lists.some(x => x.id === r.current) ? r.current as string : lists[0]?.id ?? '', numbers: r.numbers !== false };
}

export const listOf = (s: CheckState) => s.lists.find(x => x.id === s.current) ?? s.lists[0];

export function toggleDone(l: CheckList, id: string): boolean {
  const on = !l.done.includes(id);
  l.done = on ? [...l.done, id] : l.done.filter(x => x !== id);
  return on;
}

// 오늘 결석한 친구는 기다리는 사람에서 뺀다. 이미 냈으면 낸 사람으로 센다
export function countOf(l: CheckList, roster: Student[], today: string) {
  const done = roster.filter(x => l.done.includes(x.id));
  const left = roster.filter(x => !l.done.includes(x.id) && !isAway(x, today));
  return { done: done.length, all: done.length + left.length, left };
}

export const leftText = (l: CheckList, left: Student[]) => `${l.name} 아직 안 낸 사람 (${left.length}명): ${left.map(x => (x.name ? `${x.no}번 ${x.name}` : labelOf(x))).join(', ')}`;
