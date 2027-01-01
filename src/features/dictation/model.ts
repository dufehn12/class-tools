// 받아쓰기의 저장 모양과 셈
import { isObj } from '../../core/tools';
import { cleanList, cleanText } from '../../core/lines';
import { clampInt } from '../score/model';

export const LINES_MAX = 20, LINE_LEN = 40, SETS_MAX = 40, NAME_LEN = 16;
export interface DictSet { id: string; name: string; lines: string[] }
export interface DictState { sets: DictSet[]; current: string; times: 1 | 2 | 3; slow: boolean; spaces: boolean }

// 처음 열었을 때 바로 써 볼 수 있는 보기
export const SAMPLE: DictSet = { id: 'sample', name: '예시 문장', lines: [
  '나비가 날아요.', '하늘이 파래요.', '친구와 함께 놀아요.', '비가 많이 와요.', '책을 읽었어요.',
  '꽃이 활짝 피었어요.', '아침에 일찍 일어나요.', '할머니 댁에 갔어요.', '운동장을 한 바퀴 돌아요.', '내일 또 만나요.',
] };

export function parseDict(raw: unknown): DictState {
  const r = isObj(raw) ? raw : {};
  const seen = new Set<string>();
  const sets = (Array.isArray(r.sets) ? r.sets : []).filter(isObj)
    .map((x, i) => ({ id: typeof x.id === 'string' ? x.id : '', name: cleanText(x.name, NAME_LEN) || `${i + 1}급`, lines: cleanList(x.lines, LINE_LEN, LINES_MAX) }))
    .filter(x => x.id && x.lines.length && !seen.has(x.id) && seen.add(x.id)).slice(0, SETS_MAX);
  if (!sets.length) sets.push(structuredClone(SAMPLE));
  return {
    sets,
    current: sets.some(x => x.id === r.current) ? r.current as string : sets[0].id,
    times: clampInt(r.times, 1, 3, 2) as 1 | 2 | 3,
    slow: r.slow !== false,
    spaces: r.spaces === true,
  };
}

export const setOf = (s: DictState) => s.sets.find(x => x.id === s.current) ?? s.sets[0];
