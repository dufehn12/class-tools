// 자리 바꾸기의 셈: 저장값 읽기, 교실 모양, 규칙을 지키며 섞기, 못 지킨 규칙 찾기 (화면 없음)
import { isObj } from '../../core/tools';
import { shuffle, type Rnd } from '../../core/roster';

// 자리 이름은 "줄-칸" (0-0 = 칠판 바로 앞줄, 학생이 볼 때 맨 왼쪽)
export interface Shape { cols: number; pair: 1 | 2; rows: number; off: string[] }
export type Seating = Record<string, string>; // 자리 이름 → 학생 id
export interface Rules { locks: string[]; front: string[]; apart: [string, string][]; newSeat: boolean; newMate: boolean;
  near?: [string, string][]; // 도우미 짝: 옆자리에 앉힐 두 학생
  back?: number; // 새 짝을 몇 번 전 자리까지 견줄까 (없으면 1)
}
export interface Past { date: string; shape: Shape; seats: Seating }
export interface SeatState {
  shape: Shape; seats: Seating; hidden: string[]; // hidden: 아직 공개하지 않은 자리
  windowSide?: 'left' | 'right'; // 학생이 칠판을 바라보는 기준
  view: 'student' | 'teacher'; reveal: 'all' | 'one'; rules: Rules; history: Past[]; // 최근 것이 앞
}
export interface Broken { kind: 'apart' | 'near' | 'front' | 'mate' | 'seat'; ids: string[] }

export const MAX = { cols: 6, rows: 8, history: 10 };
const KEY = /^\d-\d{1,2}$/;
const rc = (key: string) => key.split('-').map(Number) as [number, number];

const int = (v: unknown, lo: number, hi: number, d: number) => typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : d;
const strings = (v: unknown) => Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string'))] : [];

export function defaultShape(count: number): Shape {
  return { cols: 3, pair: 2, rows: Math.min(MAX.rows, Math.max(4, Math.ceil(count / 6))), off: [] };
}

function parseShape(raw: unknown, count: number): Shape {
  const d = defaultShape(count);
  if (!isObj(raw)) return d;
  return { cols: int(raw.cols, 1, MAX.cols, d.cols), pair: raw.pair === 1 ? 1 : 2, rows: int(raw.rows, 1, MAX.rows, d.rows), off: strings(raw.off).filter(k => KEY.test(k)) };
}

const parseSeating = (raw: unknown): Seating =>
  isObj(raw) ? Object.fromEntries(Object.entries(raw).filter((e): e is [string, string] => KEY.test(e[0]) && typeof e[1] === 'string')) : {};

export function parseSeats(raw: unknown, count = 24): SeatState {
  const o = isObj(raw) ? raw : {};
  const r = isObj(o.rules) ? o.rules : {};
  const pairs = (v: unknown) => (Array.isArray(v) ? v : []).filter((p): p is [string, string] =>
    Array.isArray(p) && p.length === 2 && typeof p[0] === 'string' && typeof p[1] === 'string' && p[0] !== p[1]);
  return {
    shape: parseShape(o.shape, count),
    seats: parseSeating(o.seats),
    hidden: strings(o.hidden).filter(k => KEY.test(k)),
    windowSide: o.windowSide === 'left' || o.windowSide === 'right' ? o.windowSide : undefined,
    view: o.view === 'teacher' ? 'teacher' : 'student',
    reveal: o.reveal === 'one' ? 'one' : 'all',
    rules: {
      locks: strings(r.locks), front: strings(r.front),
      apart: pairs(r.apart), near: pairs(r.near), back: int(r.back, 1, MAX.history, 1),
      newSeat: r.newSeat !== false, newMate: r.newMate !== false,
    },
    history: (Array.isArray(o.history) ? o.history : []).filter(isObj).filter(p => /^\d{4}-\d\d-\d\d$/.test(String(p.date)))
      .slice(0, MAX.history).map(p => ({ date: String(p.date), shape: parseShape(p.shape, count), seats: parseSeating(p.seats) })),
  };
}

// 앉을 수 있는 자리를 앞줄 왼쪽부터
export function openSeats(shape: Shape): string[] {
  const off = new Set(shape.off);
  const out: string[] = [];
  for (let r = 0; r < shape.rows; r++) for (let c = 0; c < shape.cols * shape.pair; c++) if (!off.has(`${r}-${c}`)) out.push(`${r}-${c}`);
  return out;
}

