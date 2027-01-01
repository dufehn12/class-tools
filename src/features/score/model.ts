// 점수·칭찬 온도계의 셈: 화면 없이 도는 순수 함수만
import type { Translatable } from '../../core/types';
import { isObj } from '../../core/tools';

export interface Team { name: string; score: number }
export interface Thermo { goal: number; reward: string; count: number; past: number[] }
export interface Praise { id: string; why: string; day: string; warm: boolean } // why: WHYS의 id, warm: 온도계도 함께 올렸나
export interface Won { day: string; reward: string; goal: number }
export type Tab = 'teams' | 'thermo' | 'praise';
export interface ScoreState { tab: Tab; teams: Team[]; past: Team[][]; thermo: Thermo; praise: { why: string; warm: boolean; log: Praise[] }; won: Won[] }

const why = (id: string, ko: string, ru: string, vi: string) => ({ id, text: { ko, tr: { ru, vi } } satisfies Translatable });
export const WHYS = [
  why('help', '친구를 도와줬어요', 'Помощь другу', 'Giúp đỡ bạn'),
  why('try', '끝까지 해냈어요', 'Довёл дело до конца', 'Cố gắng đến cùng'),
  why('listen', '귀 기울여 들었어요', 'Внимательно слушал', 'Chăm chú lắng nghe'),
  why('tidy', '깨끗이 정리했어요', 'Навёл порядок', 'Dọn dẹp sạch sẽ'),
  why('brave', '용기를 냈어요', 'Проявил смелость', 'Rất dũng cảm'),
  why('kind', '고운 말을 썼어요', 'Добрые слова', 'Nói lời hay'),
];
export const whyText = (id: string) => (WHYS.find(w => w.id === id) ?? WHYS[0]).text;
const LOG_MAX = 1000, WON_MAX = 50;

export const MIN_TEAMS = 2, MAX_TEAMS = 8, NAME_MAX = 12, REWARD_MAX = 24, SCORE_MAX = 999, GOAL_MAX = 500;
const PAST_MAX = 30;

export const clampInt = (v: unknown, min: number, max: number, or: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.floor(v))) : or;
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
export const defaultName = (i: number) => `${i + 1}모둠`;

// 모둠 수를 맞춘다. 남는 모둠의 점수는 그대로
export function resize(teams: Team[], n: number): Team[] {
  return Array.from({ length: Math.min(MAX_TEAMS, Math.max(MIN_TEAMS, n)) }, (_, i) => teams[i] ?? { name: defaultName(i), score: 0 });
}

function parseTeams(raw: unknown): Team[] | null {
  if (!Array.isArray(raw)) return null;
  const list = raw.slice(0, MAX_TEAMS).map((t, i) => isObj(t)
    ? { name: text(t.name, NAME_MAX) || defaultName(i), score: clampInt(t.score, 0, SCORE_MAX, 0) }
    : { name: defaultName(i), score: 0 });
  return resize(list, list.length);
}

export function parseScore(raw: unknown): ScoreState {
  const r = isObj(raw) ? raw : {};
  const t = isObj(r.thermo) ? r.thermo : {};
  const p = isObj(r.praise) ? r.praise : {};
  const day = (v: unknown) => (typeof v === 'string' ? v.slice(0, 10) : '');
  const goal = clampInt(t.goal, 1, GOAL_MAX, 50);
  return {
    tab: r.tab === 'thermo' || r.tab === 'praise' ? r.tab : 'teams',
    teams: parseTeams(r.teams) ?? resize([], 6),
    past: (Array.isArray(r.past) ? r.past : []).map(parseTeams).filter(x => x !== null).slice(-PAST_MAX),
    thermo: {
      goal, reward: text(t.reward, REWARD_MAX) || '자유 놀이', count: clampInt(t.count, 0, goal, 0),
      past: (Array.isArray(t.past) ? t.past : []).map(n => clampInt(n, 0, GOAL_MAX, 0)).slice(-PAST_MAX),
    },
    praise: {
      why: WHYS.find(w => w.id === p.why)?.id ?? WHYS[0].id, warm: p.warm !== false,
      log: (Array.isArray(p.log) ? p.log : []).filter(isObj).filter(x => typeof x.id === 'string' && !!x.id)
        .map(x => ({ id: String(x.id), why: text(x.why, 12), day: day(x.day), warm: x.warm === true })).slice(-LOG_MAX),
    },
    won: (Array.isArray(r.won) ? r.won : []).filter(isObj).map(w => ({ day: day(w.day), reward: text(w.reward, REWARD_MAX), goal: clampInt(w.goal, 1, GOAL_MAX, 1) })).slice(-WON_MAX),
  };
}

