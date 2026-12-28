import { test, expect, vi, beforeEach, afterEach } from 'vitest';
vi.mock('../src/ui/sound', () => ({ playSound: vi.fn() }));
import { playSound } from '../src/ui/sound';
import { addMinute, advance, clockText, formatWatch, leftOf, lengthText, nextStep, parseTimer, periodNow, pieLeft, pieTicks, roadPos, secUntil, subMinute, startCountdown, togglePause, toggleWatch, watchMs, DEFAULT_PLANS, DEFAULT_STEPS } from '../src/features/timer/clock';
import { resetTimers, state } from '../src/features/timer/engine';
import { mountTimer } from '../src/features/timer';
import { makeCtx } from './helpers';

const two = () => [{ name: 'ㄱ', sec: 60 }, { name: 'ㄴ', sec: 30 }];

test('남은 시간은 끝나는 시각에서 계산하고 0에서 끝난다', () => {
  const c = startCountdown([{ name: '', sec: 60 }], 1000);
  expect(leftOf(c, 31_000)).toBe(30_000);
  expect(advance(c, 60_999)).toBeNull();
  expect(advance(c, 61_000)).toBe('done');
  expect(leftOf(c, 99_000)).toBe(0);
});
test('멈춘 동안은 줄지 않고, 1분 더하기는 멈췄을 때도 된다', () => {
  const c = startCountdown([{ name: '', sec: 60 }], 0);
  togglePause(c, 20_000);
  expect(advance(c, 500_000)).toBeNull();
  addMinute(c, 500_000);
  expect(leftOf(c, 500_000)).toBe(100_000);
  togglePause(c, 500_000);
  expect(leftOf(c, 510_000)).toBe(90_000);
  expect(c.total).toBe(120_000);
});
test('1분 빼기는 1분 넘게 남았을 때만, 원은 남은 만큼만 찬다', () => {
  const c = startCountdown([{ name: '', sec: 180 }], 0);
  subMinute(c, 0);
  expect(leftOf(c, 0)).toBe(120_000); expect(pieLeft(c, 0)).toBe(1); expect(pieLeft(c, 60_000)).toBe(0.5);
  togglePause(c, 30_000); subMinute(c, 99_000);
  expect(leftOf(c, 99_000)).toBe(30_000);
  subMinute(c, 99_000);
  expect(leftOf(c, 99_000)).toBe(30_000);
  expect(pieTicks(300e3)).toBe(5); expect(pieTicks(3600e3)).toBe(12); expect(pieTicks(60e3)).toBe(0);
});
test('시각까지 남은 초와 지금 교시', () => {
  const at = new Date(2026, 0, 5, 10, 5).getTime(), bell = [{ label: '1교시', start: '09:00', end: '09:40' }, { label: '2교시', start: '09:50', end: '10:30' }];
  expect(secUntil('10:30', at)).toBe(1500);
  for (const bad of ['10:05', '09:00', '23:00', '', 'x']) expect(secUntil(bad, at)).toBeNull();
  expect(periodNow(bell, at)?.label).toBe('2교시');
  expect(periodNow(bell, new Date(2026, 0, 5, 9, 45).getTime())).toBeNull();
});
test('끝난 뒤 1분 더하면 1분이 새로 간다', () => {
  const c = startCountdown([{ name: '', sec: 5 }], 0);
  advance(c, 6000); addMinute(c, 10_000);
  expect(c.done).toBe(false); expect(leftOf(c, 10_000)).toBe(60_000);
});
test('길: 처음 0, 절반 0.5, 끝 1. 멈추면 서 있고 1분을 더해도 뒤로 가지 않는다', () => {
  const c = startCountdown([{ name: '', sec: 60 }], 0);
  expect(roadPos(c, 0)).toBe(0); expect(roadPos(c, 1900)).toBe(0); expect(roadPos(c, 30_000)).toBeCloseTo(0.5);
  togglePause(c, 30_000);
  expect(roadPos(c, 99_000)).toBeCloseTo(0.5);
  addMinute(c, 99_000);
  expect(roadPos(c, 99_000)).toBeCloseTo(0.5);
  togglePause(c, 100_000);
  expect(roadPos(c, 145_000)).toBeCloseTo(0.75);
  advance(c, 190_000);
  expect(roadPos(c, 190_000)).toBe(1);
  addMinute(c, 200_000);
  expect(roadPos(c, 200_000)).toBe(0);
});
test('활동 순서: 차례로 넘어가고, 오래 가려졌다 와도 시각에 맞는다', () => {
  const c = startCountdown(two(), 0);
  expect(advance(c, 70_000)).toBe('step');
  expect(c.index).toBe(1); expect(leftOf(c, 70_000)).toBe(20_000);
  expect(advance(startCountdown(two(), 0), 200_000)).toBe('done');
  const d = startCountdown(two(), 0);
  nextStep(d, 10_000);
  expect(d.index).toBe(1); expect(leftOf(d, 10_000)).toBe(30_000);
});
test('스톱워치와 글자', () => {
  const w = { base: 0, since: null, laps: [] };
  toggleWatch(w, 0); toggleWatch(w, 1500); toggleWatch(w, 9000);
  expect(watchMs(w, 10_000)).toBe(2500);
  expect(formatWatch(62_340)).toBe('1:02.3'); expect(formatWatch(3_725_000)).toBe('1:02:05');
  expect(lengthText(90)).toBe('1분 30초');
});
test('이상한 저장값에도 던지지 않는다', () => {
  for (const raw of [undefined, null, 3, [], { steps: 'x', last: -1 }, { steps: [null, { name: 1, sec: 2 }, { name: 'ㄱ', sec: 'x' }] }])
    expect(parseTimer(raw)).toEqual({ last: 300, steps: DEFAULT_STEPS, face: 'road', plans: DEFAULT_PLANS });
  expect(parseTimer({ last: 60, steps: [{ name: 'ㄱ', sec: 30 }] })).toMatchObject({ last: 60, steps: [{ name: 'ㄱ', sec: 30 }] }); // 예전 저장값도 그대로 읽는다
  expect(parseTimer({ plans: [] }).plans).toEqual([]); // 다 지운 것은 되살리지 않는다
  expect(parseTimer({ face: 'pie', plans: [null, { name: '', steps: [] }, { name: 'ㄴ', steps: [{ name: 'ㄱ', sec: 5 }, 3] }] })).toMatchObject({ face: 'pie', plans: [{ name: 'ㄴ', steps: [{ name: 'ㄱ', sec: 5 }] }] });
});

