// 발표자 뽑기 셈: 모두 한 번씩, 되돌리기, 저장값 검사 (화면 없음)
import { isObj } from '../../core/tools';
import { shuffle, type Rnd } from '../../core/roster';

export type Mode = 'once' | 'free';
// once: '모두 한 번씩'으로 뽑았나, prev: 이때 한 바퀴가 새로 시작됐으면 그 전의 used (되돌리기용)
export interface Draw { ids: string[]; once: boolean; prev?: string[] }
export interface PickState {
  mode: Mode;
  count: number; // 한 번에 1~5명
  used: string[]; // 이번 바퀴에 이미 뽑힌 학생. 날이 바뀌어도 이어진다
  skip: string[]; // 다음 한 번만 뺄 학생
  day: string; // log와 skip의 날짜
  log: Draw[];
}

const ids = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string'))] : []);

export function parsePick(raw: unknown): PickState {
  const r = isObj(raw) ? raw : {};
  const n = Math.floor(Number(r.count));
  return {
    mode: r.mode === 'free' ? 'free' : 'once',
    count: n >= 1 && n <= 5 ? n : 1,
    used: ids(r.used),
    skip: ids(r.skip),
    day: typeof r.day === 'string' ? r.day : '',
    log: (Array.isArray(r.log) ? r.log : []).filter(isObj)
      .map(d => ({ ids: ids(d.ids), once: d.once === true, ...(Array.isArray(d.prev) ? { prev: ids(d.prev) } : {}) }))
      .filter(d => d.ids.length),
  };
}

// 날이 바뀌면 오늘 기록만 비운다
export const forDay = (s: PickState, today: string): PickState => (s.day === today ? s : { ...s, day: today, log: [], skip: [] });

export const candidates = (s: PickState, present: string[]) => present.filter(id => !s.skip.includes(id));
export const remaining = (s: PickState, present: string[]) => present.filter(id => !s.used.includes(id));

// 모자라면 남은 친구를 다 뽑고, 나머지는 새 바퀴에서 채운다
export function drawNames(s: PickState, present: string[], rnd: Rnd = Math.random): { state: PickState; ids: string[] } {
  const all = candidates(s, present);
  const n = Math.min(s.count, all.length);
  if (!n) return { state: s, ids: [] };
  if (s.mode === 'free') {
    const picked = shuffle(all, rnd).slice(0, n);
    return { state: { ...s, skip: [], log: [...s.log, { ids: picked, once: false }] }, ids: picked };
  }
  const first = shuffle(remaining(s, all), rnd).slice(0, n);
  if (first.length === n) return { state: { ...s, skip: [], used: [...s.used, ...first], log: [...s.log, { ids: first, once: true }] }, ids: first };
  // 이번만 뺀 친구가 아직 안 뽑혔으면 새 바퀴에서도 '아직'으로 남는다
  const rest = shuffle(all.filter(id => !first.includes(id)), rnd).slice(0, n - first.length);
  const picked = [...first, ...rest];
  return { state: { ...s, skip: [], used: rest, log: [...s.log, { ids: picked, once: true, prev: s.used }] }, ids: picked };
}

export function undoDraw(s: PickState): PickState {
  const last = s.log.at(-1);
  if (!last) return s;
  const used = !last.once ? s.used : last.prev ?? s.used.filter(id => !last.ids.includes(id));
  return { ...s, used, log: s.log.slice(0, -1) };
}

export const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter(x => x !== id) : [...list, id]);

// 이름 너비 어림(한글 한 글자 = 1). 글자 크기를 칸에 맞출 때 쓴다
export const nameWidth = (name: string) => Math.max(1, [...name].reduce((w, c) => w + (/[\u1100-\u11ff\u3000-\u9fff\uac00-\ud7af]/.test(c) ? 1 : 0.64), 0));

// 이름 count개를 w×h(u) 칸에 같은 크기로 놓을 때, 글자가 가장 커지는 줄 나누기
export function fitNames(names: string[], count: number, w: number, h: number, max: number): { cols: number; size: number } {
  const longest = Math.max(1, ...names.map(nameWidth));
  let best = { cols: 1, size: 0 };
  for (let cols = 1; cols <= Math.min(3, count); cols++) {
    const size = Math.min(max, (w - 3 * (cols - 1)) / cols / longest, h / Math.ceil(count / cols) / 1.12);
    if (size > best.size) best = { cols, size };
  }
  return best;
}
