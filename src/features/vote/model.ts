// 투표·주사위의 셈: 화면 없이 도는 순수 함수만
import { isObj } from '../../core/tools';
import type { Rnd } from '../../core/roster';
import { clampInt } from '../score/model';

export interface Option { name: string; count: number }
export interface VoteState {
  tab: 'vote' | 'dice' | 'number';
  question: string; options: Option[]; hidden: boolean; past: number[][];
  dice: 1 | 2 | 3;
  max: number; // 번호 뽑기 끝 번호, 0 = 우리 반 인원
  again: boolean; // 뽑은 번호가 또 나와도 되는지
  drawn: number[];
}

export const MIN_OPTIONS = 2, MAX_OPTIONS = 6, OPTION_MAX = 14, QUESTION_MAX = 40, NUMBER_MAX = 100;
const COUNT_MAX = 999, PAST_MAX = 50;
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
export const optionName = (i: number) => `${i + 1}번`;

export function parseVote(raw: unknown): VoteState {
  const r = isObj(raw) ? raw : {};
  const list = Array.isArray(r.options) ? r.options.slice(0, MAX_OPTIONS) : [];
  const options = list.map((o, i) => ({ name: (isObj(o) && text(o.name, OPTION_MAX)) || optionName(i), count: isObj(o) ? clampInt(o.count, 0, COUNT_MAX, 0) : 0 }));
  const ok = options.length >= MIN_OPTIONS;
  const max = clampInt(r.max, 0, NUMBER_MAX, 0);
  return {
    tab: r.tab === 'dice' || r.tab === 'number' ? r.tab : 'vote',
    question: text(r.question, QUESTION_MAX),
    options: ok ? options : [{ name: '찬성', count: 0 }, { name: '반대', count: 0 }],
    hidden: r.hidden === true,
    past: (ok && Array.isArray(r.past) ? r.past : []).filter((p): p is unknown[] => Array.isArray(p) && p.length === options.length)
      .map(p => p.map(n => clampInt(n, 0, COUNT_MAX, 0))).slice(-PAST_MAX),
    dice: clampInt(r.dice, 1, 3, 1) as 1 | 2 | 3,
    max: max === 1 ? 2 : max,
    again: r.again === true,
    drawn: [...new Set((Array.isArray(r.drawn) ? r.drawn : []).filter((n): n is number => Number.isInteger(n) && n >= 1 && n <= NUMBER_MAX))],
  };
}

export const total = (s: VoteState) => s.options.reduce((a, o) => a + o.count, 0);

function setCounts(s: VoteState, counts: number[]): void {
  s.past = [...s.past, s.options.map(o => o.count)].slice(-PAST_MAX);
  s.options.forEach((o, i) => { o.count = counts[i]; });
}

export function addVote(s: VoteState, i: number, d: number): boolean {
  if (!s.options[i]) return false;
  const next = Math.min(COUNT_MAX, Math.max(0, s.options[i].count + d));
  if (next === s.options[i].count) return false;
  setCounts(s, s.options.map((o, k) => (k === i ? next : o.count)));
  return true;
}

export const clearVotes = (s: VoteState) => setCounts(s, s.options.map(() => 0));

export function undoVote(s: VoteState): boolean {
  const prev = s.past.pop();
  if (prev) s.options.forEach((o, i) => { o.count = prev[i]; });
  return !!prev;
}

export const rollDice = (n: number, rnd: Rnd) => Array.from({ length: n }, () => Math.floor(rnd() * 6) + 1);

// 1~max에서 하나. 겹치지 않게 뽑을 때 남은 번호가 없으면 null
export function drawNumber(max: number, drawn: number[], again: boolean, rnd: Rnd): number | null {
  const left = Array.from({ length: max }, (_, i) => i + 1).filter(n => again || !drawn.includes(n));
  return left.length ? left[Math.floor(rnd() * left.length)] : null;
}

// 주사위 눈이 놓이는 자리 (3×3 칸 번호)
export const PIPS: Record<number, number[]> = { 1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
