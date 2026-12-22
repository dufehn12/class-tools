// 타이머 셈하기: 남은 시간은 늘 '끝나는 시각'에서 계산한다. DOM 없음
import { isObj } from '../../core/tools';

export interface Step { name: string; sec: number }
export interface Countdown {
  steps: Step[]; index: number; // 타이머는 단계가 하나뿐인 순서
  total: number; endAt: number; // 지금 단계의 전체 길이(ms)와 끝나는 시각
  left: number | null; // 멈췄을 때 남은 ms
  done: boolean;
}
export interface Watch { base: number; since: number | null; laps: number[] } // since: 다시 가기 시작한 시각, null이면 멈춤
export interface TimerSaved { last: number; steps: Step[] }

export const MAX_STEPS = 6;
export const MAX_SEC = 180 * 60;
export const DEFAULT_STEPS: Step[] = [{ name: '책 읽기', sec: 300 }, { name: '짝과 이야기', sec: 180 }];

const enter = (c: Countdown, index: number, start: number) => {
  c.index = index; c.total = c.steps[index].sec * 1000; c.endAt = start + c.total; c.left = null; c.done = false;
};

export function startCountdown(steps: Step[], now: number): Countdown {
  const c = { steps, index: 0, total: 0, endAt: 0, left: null, done: false };
  enter(c, 0, now);
  return c;
}
export const leftOf = (c: Countdown, now: number) => (c.done ? 0 : Math.max(0, c.left ?? c.endAt - now));

// 시각에 맞춰 나아간다. 탭이 오래 가려졌으면 여러 단계를 한꺼번에 건너뛴다
export function advance(c: Countdown, now: number): 'step' | 'done' | null {
  let moved: 'step' | null = null;
  while (!c.done && c.left === null && now >= c.endAt) {
    if (c.index + 1 >= c.steps.length) { c.done = true; return 'done'; }
    enter(c, c.index + 1, c.endAt);
    moved = 'step';
  }
  return moved;
}
export function togglePause(c: Countdown, now: number): void {
  if (c.done) return;
  if (c.left === null) c.left = leftOf(c, now);
  else { c.endAt = now + c.left; c.left = null; }
}
export function addMinute(c: Countdown, now: number): void {
  if (c.done) { c.done = false; c.total = 60e3; c.endAt = now + 60e3; return; }
  c.total += 60e3;
  if (c.left === null) c.endAt += 60e3; else c.left += 60e3;
}
export function nextStep(c: Countdown, now: number): void {
  if (c.index + 1 < c.steps.length) enter(c, c.index + 1, now);
}

export const watchMs = (w: Watch, now: number) => w.base + (w.since === null ? 0 : Math.max(0, now - w.since));
export function toggleWatch(w: Watch, now: number): void {
  if (w.since === null) w.since = now;
  else { w.base = watchMs(w, now); w.since = null; }
}
export function formatWatch(ms: number): string {
  const t = Math.floor(ms / 100), h = Math.floor(t / 36000), m = Math.floor((t % 36000) / 600), s = Math.floor((t % 600) / 10);
  const ss = String(s).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}.${t % 10}`;
}
// "5분", "1분 30초"
export function lengthText(sec: number): string {
  const m = Math.floor(sec / 60), s = sec % 60;
  return [m ? `${m}분` : '', s ? `${s}초` : ''].filter(Boolean).join(' ') || '0초';
}

const okSec = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= MAX_SEC;
export function parseTimer(raw: unknown): TimerSaved {
  const r = isObj(raw) ? raw : {};
  const steps = (Array.isArray(r.steps) ? r.steps : []).filter(isObj)
    .filter(s => typeof s.name === 'string' && okSec(s.sec))
    .slice(0, MAX_STEPS).map(s => ({ name: (s.name as string).slice(0, 20), sec: s.sec as number }));
  return { last: okSec(r.last) ? r.last : 300, steps: steps.length ? steps : structuredClone(DEFAULT_STEPS) };
}
