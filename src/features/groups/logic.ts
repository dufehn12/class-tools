// 모둠 짜기 셈: 고르게 나누기, 짝 규칙, 맞바꾸기, 화면 글자 크기 (화면 없음)
import { isObj } from '../../core/tools';
import { shuffle, type Rnd } from '../../core/roster';

export interface Group { name: string; ids: string[] }
export type Pair = [string, string];
export interface Rules { apart: Pair[]; together: Pair[] }
export interface Saved { name: string; groups: Group[] }
export interface GroupsState extends Rules {
  groups: Group[]; // 점수판 같은 다른 도구도 읽는다
  by: 'count' | 'size';
  count: number;
  size: number;
  saved: Saved[];
}
export const LIMIT = { count: [2, 10], size: [2, 10] } as const;
export const MAX_SAVED = 20;

const int = (v: unknown, [lo, hi]: readonly [number, number], def: number) => {
  const n = typeof v === 'number' && Number.isFinite(v) ? Math.floor(v) : def;
  return Math.min(hi, Math.max(lo, n));
};
function parseGroups(raw: unknown): Group[] {
  const seen = new Set<string>(); // 한 학생은 한 모둠에만
  return (Array.isArray(raw) ? raw : []).filter(isObj).map((g, i) => ({
    name: typeof g.name === 'string' && g.name.trim() ? g.name.trim() : `${i + 1}모둠`,
    ids: (Array.isArray(g.ids) ? g.ids : []).filter((x): x is string => typeof x === 'string' && !seen.has(x) && !!seen.add(x)),
  }));
}
const parsePairs = (raw: unknown): Pair[] => (Array.isArray(raw) ? raw : [])
  .filter((p): p is Pair => Array.isArray(p) && p.length === 2 && p.every(x => typeof x === 'string') && p[0] !== p[1]);

export function parseGroupsState(raw: unknown): GroupsState {
  const r = isObj(raw) ? raw : {};
  return {
    groups: parseGroups(r.groups),
    by: r.by === 'size' ? 'size' : 'count',
    count: int(r.count, LIMIT.count, 6),
    size: int(r.size, LIMIT.size, 4),
    apart: parsePairs(r.apart),
    together: parsePairs(r.together),
    saved: (Array.isArray(r.saved) ? r.saved : []).filter(isObj)
      .map(s => ({ name: typeof s.name === 'string' && s.name ? s.name : '모둠', groups: parseGroups(s.groups) })).filter(s => s.groups.length),
  };
}

// 모둠 수. 인원으로 나눌 때는 그 인원을 넘지 않되, 혼자 남는 모둠이 생기면 하나 줄인다(짝 활동에서 셋이 한 모둠)
export function groupCount(total: number, s: Pick<GroupsState, 'by' | 'count' | 'size'>): number {
  if (!total) return 0;
  if (s.by === 'count') return Math.min(s.count, total);
  const g = Math.ceil(total / s.size);
  return g > 1 && Math.floor(total / g) < 2 ? g - 1 : g;
}

export const samePair = (p: Pair, a: string, b: string) => (p[0] === a && p[1] === b) || (p[0] === b && p[1] === a);

// 같이 둘 짝을 이은 덩어리
function blocks(ids: string[], together: Pair[]): string[][] {
  let out = ids.map(id => [id]);
  for (const [a, b] of together) {
    const x = out.find(l => l.includes(a)), y = out.find(l => l.includes(b));
    if (x && y && x !== y) { out = out.filter(l => l !== y); x.push(...y); }
  }
  return out;
}

export type Broken = { kind: keyof Rules; pair: Pair; why: 'clash' | 'big' | 'few' };

// 지금 모둠에서 못 지킨 규칙. 모둠에 없는 학생(결석 등)의 규칙은 셈하지 않는다
export function brokenRules(groups: Group[], rules: Rules): Broken[] {
  const at = new Map(groups.flatMap((g, i) => g.ids.map(id => [id, i] as const)));
  const both = ([a, b]: Pair) => at.has(a) && at.has(b);
  const max = Math.max(0, ...groups.map(g => g.ids.length));
  const list = blocks([...at.keys()], rules.together);
  const block = (id: string) => list.find(l => l.includes(id))!;
  return [
    ...rules.apart.filter(p => both(p) && at.get(p[0]) === at.get(p[1]))
      .map(pair => ({ kind: 'apart' as const, pair, why: block(pair[0]).includes(pair[1]) ? 'clash' as const : 'few' as const })),
    ...rules.together.filter(p => both(p) && at.get(p[0]) !== at.get(p[1])).map(pair => {
      const b = block(pair[0]);
      return { kind: 'together' as const, pair, why: rules.apart.some(p => b.includes(p[0]) && b.includes(p[1])) ? 'clash' as const : b.length > max ? 'big' as const : 'few' as const };
    }),
  ];
}

