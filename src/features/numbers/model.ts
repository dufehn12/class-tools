// 수 배열판·곱셈구구의 저장 모양과 셈
import { isObj } from '../../core/tools';
import { clampInt } from '../score/model';

export const COLORS = ['pink', 'butter', 'sky'] as const;
export type Color = typeof COLORS[number];
export interface NumState { tab: 'hundred' | 'times'; color: Color; marks: Record<number, Color>; dan: number }

export function parseNumbers(raw: unknown): NumState {
  const r = isObj(raw) ? raw : {};
  const marks: Record<number, Color> = {};
  if (isObj(r.marks)) for (const [k, v] of Object.entries(r.marks)) {
    const n = Number(k);
    if (Number.isInteger(n) && n >= 1 && n <= 100 && COLORS.includes(v as Color)) marks[n] = v as Color;
  }
  return { tab: r.tab === 'times' ? 'times' : 'hundred', color: COLORS.includes(r.color as Color) ? r.color as Color : 'pink', marks, dan: clampInt(r.dan, 2, 9, 2) };
}

export const multiples = (n: number, max = 100) => Array.from({ length: Math.floor(max / n) }, (_, i) => (i + 1) * n);

// 그 수의 배수가 모두 이 색이면 지우고, 아니면 칠한다
export function toggleMultiples(s: NumState, n: number): void {
  const list = multiples(n);
  const all = list.every(x => s.marks[x] === s.color);
  for (const x of list) { if (all) delete s.marks[x]; else s.marks[x] = s.color; }
}
