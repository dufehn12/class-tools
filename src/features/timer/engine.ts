// 도구를 나가도 계속 가는 타이머: 상태, 다른 화면에 뜨는 작은 알약, 끝났을 때 알림
import type { AppContext } from '../../core/registry';
import { h } from '../../core/dom';
import { holdWakeLock } from '../../core/wakeLock';
import { UI } from '../../i18n/ui';
import { renderMulti } from '../../i18n/multi';
import { iconEl } from '../../ui/icons';
import { playSound } from '../../ui/sound';
import { button } from '../../ui/tool';
import { formatRemaining } from '../break/schedule';
import { advance, formatWatch, leftOf, tellMinute, watchMs, type Countdown, type Watch } from './clock';
import './timer.css';

export type Slot = 'timer' | 'steps' | 'watch';
export const state: { timer: Countdown | null; steps: Countdown | null; watch: Watch | null } = { timer: null, steps: null, watch: null };

// 타이머를 보여 주는 화면(타이머, 활동 안내)이 열려 있을 때만 있다. slot: 지금 보이는 것
export interface Screen { slot: Slot; draw(): void; open(slot: Slot): void }
let screen: Screen | null = null;
let ctx: AppContext | null = null;
let clock: () => Date = () => new Date();
let wanted: Slot | null = null;
let interval: ReturnType<typeof setInterval> | undefined;
let release: (() => void) | null = null;
let pill: HTMLButtonElement | null = null;
let alertBox: HTMLElement | null = null;
let alertTimer: ReturnType<typeof setTimeout> | undefined;

export const nowMs = () => clock().getTime();
const counting = (c: Countdown | null) => !!c && !c.done && c.left === null;
const active = () => counting(state.timer) || counting(state.steps) || state.watch?.since != null;

export function attach(c: AppContext, now: () => Date, s: Screen): Slot | null {
  ctx = c; clock = now; screen = s;
  const slot = wanted;
  wanted = null;
  return slot ?? pillSlot(null);
}
export function detach(): void {
  screen = null;
  for (const k of ['timer', 'steps'] as const) if (state[k]?.done) state[k] = null; // 본 것은 치운다
  sync();
}

// 상태를 바꾼 뒤에는 꼭 부른다
export function sync(): void {
  for (const k of ['timer', 'steps'] as const) {
    const c = state[k];
    const r = c && advance(c, nowMs());
    if (c && ctx && tellMinute(c, nowMs())) playSound(ctx, 'pop');
    if (!r || !ctx) continue;
    if (r === 'step') playSound(ctx, 'pop');
    else { playSound(ctx, 'done'); if (screen?.slot !== k) showAlert(k); }
  }
  const on = active();
  if (on && !interval) { interval = setInterval(sync, 100); release = holdWakeLock(); }
  if (!on && interval) { clearInterval(interval); interval = undefined; release?.(); release = null; }
  drawPill();
  screen?.draw();
}
document.addEventListener('visibilitychange', () => { if (interval) sync(); });

// 알약에 보일 것: 지금 화면에 안 보이는 것 중 가장 먼저 끝나는 타이머, 없으면 스톱워치
function pillSlot(hidden: Slot | null): Slot | null {
  const t = nowMs();
  const downs = (['timer', 'steps'] as const).filter(k => k !== hidden && state[k] && !state[k]!.done)
    .sort((a, b) => leftOf(state[a]!, t) - leftOf(state[b]!, t));
  return downs[0] ?? (hidden !== 'watch' && state.watch ? 'watch' : null);
}

function drawPill(): void {
  const slot = pillSlot(screen?.slot ?? null);
  if (!slot) { pill?.remove(); pill = null; return; }
  if (!pill) {
    pill = h('button', { type: 'button', className: 'timer-pill', title: '타이머 열기' }, iconEl('timer'), h('b', {}), h('span', {}));
    pill.onclick = () => go(pillSlot(screen?.slot ?? null) ?? 'timer');
  }
  if (!pill.isConnected) document.body.append(pill);
  const t = nowMs();
  const c = slot === 'watch' ? null : state[slot]!;
  const paused = c ? c.left !== null : state.watch!.since === null;
  const time = c ? formatRemaining(leftOf(c, t)) : formatWatch(watchMs(state.watch!, t)).split('.')[0];
  const label = paused ? '멈춤' : slot === 'steps' ? c!.steps[c!.index].name : slot === 'watch' ? '스톱워치' : '타이머';
  const [b, span] = [pill.querySelector('b')!, pill.querySelector('span')!];
  if (b.textContent !== time) b.textContent = time;
  if (span.textContent !== label) span.textContent = label;
  pill.classList.toggle('last', !!c && !paused && leftOf(c, t) <= 10e3);
}

function go(slot: Slot): void {
  if (screen) screen.open(slot); else openTimer(slot);
}
// 다른 도구에서 타이머 화면으로 옮겨 간다
export function openTimer(slot: Slot): void {
  wanted = slot;
  location.hash = '#/f/timer';
}

function showAlert(slot: 'timer' | 'steps'): void {
  closeAlert();
  const drop = () => { closeAlert(); if (state[slot]?.done) state[slot] = null; sync(); };
  alertBox = h('div', { className: 'timer-alert hand', role: 'alert' }, renderMulti(UI.timeUp, ctx!.langs()),
    h('div', { className: 'timer-alert-actions' },
      button('타이머 열기', () => { closeAlert(); go(slot); }, { icon: 'timer' }),
      button('닫기', drop, { icon: 'check', kind: 'primary', action: 'timer-alert-close' })));
  document.body.append(alertBox);
  alertTimer = setTimeout(drop, 60e3);
}
export function closeAlert(): void {
  clearTimeout(alertTimer);
  alertBox?.remove();
  alertBox = null;
}

// 시험용: 모두 비우기
export function resetTimers(): void {
  state.timer = state.steps = state.watch = null;
  screen = null; wanted = null;
  closeAlert();
  sync();
}
