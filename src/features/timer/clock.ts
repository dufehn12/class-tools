// 타이머 셈하기: 남은 시간은 늘 '끝나는 시각'에서 계산한다. DOM 없음
import { isObj } from '../../core/tools';
import type { Period } from '../../core/types';

export interface Step { name: string; sec: number }
export interface Countdown {
  steps: Step[]; index: number; // 타이머는 단계가 하나뿐인 순서
  total: number; endAt: number; // 지금 단계의 전체 길이(ms)와 끝나는 시각
  left: number | null; // 멈췄을 때 남은 ms
  done: boolean;
  from: number; span: number; // 길: 시간을 마지막으로 바꿨을 때 캐릭터 자리(0~1)와 그때 남은 ms
  told: boolean; // 1분 남았다고 알렸나
}
export interface Watch { base: number; since: number | null; laps: number[] } // since: 다시 가기 시작한 시각, null이면 멈춤
export type Face = 'road' | 'pie'; // 가는 동안의 모양: 걸어가는 길 / 줄어드는 원
export interface Plan { name: string; steps: Step[] }
export interface TimerSaved { last: number; steps: Step[]; face: Face; plans: Plan[] }

export const MAX_STEPS = 6;
export const MAX_SEC = 180 * 60;
export const MAX_PLANS = 12;
export const DEFAULT_STEPS: Step[] = [{ name: '책 읽기', sec: 300 }, { name: '짝과 이야기', sec: 180 }];
export const DEFAULT_PLANS: Plan[] = [
  { name: '모둠 활동', steps: [{ name: '선생님 설명 듣기', sec: 180 }, { name: '모둠과 의논하기', sec: 600 }, { name: '발표하기', sec: 600 }, { name: '정리하기', sec: 180 }] },
  { name: '혼자, 짝, 다 같이', steps: [{ name: '혼자 생각하기', sec: 120 }, { name: '짝과 이야기하기', sec: 180 }, { name: '다 같이 나누기', sec: 300 }] },
];

const enter = (c: Countdown, index: number, start: number) => {
  c.index = index; c.total = c.steps[index].sec * 1000; c.endAt = start + c.total; c.left = null; c.done = false;
  c.from = 0; c.span = c.total; c.told = false;
};

export function startCountdown(steps: Step[], now: number): Countdown {
  const c = { steps, index: 0, total: 0, endAt: 0, left: null, done: false, from: 0, span: 0, told: false };
  enter(c, 0, now);
  return c;
}
export const leftOf = (c: Countdown, now: number) => (c.done ? 0 : Math.max(0, c.left ?? c.endAt - now));

// 2분이 넘는 타이머만 1분 전에 알린다
export const lastMinute = (c: Countdown, now: number) => c.total >= 120e3 && leftOf(c, now) <= 60e3;
export function tellMinute(c: Countdown, now: number): boolean {
  if (c.told || c.done || c.left !== null || !lastMinute(c, now)) return false;
  return c.told = true;
}
export function clockText(ms: number): { ko: string; short: string } {
  const d = new Date(ms), m = d.getMinutes();
  return { ko: `${d.getHours() % 12 || 12}시${m ? ` ${m}분` : ''}`, short: `${d.getHours()}:${String(m).padStart(2, '0')}` };
}

// 길 위 캐릭터 자리(0 출발, 1 도착). 서른 번에 나눠 걷고 쉰다
export const WALKS = 30;
export function roadPos(c: Countdown, now: number): number {
  const gone = c.done ? 1 : Math.max(0, 1 - leftOf(c, now) / c.span);
  return c.from + (1 - c.from) * Math.floor(gone * WALKS + 1e-6) / WALKS;
}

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
  if (c.done) { c.done = false; c.total = c.span = 60e3; c.from = 0; c.endAt = now + 60e3; return; }
  c.from = roadPos(c, now); // 1분을 더해도 뒤로 가지 않는다
  c.total += 60e3;
  if (c.left === null) c.endAt += 60e3; else c.left += 60e3;
  c.span = leftOf(c, now);
  c.told = false;
}
// 1분 빼기: 1분 넘게 남았을 때만. 더하기와 마찬가지로 캐릭터는 뒤로 가지 않는다
export const canSubtract = (c: Countdown, now: number) => !c.done && leftOf(c, now) > 60e3;
export function subMinute(c: Countdown, now: number): void {
  if (!canSubtract(c, now)) return;
  c.from = roadPos(c, now);
  c.total -= 60e3;
  if (c.left === null) c.endAt -= 60e3; else c.left -= 60e3;
  c.span = leftOf(c, now);
}
// 줄어드는 원: 남은 만큼(0~1)과 눈금 수(30분까지는 1분마다, 그보다 길면 5분마다)
export const pieLeft = (c: Countdown, now: number) => Math.min(1, leftOf(c, now) / c.total);
export const pieTicks = (totalMs: number) => { const m = totalMs / 60e3; return m < 2 ? 0 : m / (m <= 30 ? 1 : 5); };

// "10:30"까지 남은 초. 이미 지났거나 너무 멀면 null
export function secUntil(hm: string, now: number): number | null {
  const m = hm.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const sec = Math.ceil((new Date(now).setHours(Number(m[1]), Number(m[2]), 0, 0) - now) / 1000);
  return sec >= 1 && sec <= MAX_SEC ? sec : null;
}
// 지금이 몇 교시인지. 수업 중이 아니면 null
export function periodNow(bell: readonly Period[], now: number): Period | null {
  const d = new Date(now), hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  return bell.find(p => p.start <= hm && hm < p.end) ?? null;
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
const parseSteps = (raw: unknown): Step[] => (Array.isArray(raw) ? raw : []).filter(isObj)
  .filter(s => typeof s.name === 'string' && okSec(s.sec))
  .slice(0, MAX_STEPS).map(s => ({ name: (s.name as string).slice(0, 20), sec: s.sec as number }));
export function parseTimer(raw: unknown): TimerSaved {
  const r = isObj(raw) ? raw : {};
  const steps = parseSteps(r.steps);
  const plans = Array.isArray(r.plans)
    ? r.plans.filter(isObj).map(p => ({ name: typeof p.name === 'string' ? p.name.trim().slice(0, 20) : '', steps: parseSteps(p.steps) }))
      .filter(p => p.name && p.steps.length).slice(0, MAX_PLANS)
    : structuredClone(DEFAULT_PLANS);
  return { last: okSec(r.last) ? r.last : 300, steps: steps.length ? steps : structuredClone(DEFAULT_STEPS), face: r.face === 'pie' ? 'pie' : 'road', plans };
}
