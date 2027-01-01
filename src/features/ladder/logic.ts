// 사다리 타기 셈: 가로줄 놓기, 길 따라가기, 저장값 검사 (화면 없음)
import { isObj } from '../../core/tools';
import { shuffle, type Rnd } from '../../core/roster';

export interface Rung { row: number; col: number } // col번 줄과 col+1번 줄을 잇는다
export interface LadderState { top: string[]; bottom: string[]; rungs: Rung[]; opened: number[] } // opened: 이미 내려간 사람(위 칸 번호)

export const MIN = 2, MAX = 10, ROWS = 14, NAME_MAX = 10;
const cut = (s: string) => s.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);

// 이웃한 두 줄 사이마다 가로줄을 3~4개씩. 같은 높이에서 맞닿으면 길이 갈라지므로 피한다
export function makeRungs(n: number, rnd: Rnd = Math.random): Rung[] {
  const out: Rung[] = [];
  for (let col = 0; col < n - 1; col++) {
    const taken = new Set(out.filter(r => r.col === col - 1).map(r => r.row));
    const free = Array.from({ length: ROWS }, (_, row) => row).filter(row => !taken.has(row));
    for (const row of shuffle(free, rnd).slice(0, n === 2 ? 5 : 3 + Math.floor(rnd() * 2))) out.push({ row, col });
  }
  return out.sort((a, b) => a.row - b.row || a.col - b.col);
}

// start에서 내려가는 길. points는 [줄 번호, 높이(0~1)], end는 도착한 줄
export function trace(rungs: Rung[], start: number): { points: [number, number][]; end: number } {
  let col = start;
  const points: [number, number][] = [[col, 0]];
  for (const r of [...rungs].sort((a, b) => a.row - b.row)) {
    if (r.col !== col && r.col !== col - 1) continue;
    const y = (r.row + 1) / (ROWS + 1);
    points.push([col, y]);
    col = r.col === col ? col + 1 : col - 1;
    points.push([col, y]);
  }
  points.push([col, 1]);
  return { points, end: col };
}

// 길의 처음부터 t(0~1)만큼만. 화면에서 길이 자라는 모습을 그릴 때 쓴다
export function partOf(points: [number, number][], t: number): [number, number][] {
  const len = points.slice(1).map(([x, y], i) => Math.hypot(x - points[i][0], y - points[i][1]));
  let left = len.reduce((a, b) => a + b, 0) * t;
  const out = [points[0]];
  for (let i = 0; i < len.length; i++) {
    const [a, b] = [points[i], points[i + 1]];
    if (left < len[i]) { const k = left / len[i]; out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); break; }
    out.push(b);
    left -= len[i];
  }
  return out;
}

export function parseLadder(raw: unknown): LadderState {
  const r = isObj(raw) ? raw : {};
  const strs = (v: unknown) => (Array.isArray(v) ? v : []).slice(0, MAX).map(x => (typeof x === 'string' ? cut(x) : ''));
  let top = strs(r.top);
  if (top.length < MIN) top = ['', '', '', ''];
  const n = top.length;
  const bottom = strs(r.bottom);
  const seen = new Set<string>();
  const rungs = (Array.isArray(r.rungs) ? r.rungs : []).filter((x): x is Record<string, number> => isObj(x)
    && Number.isInteger(x.row) && Number.isInteger(x.col) && (x.row as number) >= 0 && (x.row as number) < ROWS && (x.col as number) >= 0 && (x.col as number) < n - 1)
    .map(x => ({ row: x.row, col: x.col }))
    .filter(x => !seen.has(`${x.row}-${x.col - 1}`) && !seen.has(`${x.row}-${x.col + 1}`) && !seen.has(`${x.row}-${x.col}`) && !!seen.add(`${x.row}-${x.col}`));
  return {
    top: top.map((x, i) => x || `${i + 1}번`),
    bottom: Array.from({ length: n }, (_, i) => bottom[i] || `${i + 1}번째`),
    rungs,
    opened: rungs.length && Array.isArray(r.opened) ? [...new Set(r.opened.filter((x): x is number => Number.isInteger(x) && x >= 0 && x < n))] : [],
  };
}

// 사람 수를 바꾼다. 남는 칸의 글은 그대로
export function setup(top: string[], bottom: string[], rnd: Rnd = Math.random): LadderState {
  const s = parseLadder({ top, bottom });
  return { ...s, rungs: makeRungs(s.top.length, rnd) };
}

// 자주 쓰는 도착 칸
export const orderEnds = (n: number) => Array.from({ length: n }, (_, i) => `${i + 1}번째`);
export const oneEnds = (n: number) => Array.from({ length: n }, (_, i) => (i ? '통과' : '당첨'));