// 모둠을 바꾸고 바꾸기 전을 되돌리기에 남긴다
export function setTeams(s: ScoreState, teams: Team[]): void {
  s.past = [...s.past, s.teams].slice(-PAST_MAX);
  s.teams = teams;
}

export function addScore(s: ScoreState, i: number, d: number): boolean {
  const t = s.teams[i];
  if (!t) return false;
  const score = Math.min(SCORE_MAX, Math.max(0, t.score + d));
  if (score === t.score) return false;
  setTeams(s, s.teams.map((x, k) => (k === i ? { ...x, score } : x)));
  return true;
}

export function undoTeams(s: ScoreState): boolean {
  const prev = s.past.pop();
  if (prev) s.teams = prev;
  return !!prev;
}

// 칭찬 더하기. 목표를 막 이뤘으면 'goal'
export function addPraise(t: Thermo, d: number): 'goal' | 'added' | null {
  if (t.count >= t.goal) return null;
  t.past = [...t.past, t.count].slice(-PAST_MAX);
  t.count = Math.min(t.goal, t.count + d);
  return t.count === t.goal ? 'goal' : 'added';
}

export function undoPraise(t: Thermo): boolean {
  const prev = t.past.pop();
  if (prev !== undefined) t.count = Math.min(prev, t.goal);
  return prev !== undefined;
}

// 친구 한 명을 칭찬한다. 온도계도 함께 올리기로 했으면 우리 반 칭찬이 하나 는다
export function praiseStudent(s: ScoreState, id: string, day: string): 'goal' | 'added' {
  const up = s.praise.warm ? addPraise(s.thermo, 1) : null;
  s.praise.log = [...s.praise.log, { id, why: s.praise.why, day, warm: up !== null }].slice(-LOG_MAX);
  return up === 'goal' ? 'goal' : 'added';
}

export function undoStudent(s: ScoreState): boolean {
  const last = s.praise.log.at(-1);
  if (!last) return false;
  s.praise.log = s.praise.log.slice(0, -1);
  if (last.warm && s.thermo.count) { s.thermo.count--; s.thermo.past = s.thermo.past.slice(0, -1); }
  return true;
}

// 모든 모둠에 한꺼번에
export function addAll(s: ScoreState, d: number): void {
  setTeams(s, s.teams.map(t => ({ ...t, score: Math.min(SCORE_MAX, Math.max(0, t.score + d)) })));
}

// 모둠 점수를 모두 모아 우리 반 온도계에 넣고 0점부터 다시. 옮긴 점수가 두 번 세지지 않게 되돌리기는 비운다
export function pourTeams(s: ScoreState): 'goal' | 'added' | null {
  const sum = s.teams.reduce((a, t) => a + t.score, 0);
  const r = sum ? addPraise(s.thermo, sum) : null;
  if (!r) return null;
  s.teams = s.teams.map(t => ({ ...t, score: 0 }));
  s.past = [];
  return r;
}

// 이룬 목표를 적어 두고 0부터 다시
export function keepWon(s: ScoreState, day: string): void {
  if (s.thermo.count >= s.thermo.goal) s.won = [...s.won, { day, reward: s.thermo.reward, goal: s.thermo.goal }].slice(-WON_MAX);
  restartThermo(s.thermo);
}

export function restartThermo(t: Thermo): void {
  t.count = 0;
  t.past = [];
}

// 눈금은 최대 5개. 맨 위는 항상 목표이고 바로 앞 숫자와 너무 가깝지 않게 한다.
export function ticks(goal: number): number[] {
  const step = [1, 2, 5, 10, 20, 50, 100].find(v => v * 5 >= goal) ?? 100;
  const marks: number[] = [];
  for (let n = step; n <= goal - step / 2; n += step) marks.push(n);
  return [...marks, goal];
}

// 모둠 짜기 도구가 저장한 모둠 이름
export function groupNames(raw: unknown): string[] {
  if (!isObj(raw) || !Array.isArray(raw.groups)) return [];
  return raw.groups.slice(0, MAX_TEAMS).map((g, i) => (isObj(g) && text(g.name, NAME_MAX)) || defaultName(i));
}
