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
  total: Record<string, number>; // 지금까지 발표한 횟수 (선생님 기록 창에서만 보인다)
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
    total: isObj(r.total) ? Object.fromEntries(Object.entries(r.total).filter((e): e is [string, number] => Number.isInteger(e[1]) && (e[1] as number) > 0)) : {},
  };
}

function count(total: Record<string, number>, list: string[], d: 1 | -1): Record<string, number> {
  const out = { ...total };
  for (const id of list) { out[id] = (out[id] ?? 0) + d; if (out[id] <= 0) delete out[id]; }
  return out;
}

// 날이 바뀌면 오늘 기록만 비운다
export const forDay = (s: PickState, today: string): PickState => (s.day === today ? s : { ...s, day: today, log: [], skip: [] });

export const candidates = (s: PickState, present: string[]) => present.filter(id => !s.skip.includes(id));
export const remaining = (s: PickState, present: string[]) => present.filter(id => !s.used.includes(id));

// 모자라면 남은 친구를 다 뽑고, 나머지는 새 바퀴에서 채운다
export function drawNames(s: PickState, present: string[], rnd: Rnd = Math.random): { state: PickState; ids: string[] } {
  const r = drawOnly(s, present, rnd);
  return r.ids.length ? { ...r, state: { ...r.state, total: count(s.total, r.ids, 1) } } : r;
}

function drawOnly(s: PickState, present: string[], rnd: Rnd): { state: PickState; ids: string[] } {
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
  return { ...s, used, log: s.log.slice(0, -1), total: count(s.total, last.ids, -1) };
}

// 아직 준비가 안 된 친구를 다른 친구로 바꾼다. 바뀐 친구는 '아직'으로 돌아가 나중에 다시 뽑힌다.
// 바꿀 친구가 없으면 null
export function replaceOne(s: PickState, present: string[], id: string, rnd: Rnd = Math.random): PickState | null {
  const last = s.log.at(-1);
  if (!last?.ids.includes(id)) return null;
  const pool = candidates(s, present).filter(x => !last.ids.includes(x) && (!last.once || !s.used.includes(x)));
  if (!pool.length) return null;
  const next = shuffle(pool, rnd)[0];
  return {
    ...s,
    used: last.once ? [...s.used.filter(x => x !== id), next] : s.used,
    log: [...s.log.slice(0, -1), { ...last, ids: last.ids.map(x => (x === id ? next : x)) }],
    total: count(count(s.total, [id], -1), [next], 1),
  };
}

// ── 화면 전체 저장값: 맨 바깥은 친구 뽑기(전부터 쓰던 모양 그대로), 그 안에 모둠 뽑기와 발표 순서
export const games = ['run', 'duck', 'car', 'pin', 'ufo'] as const;
export type Game = typeof games[number];
export type Style = Game | 'mix' | 'quick';
export const titles: Record<Style, string> = {
  quick: '바로', mix: '매번 다르게', run: '운동회', duck: '오리 경주', car: '자동차', pin: '핀볼', ufo: '우주선',
};
export const gameOf = (v: unknown) => games.find(g => g === v);
export const styleOf = (v: unknown): Style => v === 'quick' ? 'quick' : gameOf(v) ?? 'mix';

export type View = 'student' | 'group' | 'order';
export interface Order { of: 'student' | 'group'; ids: string[]; at: number } // at: 지금 발표하는 차례
export interface PickAll { style: Style; previous?: Game; view: View; student: PickState; group: PickState; order: Order }

export function parsePickAll(raw: unknown): PickAll {
  const r = isObj(raw) ? raw : {};
  const o = isObj(r.order) ? r.order : {};
  const list = ids(o.ids);
  const at = Math.floor(Number(o.at));
  return {
    style: styleOf(r.style), previous: gameOf(r.previous),
    view: r.view === 'group' || r.view === 'order' ? r.view : 'student',
    student: parsePick(raw),
    group: parsePick(r.group),
    order: { of: o.of === 'group' ? 'group' : 'student', ids: list, at: at >= 0 && at <= list.length ? at : 0 },
  };
}
export const packPick = (a: PickAll) => ({ ...a.student, style: a.style, previous: a.previous, view: a.view, group: a.group, order: a.order });

// 순서표의 칸 수: 이름이 가장 크게 보이는 쪽
export function orderCols(n: number, chars: number, w = 92, tall = 33): { cols: number; size: number } {
  let best = { cols: 1, size: 0 };
  for (let cols = 1; cols <= 8; cols++) {
    const size = Math.min(5, (w / cols - 5.4) / (chars + 1.3), tall / Math.ceil(n / cols) / 1.75);
    if (size > best.size) best = { cols, size };
  }
  return best;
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