// ── 화면
let t = 0;
const now = () => new Date(t);
const go = (ms: number) => { t += ms; vi.advanceTimersByTime(100); };
const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const click = (s: string) => $(s).click();
const press = (key: string, target: EventTarget = document.body) => target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
let ctx: ReturnType<typeof makeCtx>;
let off: () => void;
const mount = () => mountTimer(document.body, ctx, { now });
beforeEach(() => { vi.useFakeTimers(); document.body.innerHTML = ''; t = 1e12; ctx = makeCtx(); vi.mocked(playSound).mockClear(); resetTimers(); off = mount(); });
afterEach(() => { off(); resetTimers(); vi.useRealTimers(); });

test('버튼 한 번으로 시작하고, 마지막 10초 강조 뒤 끝을 알린다', () => {
  click('[data-preset="3"]');
  expect($('.timer-time').textContent).toBe('3:00');
  expect($('.timer-note').textContent).toContain(`${clockText(t + 180e3).ko}에 끝나요`);
  go(171e3);
  expect($('.timer-time').textContent).toBe('0:09');
  expect($('.timer-run').classList).toContain('last');
  go(9e3);
  expect($('.timer-done').textContent).toContain('시간이 다 됐어요');
  expect($('.timer-done').textContent).toContain('Hết giờ rồi!');
  expect(playSound).toHaveBeenCalledWith(ctx, 'done');
  expect($('.timer-alert')).toBeNull(); // 화면에 이미 보인다
  expect(ctx.store.get().tools.timer).toMatchObject({ last: 180 });
});
test('1분 남으면 한 번만 알리고, 1분 타이머는 알리지 않는다', () => {
  const pops = () => vi.mocked(playSound).mock.calls.filter(c => c[1] === 'pop').length;
  const shown = () => [...document.querySelectorAll<HTMLElement>('.timer-soon:not([hidden])')].map(e => e.textContent).join();
  click('[data-preset="3"]');
  go(119e3); expect(pops()).toBe(0); expect(shown()).toBe('');
  go(1e3); go(5e3); expect(pops()).toBe(1); expect(shown()).toContain('1분 남았어요'); expect($('.timer-note').hidden).toBe(true);
  click('[data-action="add"]'); expect(shown()).toBe('');
  go(60e3); expect(pops()).toBe(2);
  off(); resetTimers(); off = mount(); click('[data-preset="1"]');
  go(30e3); expect(pops()).toBe(2); expect(shown()).toBe('');
});
test('끝나는 시각 글자', () => {
  expect(clockText(new Date(2026, 0, 1, 13, 5).getTime())).toEqual({ ko: '1시 5분', short: '13:05' });
  expect(clockText(new Date(2026, 0, 1, 12, 0).getTime())).toEqual({ ko: '12시', short: '12:00' });
});
test('Space로 시작·멈춤·이어서, 입력 칸에서는 무시', () => {
  press(' ', $('[data-field="min"]'));
  expect(state.timer).toBeNull();
  press(' ');
  expect($('.timer-time').textContent).toBe('5:00');
  press(' '); go(60e3);
  expect($('.timer-time').textContent).toBe('5:00');
  expect($('.timer-note').textContent).toContain('잠깐 멈췄어요');
  press(' '); go(60e3);
  expect($('.timer-time').textContent).toBe('4:00');
});
test('직접 입력', () => {
  $<HTMLInputElement>('[data-field="min"]').value = '2'; $<HTMLInputElement>('[data-field="sec"]').value = '30';
  click('[data-action="custom"]');
  expect($('.timer-time').textContent).toBe('2:30');
});
test('화면을 나가도 알약으로 이어지고, 끝나면 알리고, 닫으면 치운다', () => {
  click('[data-preset="1"]');
  expect($('.timer-pill')).toBeNull();
  off(); go(10e3);
  expect($('.timer-pill b').textContent).toBe('0:50');
  off = mount();
  expect($('.timer-pill')).toBeNull();
  expect($('.timer-time').textContent).toBe('0:50');
  off(); go(50e3);
  expect($('.timer-pill')).toBeNull();
  expect($('.timer-alert').textContent).toContain('시간이 다 됐어요');
  click('[data-action="timer-alert-close"]');
  expect($('.timer-alert')).toBeNull();
  expect(state.timer).toBeNull();
  expect(vi.getTimerCount()).toBe(0);
});
test('알약을 누르면 그 탭이 열린다', () => {
  click('[data-value="watch"]'); click('[data-action="watch"]');
  click('[data-value="timer"]');
  expect($('.timer-pill span').textContent).toBe('스톱워치');
  click('.timer-pill');
  expect($('.timer-watch')).not.toBeNull();
  off(); location.hash = '#/'; click('.timer-pill');
  expect(location.hash).toBe('#/f/timer');
  off = mount();
  expect($('.timer-watch')).not.toBeNull();
});
test('활동 순서를 적고 저장해 차례로 진행한다', () => {
  click('[data-value="steps"]');
  const name = $<HTMLInputElement>('[data-field="name"]');
  name.value = '그림 그리기'; name.dispatchEvent(new Event('input')); name.dispatchEvent(new Event('change'));
  const min = $<HTMLInputElement>('[data-field="step-min"]');
  min.value = '0.5'; min.dispatchEvent(new Event('input')); min.dispatchEvent(new Event('change'));
  expect(ctx.store.get().tools.timer).toMatchObject({ steps: [{ name: '그림 그리기', sec: 30 }, { name: '짝과 이야기', sec: 180 }] });
  click('[data-action="start-steps"]');
  expect($('.timer-step').textContent).toBe('그림 그리기');
  expect($('.timer-next').textContent).toBe('짝과 이야기 3분');
  go(30e3);
  expect($('.timer-step').textContent).toBe('짝과 이야기');
  expect($('.timer-time').textContent).toBe('3:00');
  expect(playSound).toHaveBeenLastCalledWith(ctx, 'pop');
});
test('활동은 하나는 남고 여섯 개까지 는다', () => {
  click('[data-value="steps"]');
  for (let i = 0; i < 4; i++) click('[data-action="add-step"]');
  expect(document.querySelectorAll('.timer-list li')).toHaveLength(6);
  expect($('[data-action="add-step"]')).toBeNull();
  for (let i = 0; i < 8; i++) click('[data-action="remove"]');
  expect(document.querySelectorAll('.timer-list li')).toHaveLength(1);
});
test('스톱워치 기록', () => {
  click('[data-value="watch"]'); press(' '); go(12_400); press('Enter');
  expect($('.timer-laps').textContent).toContain('0:12.4');
  press(' '); go(5000);
  expect($('.timer-time').textContent).toBe('0:12.4');
  click('[data-action="watch-reset"]');
  expect($('.timer-time').textContent).toBe('0:00.0');
  expect($('.timer-laps')).toBeNull();
});
test('원 모양을 고르면 기억하고, 1분을 뺄 수 있다', () => {
  click('[data-preset="3"]');
  expect($('.timer-pie')).toBeNull();
  click('[data-value="pie"]');
  expect($('.timer-road')).toBeNull();
  expect(ctx.store.get().tools.timer).toMatchObject({ face: 'pie' });
  click('[data-action="sub"]');
  expect($('.timer-time').textContent).toBe('2:00');
  go(60e3);
  expect($('.timer-pie').style.getPropertyValue('--left')).toBe('0.500');
  expect($<HTMLButtonElement>('[data-action="sub"]').disabled).toBe(true);
});
test('지금 교시 끝까지, 적은 시각까지. 지난번 시간은 그대로 둔다', () => {
  off(); t = new Date(2026, 0, 5, 10, 5).getTime();
  ctx.store.update(s => { s.bellSchedule = [{ label: '2교시', start: '09:50', end: '10:30' }]; });
  off = mount();
  $<HTMLInputElement>('[data-field="until"]').value = '09:00'; click('[data-action="until"]');
  expect(state.timer).toBeNull(); expect($('.timer-until small').textContent).toContain('적어 주세요');
  click('[data-action="until-period"]');
  expect($('.timer-time').textContent).toBe('25:00');
  expect(ctx.store.get().tools.timer).toBeUndefined();
});
test('순서 보관함: 이름 붙여 넣고 꺼내 쓴다', () => {
  click('[data-value="steps"]'); click('[data-action="plans"]');
  $<HTMLInputElement>('[data-field="plan-name"]').value = '아침'; click('[data-action="plan-save"]');
  click('[data-plan="0"]');
  expect($('.dialog')).toBeNull();
  expect(document.querySelectorAll('.timer-list li')).toHaveLength(DEFAULT_PLANS[0].steps.length);
  click('[data-action="plans"]'); click('[data-plan="2"]');
  expect($<HTMLInputElement>('[data-field="name"]').value).toBe('책 읽기');
});
