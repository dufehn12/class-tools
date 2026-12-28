// 투표·주사위의 셈: 화면 없이 도는 순수 함수만
import { isObj } from '../../core/tools';
import type { Rnd } from '../../core/roster';
import { clampInt } from '../score/model';

export interface Option { name: string; count: number }
export type Tab = 'vote' | 'dice' | 'number' | 'wheel' | 'rps';
export type Calc = 'sum' | 'add' | 'sub' | 'mul'; // 합만 보기 / 더하기·빼기·곱하기 문제
export interface PastVote { date: string; question: string; options: Option[] }
export interface Wheel { items: string[]; out: boolean; gone: string[] } // out: 나온 것은 빼기
export interface VoteState {
  tab: Tab;
  question: string; options: Option[]; hidden: boolean; past: number[][];
  log: PastVote[]; // 지난 투표, 새것이 앞
  dice: 1 | 2 | 3; sides: number; calc: Calc;
  wheel: Wheel;
  max: number; // 번호 뽑기 끝 번호, 0 = 우리 반 인원
  again: boolean; // 뽑은 번호가 또 나와도 되는지
  drawn: number[];
}

export const MIN_OPTIONS = 2, MAX_OPTIONS = 6, OPTION_MAX = 14, QUESTION_MAX = 40, NUMBER_MAX = 100;
export const SIDES = [6, 10, 12, 20], WHEEL_MIN = 2, WHEEL_MAX = 12, WHEEL_TEXT = 14, LOG_MAX = 10;
export const DEFAULT_WHEEL = ['책 읽기', '그림 그리기', '문제 풀기', '짝과 이야기하기', '노래 부르기', '몸 풀기'];
const TABS: Tab[] = ['vote', 'dice', 'number', 'wheel', 'rps'], CALCS: Calc[] = ['sum', 'add', 'sub', 'mul'];
const COUNT_MAX = 999, PAST_MAX = 50;
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
export const optionName = (i: number) => `${i + 1}번`;

// 돌림판에 적을 것: 빈 줄과 겹치는 것은 뺀다
export const wheelItems = (lines: unknown[]) => [...new Set(lines.map(x => text(x, WHEEL_TEXT)).filter(Boolean))].slice(0, WHEEL_MAX);
function parseWheel(raw: unknown): Wheel {
  const r = isObj(raw) ? raw : {};
  const items = wheelItems(Array.isArray(r.items) ? r.items : []);
  if (items.length < WHEEL_MIN) return { items: [...DEFAULT_WHEEL], out: r.out === true, gone: [] };
  return { items, out: r.out === true, gone: (Array.isArray(r.gone) ? r.gone : []).filter((x): x is string => items.includes(x as string)) };
}
const parseLog = (raw: unknown): PastVote[] => (Array.isArray(raw) ? raw : []).filter(isObj)
  .map(v => ({ date: text(v.date, 10), question: text(v.question, QUESTION_MAX), options: (Array.isArray(v.options) ? v.options : []).filter(isObj).slice(0, MAX_OPTIONS)
    .map((o, i) => ({ name: text(o.name, OPTION_MAX) || optionName(i), count: clampInt(o.count, 0, COUNT_MAX, 0) })) }))
  .filter(v => v.options.length >= MIN_OPTIONS).slice(0, LOG_MAX);

export function parseVote(raw: unknown): VoteState {
  const r = isObj(raw) ? raw : {};
  const list = Array.isArray(r.options) ? r.options.slice(0, MAX_OPTIONS) : [];
  const options = list.map((o, i) => ({ name: (isObj(o) && text(o.name, OPTION_MAX)) || optionName(i), count: isObj(o) ? clampInt(o.count, 0, COUNT_MAX, 0) : 0 }));
  const ok = options.length >= MIN_OPTIONS;
  const max = clampInt(r.max, 0, NUMBER_MAX, 0);
  return {
    tab: TABS.find(t => t === r.tab) ?? 'vote',
    question: text(r.question, QUESTION_MAX),
    options: ok ? options : [{ name: '찬성', count: 0 }, { name: '반대', count: 0 }],
    hidden: r.hidden === true,
    past: (ok && Array.isArray(r.past) ? r.past : []).filter((p): p is unknown[] => Array.isArray(p) && p.length === options.length)
      .map(p => p.map(n => clampInt(n, 0, COUNT_MAX, 0))).slice(-PAST_MAX),
    dice: clampInt(r.dice, 1, 3, 1) as 1 | 2 | 3,
    sides: SIDES.find(n => n === r.sides) ?? 6,
    calc: CALCS.find(c => c === r.calc) ?? 'sum',
    log: parseLog(r.log),
    wheel: parseWheel(r.wheel),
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

// 지금 투표를 지난 투표에 넣는다. 아무도 안 골랐으면 넣지 않는다
export function archiveVote(s: VoteState, date: string): void {
  if (total(s)) s.log = [{ date, question: s.question, options: structuredClone(s.options) }, ...s.log].slice(0, LOG_MAX);
}
// 가장 많이 고른 것의 자리들 (같으면 여럿). 0표면 없음
export function topOptions(options: readonly Option[]): number[] {
  const max = Math.max(...options.map(o => o.count));
  return max ? options.flatMap((o, i) => (o.count === max ? [i] : [])) : [];
}

export function undoVote(s: VoteState): boolean {
  const prev = s.past.pop();
  if (prev) s.options.forEach((o, i) => { o.count = prev[i]; });
  return !!prev;
}

export const rollDice = (n: number, rnd: Rnd, sides = 6) => Array.from({ length: n }, () => Math.floor(rnd() * sides) + 1);
// 주사위 셈 문제. 빼기는 답이 0보다 작아지지 않게 큰 수를 앞에 놓는다. 빼기·곱하기는 주사위 두 개로만
export const SIGN = { sum: '', add: '+', sub: '−', mul: '×' } as const;
export const diceFor = (s: Pick<VoteState, 'dice' | 'calc'>) => (s.calc === 'sum' ? s.dice : s.calc === 'add' ? Math.max(2, s.dice) : 2);
export const arrange = (faces: number[], calc: Calc) => (calc === 'sub' ? [...faces].sort((a, b) => b - a) : faces);
export const answerOf = (faces: number[], calc: Calc) => faces.reduce((a, b) => (calc === 'mul' ? a * b : calc === 'sub' ? a - b : a + b));

// 돌림판: 돌아갈 칸들과, i번째 칸 가운데가 맨 위 바늘에 오는 각도(지금 각도에서 앞으로 turns바퀴 더)
export const wheelLeft = (w: Wheel) => w.items.filter(x => !w.out || !w.gone.includes(x));
export function wheelAngle(from: number, i: number, n: number, turns = 4): number {
  const target = 360 - (i + 0.5) * 360 / n;
  return from + turns * 360 + ((target - from) % 360 + 360) % 360;
}

export const RPS = ['scissors', 'rock', 'paper'] as const;
export type Rps = (typeof RPS)[number];
export const beats: Record<Rps, Rps> = { scissors: 'rock', rock: 'paper', paper: 'scissors' }; // 이것을 이기는 손

// 1~max에서 하나. 겹치지 않게 뽑을 때 남은 번호가 없으면 null
export function drawNumber(max: number, drawn: number[], again: boolean, rnd: Rnd): number | null {
  const left = Array.from({ length: max }, (_, i) => i + 1).filter(n => again || !drawn.includes(n));
  return left.length ? left[Math.floor(rnd() * left.length)] : null;
}

// 주사위 눈이 놓이는 자리 (3×3 칸 번호)
export const PIPS: Record<number, number[]> = { 1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
