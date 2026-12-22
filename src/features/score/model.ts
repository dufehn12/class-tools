// 점수·칭찬 온도계의 셈: 화면 없이 도는 순수 함수만
import { isObj } from '../../core/tools';

export interface Team { name: string; score: number }
export interface Thermo { goal: number; reward: string; count: number; past: number[] }
export interface ScoreState { tab: 'teams' | 'thermo'; teams: Team[]; past: Team[][]; thermo: Thermo }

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
  const goal = clampInt(t.goal, 1, GOAL_MAX, 50);
  return {
    tab: r.tab === 'thermo' ? 'thermo' : 'teams',
    teams: parseTeams(r.teams) ?? resize([], 6),
    past: (Array.isArray(r.past) ? r.past : []).map(parseTeams).filter(x => x !== null).slice(-PAST_MAX),
    thermo: {
      goal, reward: text(t.reward, REWARD_MAX) || '자유 놀이', count: clampInt(t.count, 0, goal, 0),
      past: (Array.isArray(t.past) ? t.past : []).map(n => clampInt(n, 0, GOAL_MAX, 0)).slice(-PAST_MAX),
    },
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

export function restartThermo(t: Thermo): void {
  t.count = 0;
  t.past = [];
}

// 온도계 옆 눈금 숫자 (목표의 1/4씩)
export const ticks = (goal: number) => [...new Set([1, 2, 3, 4].map(k => Math.round(goal * k / 4)))].filter(n => n > 0);

// 모둠 짜기 도구가 저장한 모둠 이름
export function groupNames(raw: unknown): string[] {
  if (!isObj(raw) || !Array.isArray(raw.groups)) return [];
  return raw.groups.slice(0, MAX_TEAMS).map((g, i) => (isObj(g) && text(g.name, NAME_MAX)) || defaultName(i));
}