// 고르게 섞고 규칙을 가장 많이 지킨 결과를 준다. 인원 차이는 늘 1명까지
export function makeGroups(ids: string[], g: number, rules: Rules, rnd: Rnd = Math.random): string[][] {
  if (!ids.length || g < 1) return [];
  const has = new Set(ids);
  const live = (l: Pair[]) => l.filter(([a, b]) => has.has(a) && has.has(b));
  const apart = live(rules.apart), together = live(rules.together);
  const room = Array.from({ length: g }, (_, i) => Math.floor(ids.length / g) + (i < ids.length % g ? 1 : 0));
  let best: string[][] = [], bestCost = Infinity;
  for (let round = 0; round < 80 && bestCost > 0; round++) {
    const left = shuffle(room, rnd);
    const at = new Map<string, number>();
    const put = (id: string, i: number) => { at.set(id, i); left[i]--; };
    const clash = (list: string[], i: number) => apart.filter(([a, b]) => (list.includes(a) && at.get(b) === i) || (list.includes(b) && at.get(a) === i)).length;
    // 큰 덩어리부터, 부딪히지 않는 자리 가운데 아무 데나
    for (const b of shuffle(blocks(ids, together), rnd).sort((x, y) => y.length - x.length)) {
      const fit = shuffle(left.map((_, i) => i).filter(i => left[i] >= b.length), rnd).sort((x, y) => clash(b, x) - clash(b, y));
      if (fit.length) b.forEach(id => put(id, fit[0]));
      else b.forEach(id => put(id, left.indexOf(Math.max(...left))));
    }
    const cost = () => apart.filter(([a, b]) => at.get(a) === at.get(b)).length + together.filter(([a, b]) => at.get(a) !== at.get(b)).length;
    const swap = (a: string, b: string) => { const t = at.get(a)!; at.set(a, at.get(b)!); at.set(b, t); };
    let now = cost();
    for (let moved = true; moved && now > 0;) {
      moved = false;
      for (const a of ids) for (const b of ids) {
        if (a >= b || at.get(a) === at.get(b)) continue;
        swap(a, b);
        const c = cost();
        if (c < now) { now = c; moved = true; } else swap(a, b);
      }
    }
    if (now < bestCost) {
      bestCost = now;
      best = room.map((_, i) => ids.filter(id => at.get(id) === i));
    }
  }
  return best;
}

export function swapIds(groups: Group[], a: string, b: string): Group[] {
  return groups.map(g => ({ ...g, ids: g.ids.map(id => (id === a ? b : id === b ? a : id)) }));
}
export function moveId(groups: Group[], id: string, to: number): Group[] {
  return groups.map((g, i) => ({ ...g, ids: i === to ? [...g.ids.filter(x => x !== id), id] : g.ids.filter(x => x !== id) }));
}

// 이름이 가장 크게 보이는 배치를 고른다. 길이는 모두 u(화면 폭의 1%)
const W = 95, H = 40.5, GAP = 1.2, HEAD = 4.4, PAD = 1.4;
export function bestLayout(g: number, members: number, chars: number): { cols: number; nameCols: number; fs: number; cell: number } {
  let best = { cols: 1, nameCols: 1, fs: 0, cell: 1 };
  for (let cols = 1; cols <= Math.min(8, g); cols++) for (const nameCols of [1, 2, 3]) {
    const rows = Math.ceil(g / cols), lines = Math.max(1, Math.ceil(members / nameCols));
    const w = (W - GAP * (cols - 1)) / cols - PAD * 2, tall = (H - GAP * (rows - 1)) / rows - HEAD - PAD;
    const cell = w / nameCols - 0.7;
    const fs = Math.min(6, cell / chars, tall / lines / 1.3);
    if (fs > best.fs + 0.05) best = { cols, nameCols, fs, cell };
  }
  return best;
}