// 명단이나 교실 모양이 바뀌어도 앉던 자리는 지키고, 자리를 잃은 학생만 빈자리에 앉힌다. left = 자리가 모자라 못 앉은 학생
export function fitSeats(seats: Seating, shape: Shape, ids: string[]): { seats: Seating; left: string[] } {
  const open = openSeats(shape);
  const left = new Set(ids);
  const out: Seating = {};
  for (const k of open) if (seats[k] !== undefined && left.delete(seats[k])) out[k] = seats[k];
  for (const k of open) {
    if (out[k] !== undefined) continue;
    const [id] = left;
    if (id === undefined) break;
    out[k] = id;
    left.delete(id);
  }
  return { seats: out, left: [...left] };
}

export function growShape(shape: Shape, count: number): Shape {
  const s = { ...shape };
  while (openSeats(s).length < count && s.rows < MAX.rows) s.rows++;
  return s;
}

const mateKey = (key: string) => { const [r, c] = rc(key); return `${r}-${c ^ 1}`; };

// 지난 자리와 같은가 (전학 등으로 한쪽에만 있는 학생은 빼고 본다)
export function sameSeats(a: Seating, b: Seating): boolean {
  const at = new Map(Object.entries(a).map(([k, id]) => [id, k]));
  const both = Object.entries(b).filter(([, id]) => at.has(id));
  return both.length > 0 && both.every(([k, id]) => at.get(id) === k);
}

const COST = { apart: 100, near: 60, front: 30, mate: 10, seat: 4 };

// 자리 배치의 점수를 매기는 함수를 만든다. 0이면 규칙을 모두 지킨 것. found를 주면 못 지킨 규칙을 담아 준다.
// olds: prev보다 앞선 기록들. 짝은 여기까지 견준다
function judge(shape: Shape, ids: string[], rules: Rules, prev?: Past, olds: Past[] = []) {
  const index = new Map(ids.map((id, i) => [id, i]));
  const locked = new Set(rules.locks);
  const known = (l: [string, string][]) => l.map(p => p.map(id => index.get(id))).filter((p): p is [number, number] => p[0] !== undefined && p[1] !== undefined);
  const apart = known(rules.apart), near = known(rules.near ?? []);
  const front = rules.front.map(id => index.get(id)).filter(i => i !== undefined);
  // 앞자리 학생이 모두 앉을 만큼의 앞줄만 '앞자리'로 친다
  let frontRow = -1, room = 0;
  for (const k of openSeats(shape)) { if (room >= front.length) break; room++; frontRow = rc(k)[0]; }
  const prevSeat = new Map(prev && rules.newSeat ? Object.entries(prev.seats).map(([k, id]) => [id, k]) : []);
  const oldSeat = ids.map(id => { const k = locked.has(id) ? undefined : prevSeat.get(id); return k ? rc(k) : null; });
  const mates: [number, number][] = [];
  // 도우미 짝은 다시 짝이 되어도 괜찮다
  const met = new Set(near.map(([a, b]) => `${Math.min(a, b)}-${Math.max(a, b)}`));
  if (rules.newMate && shape.pair === 2) for (const old of prev ? [prev, ...olds] : []) {
    if (old.shape.pair !== 2) continue;
    for (const [k, id] of Object.entries(old.seats)) {
      const a = index.get(id), b = index.get(old.seats[mateKey(k)]);
      if (a === undefined || b === undefined || a >= b || (locked.has(ids[a]) && locked.has(ids[b])) || met.has(`${a}-${b}`)) continue;
      met.add(`${a}-${b}`);
      mates.push([a, b]);
    }
  }
  return (at: ([number, number] | null)[], found?: Broken[]): number => {
    let cost = 0;
    const bad = (kind: Broken['kind'], who: number[], weight = 1) => { cost += COST[kind] * weight; found?.push({ kind, ids: who.map(i => ids[i]) }); };
    for (const [a, b] of apart) {
      const x = at[a], y = at[b];
      if (x && y && Math.abs(x[0] - y[0]) + Math.abs(x[1] - y[1]) === 1) bad('apart', [a, b]);
    }
    // 짝꿍 자리면 같은 책상, 한 명씩 앉으면 바로 옆이나 앞뒤
    for (const [a, b] of near) {
      const x = at[a], y = at[b];
      if (x && y && !(shape.pair === 2 ? x[0] === y[0] && x[1] >> 1 === y[1] >> 1 : Math.abs(x[0] - y[0]) + Math.abs(x[1] - y[1]) === 1)) bad('near', [a, b]);
    }
    for (const i of front) { const x = at[i]; if (x && x[0] > frontRow) bad('front', [i], x[0] - frontRow); }
    for (const [a, b] of mates) {
      const x = at[a], y = at[b];
      if (x && y && x[0] === y[0] && x[1] >> 1 === y[1] >> 1) bad('mate', [a, b]);
    }
    for (let i = 0; i < at.length; i++) { const x = at[i], y = oldSeat[i]; if (x && y && x[0] === y[0] && x[1] === y[1]) bad('seat', [i]); }
    return cost;
  };
}

