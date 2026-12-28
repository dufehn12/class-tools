// 쉬는 시간 할 일 묶음: "미술 준비"처럼 이름을 붙여 두고 한 번에 고른다
import { isObj } from '../../core/tools';

export interface TaskSet { name: string; extras: string[] }
export const MAX_SETS = 6;

export function parseSets(raw: unknown): TaskSet[] {
  const list = isObj(raw) && Array.isArray(raw.sets) ? raw.sets : [];
  return list.filter(isObj).filter(x => typeof x.name === 'string' && x.name.trim() && Array.isArray(x.extras))
    .map(x => ({ name: (x.name as string).trim().slice(0, 12), extras: (x.extras as unknown[]).filter((id): id is string => typeof id === 'string') })).slice(0, MAX_SETS);
}
export const sameSet = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every(x => b.includes(x));