// 지금 자리에서 못 지킨 규칙
export function brokenRules(seats: Seating, shape: Shape, rules: Rules, prev?: Past, olds: Past[] = []): Broken[] {
  const found: Broken[] = [];
  const list = Object.entries(seats);
  judge(shape, list.map(([, id]) => id), rules, prev, olds)(list.map(([k]) => rc(k)), found);
  return found;
}

// 섞기: 고정 자리는 두고 앞줄부터 채운 뒤, 둘씩 바꿔 보며 규칙을 맞춘다. 다 못 지키면 가장 나은 것을 준다.
export function shuffleSeats(o: { shape: Shape; seats: Seating; ids: string[]; rules: Rules; prev?: Past; olds?: Past[]; rnd?: Rnd }): { shape: Shape; seats: Seating } {
  const rnd = o.rnd ?? Math.random;
  const shape = growShape(o.shape, o.ids.length);
  const now = fitSeats(o.seats, shape, o.ids).seats;
  const locks = new Set(o.rules.locks);
  const kept = Object.entries(now).filter(([, id]) => locks.has(id));
  const keptKeys = new Set(kept.map(([k]) => k)), keptIds = new Set(kept.map(([, id]) => id));
  const free = openSeats(shape).filter(k => !keptKeys.has(k));
  // 자리가 모자라면 누가 못 앉을지도 섞어서 정한다
  const movers = shuffle(o.ids.filter(id => !keptIds.has(id)), rnd).slice(0, free.length);
  const keys = free.slice(0, movers.length);
  const n = movers.length;
  const cost = judge(shape, [...movers, ...kept.map(([, id]) => id)], o.rules, o.prev, o.olds);
  const keptAt = kept.map(([k]) => rc(k));
  const spots = keys.map(rc);

  let best = keys, bestCost = Infinity;
  for (let round = 0; round < 8 && bestCost > 0; round++) {
    const order = shuffle(keys.map((_, i) => i), rnd);
    const at = [...order.map(i => spots[i]), ...keptAt];
    let c = cost(at);
    for (let step = 0; step < 2500 && c > 0 && n > 1; step++) {
      const a = Math.floor(rnd() * n), b = Math.floor(rnd() * n);
      if (a === b) continue;
      [at[a], at[b]] = [at[b], at[a]];
      const next = cost(at);
      if (next <= c) c = next; else [at[a], at[b]] = [at[b], at[a]];
    }
    if (c < bestCost) { bestCost = c; best = at.slice(0, n).map(x => `${x![0]}-${x![1]}`); }
  }
  return { shape, seats: Object.fromEntries([...kept, ...movers.map((id, i) => [best[i], id])]) };
}

// 섞지 않고 차례로 옮기기. row = 한 줄씩 뒤로(맨 뒤는 맨 앞으로), col = 옆 분단으로(끝 분단은 처음으로). 고정 자리는 그대로
export function moveSeats(seats: Seating, shape: Shape, locks: string[], kind: 'row' | 'col'): Seating {
  const lock = new Set(locks);
  const out: Seating = {};
  const lines = new Map<string, string[]>();
  for (const key of openSeats(shape)) {
    const id = seats[key];
    if (id !== undefined && lock.has(id)) { out[key] = id; continue; }
    if (kind === 'row' && id === undefined) continue; // 빈자리가 앞으로 오지 않게 앉은 자리끼리만 돌린다
    const [r, c] = rc(key);
    const line = kind === 'row' ? `${c}` : `${r}-${c % shape.pair}`;
    lines.set(line, [...lines.get(line) ?? [], key]);
  }
  for (const line of lines.values()) line.forEach((key, i) => {
    const id = seats[key];
    if (id !== undefined) out[line[(i + 1) % line.length]] = id;
  });
  return out;
}

// 공개 순서: 맨 뒷줄부터, 칠판 앞줄이 마지막
export function nextHidden(hidden: string[]): string | undefined {
  return [...hidden].sort((a, b) => { const [r1, c1] = rc(a), [r2, c2] = rc(b); return r2 - r1 || c1 - c2; })[0];
}

// 같은 날 다시 확정하면 그날 기록을 바꾼다
export function addHistory(history: Past[], entry: Past): Past[] {
  return [entry, ...history.filter(p => p.date !== entry.date)].slice(0, MAX.history);
}

export function swapSeats(seats: Seating, a: string, b: string): Seating {
  const out = { ...seats };
  delete out[a]; delete out[b];
  if (seats[b] !== undefined) out[a] = seats[b];
  if (seats[a] !== undefined) out[b] = seats[a];
  return out;
}

export const dayText = (date: string) => { const [y, m, d] = date.split('-').map(Number); return `${y}년 ${m}월 ${d}일`; };
