// 타이머 화면: 타이머 / 스톱워치 / 활동 순서. 시간은 engine.ts가 화면을 나가도 이어 간다
import type { AppContext, FeatureModule } from '../../core/registry';
import { h } from '../../core/dom';
import { UI } from '../../i18n/ui';
import { fillTemplate, renderMulti } from '../../i18n/multi';
import { readTool, writeTool } from '../../core/tools';
import { button, segmented, soundButton, toolFrame } from '../../ui/tool';
import { iconEl } from '../../ui/icons';
import { mascotFor, mascotSvg } from '../../ui/mascots';
import { playSound } from '../../ui/sound';
import { formatRemaining } from '../break/schedule';
import { addMinute, clockText, formatWatch, lastMinute, leftOf, lengthText, MAX_SEC, MAX_STEPS, nextStep, parseTimer, roadPos, startCountdown, togglePause, toggleWatch, watchMs, type Countdown } from './clock';
import { attach, closeAlert, detach, nowMs, state, sync, type Slot } from './engine';
import './timer.css';

const PRESETS = [1, 3, 5, 10, 15];

export function mountTimer(el: HTMLElement, ctx: AppContext, deps: { now?: () => Date } = {}): () => void {
  const { root, bar, stage } = toolFrame('timer', 'timer', '타이머');
  const saved = readTool(ctx, 'timer', parseTimer);
  const save = () => writeTool(ctx, 'timer', saved);
  let dirty = false; // 활동 순서를 고치는 중
  let shown = ''; // 지금 그려진 화면의 모양. 달라질 때만 새로 그리고, 평소에는 숫자만 바꾼다
  let paint: () => void = () => {};
  let lastTick = -1;

  const screen = { slot: 'timer' as Slot, draw, open(slot: Slot) { screen.slot = slot; closeAlert(); shown = ''; sync(); } };
  screen.slot = attach(ctx, deps.now ?? (() => new Date()), screen) ?? 'timer';
  closeAlert();
  el.append(root);

  function draw() {
    const { slot } = screen;
    const c = slot === 'watch' ? null : state[slot];
    const key = slot === 'watch' ? `watch ${state.watch ? state.watch.since !== null : 'new'} ${state.watch?.laps.length ?? 0}`
      : c ? `${slot} ${c.done ? 'done' : c.left !== null ? 'pause' : 'run'} ${c.index}` : `${slot} idle`;
    if (key !== shown) {
      shown = key;
      lastTick = -1;
      bar.replaceChildren(segmented('방식', [['timer', '타이머'], ['steps', '활동 순서'], ['watch', '스톱워치']] as const, slot, v => screen.open(v)), soundButton(ctx));
      paint = () => {};
      stage.replaceChildren(slot === 'watch' ? watchView() : !c ? (slot === 'timer' ? pickView() : stepsView()) : c.done ? doneView(c, slot) : runView(c, slot));
    }
    paint();
  }

  // ── 타이머 고르기: 누르면 바로 시작
  const startTimer = (sec: number) => { saved.last = sec; save(); state.timer = startCountdown([{ name: '', sec }], nowMs()); sync(); };
  function pickView(): HTMLElement {
    const min = h('input', { type: 'number', min: '0', max: '180', ariaLabel: '분', value: String(Math.floor(saved.last / 60)), dataset: { field: 'min' } });
    const sec = h('input', { type: 'number', min: '0', max: '59', ariaLabel: '초', value: String(saved.last % 60), dataset: { field: 'sec' } });
    const go = () => {
      const total = Math.min(MAX_SEC, Math.floor((Number(min.value) || 0) * 60 + (Number(sec.value) || 0)));
      if (total < 1) return min.focus();
      startTimer(total);
    };
    const onEnter = (e: KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); go(); } };
    min.onkeydown = sec.onkeydown = onEnter;
    return h('div', { className: 'timer-pick' },
      h('button', { type: 'button', className: 'timer-again hand focal', dataset: { action: 'last' }, onclick: () => startTimer(saved.last) },
        h('span', {}, '지난번처럼'), h('b', {}, lengthText(saved.last)), h('span', { className: 'timer-go' }, iconEl('play'), '바로 시작'), h('small', {}, 'Space')),
      h('div', { className: 'timer-presets' }, ...PRESETS.map(m =>
        h('button', { type: 'button', className: 'timer-preset hand', dataset: { preset: String(m) }, onclick: () => startTimer(m * 60) }, h('b', {}, String(m)), '분')),
      h('div', { className: 'timer-custom hand' }, h('span', {}, '직접'), h('label', {}, min, '분'), h('label', {}, sec, '초'),
        button('시작', go, { icon: 'play', action: 'custom' }))));
  }

  // ── 가는 중: 아주 큰 숫자 + 캐릭터가 도착까지 걸어가는 길. 남은 길이 남은 시간이다
  function runView(c: Countdown, slot: 'timer' | 'steps'): HTMLElement {
    const road = h('div', { className: 'timer-road' });
    road.setAttribute('aria-hidden', 'true');
    road.innerHTML = `<div class="road-line"><i></i></div><div class="road-walker"><div>${mascotSvg(mascotFor(ctx.store.get().mascot, new Date(nowMs())), { cls: 'road-mascot' })}</div></div>`;
    const walker = road.querySelector<HTMLElement>('.road-walker > div')!;
    walker.onanimationend = () => walker.classList.remove('walking');
    let at = -1;
    const time = h('div', { className: 'timer-time', role: 'timer' });
    const note = h('div', { className: 'timer-note' });
    const paused = c.left !== null;
    const next = c.steps[c.index + 1];
    const langs = ctx.langs();
    if (paused) note.append(renderMulti(UI.paused, langs));
    else if (next) note.append(renderMulti(UI.nextStep, langs), h('b', { className: 'timer-next' }, `${next.name} ${lengthText(next.sec)}`));
    else {
      const { ko, short } = clockText(c.endAt);
      note.append(renderMulti(fillTemplate(UI.endsAt, { time: { ko, tr: { ru: short, vi: short } } }), langs));
    }
    const minute = renderMulti(UI.minuteLeft, langs, 'timer-soon');
    const soon = renderMulti(UI.almostDone, langs, 'timer-soon');
    const act = (fn: (c: Countdown, t: number) => void) => () => { fn(c, nowMs()); shown = ''; sync(); };
    const view = h('div', { className: `timer-run ${slot}` },
      slot === 'steps' ? h('ol', { className: 'timer-strip' }, ...c.steps.map((s, i) => {
        const li = h('li', { className: i < c.index ? 'past' : i === c.index ? 'cur' : '' }, i < c.index ? iconEl('check') : h('i', {}, String(i + 1)), h('span', {}, s.name));
        if (i === c.index) li.setAttribute('aria-current', 'step');
        return li;
      })) : '',
      h('div', { className: 'timer-main' },
        h('div', { className: 'timer-now' }, slot === 'steps' ? h('div', { className: c.steps[c.index].name.length > 6 ? 'timer-step long' : 'timer-step' }, c.steps[c.index].name) : '', time),
        note, minute, soon,
        h('div', { className: 'timer-controls' },
          button(paused ? '이어서' : '멈춤', act(togglePause), { icon: paused ? 'play' : 'pause', kind: 'primary', action: 'pause' }),
          button('1분', act(addMinute), { icon: 'plus', action: 'add', title: '1분 더하기' }),
          next ? button('다음 활동', act(nextStep), { action: 'next' }) : '',
          button('다시', () => restart(c, slot), { icon: 'undo', action: 'restart' }),
          button('끝내기', () => { state[slot] = null; sync(); }, { icon: 'close', action: 'stop' }))),
      road);
    paint = () => {
      const left = leftOf(c, nowMs());
      const text = formatRemaining(left);
      if (time.textContent !== text) time.textContent = text;
      time.classList.toggle('long', text.length > 5);
      const pos = roadPos(c, nowMs());
      if (pos !== at) {
        road.style.setProperty('--at', String(pos));
        if (at >= 0) walker.classList.add('walking');
        at = pos;
      }
      const last = left <= 10e3 && !paused;
      const lastMin = lastMinute(c, nowMs());
      view.classList.toggle('minute', lastMin);
      view.classList.toggle('last', last);
      soon.hidden = !last;
      minute.hidden = last || paused || !!next || !lastMin; // 다음 활동이 있으면 그 안내를 남긴다
      note.hidden = last || !minute.hidden;
      const s = Math.ceil(left / 1000);
      if (last && s <= 5 && s > 0 && s !== lastTick) { lastTick = s; playSound(ctx, 'tick'); }
    };
    return view;
  }
  const restart = (c: Countdown, slot: 'timer' | 'steps') => { state[slot] = startCountdown(c.steps, nowMs()); shown = ''; sync(); };

  function doneView(c: Countdown, slot: 'timer' | 'steps'): HTMLElement {
    const art = document.createElement('template');
    art.innerHTML = mascotSvg(mascotFor(ctx.store.get().mascot, new Date(nowMs())), { cls: 'timer-mascot' });
    return h('div', { className: 'timer-done hand', role: 'alert' }, art.content, renderMulti(UI.timeUp, ctx.langs()),
      h('div', { className: 'timer-controls' },
        button('확인', () => { state[slot] = null; sync(); }, { icon: 'check', kind: 'primary', action: 'stop' }),
        button('1분 더', () => { addMinute(c, nowMs()); sync(); }, { icon: 'plus', action: 'add' }),
        button('다시', () => restart(c, slot), { icon: 'undo', action: 'restart' })));
  }

  // ── 활동 순서 적기
  const saveSteps = () => { if (dirty) { dirty = false; save(); } };
  const startSteps = () => {
    dirty = false;
    save();
    state.steps = startCountdown(saved.steps.map((s, i) => ({ name: s.name.trim() || `${i + 1}번째 활동`, sec: s.sec })), nowMs());
    sync();
  };
  function stepsView(): HTMLElement {
    const edit = (fn: () => void) => () => { fn(); dirty = false; save(); shown = ''; draw(); };
    const total = h('b', { className: 'timer-total' });
    const drawTotal = () => { total.textContent = lengthText(saved.steps.reduce((a, s) => a + s.sec, 0)); };
    drawTotal();
    const rows = saved.steps.map((s, i) => h('li', {},
      h('i', {}, String(i + 1)),
      h('input', { type: 'text', value: s.name, maxLength: 20, placeholder: '할 일', ariaLabel: `${i + 1}번째 할 일`, dataset: { field: 'name' },
        oninput: e => { s.name = (e.target as HTMLInputElement).value; dirty = true; }, onchange: saveSteps }),
      h('label', {}, h('input', { type: 'number', min: '0.5', max: '90', step: '0.5', value: String(s.sec / 60), ariaLabel: `${i + 1}번째 시간`, dataset: { field: 'step-min' },
        oninput: e => { const v = Number((e.target as HTMLInputElement).value); if (v > 0) { s.sec = Math.max(1, Math.min(90 * 60, Math.round(v * 60))); dirty = true; drawTotal(); } },
        onchange: e => { (e.target as HTMLInputElement).value = String(s.sec / 60); saveSteps(); } }), '분'),
      Object.assign(button('', edit(() => { saved.steps.splice(i - 1, 0, ...saved.steps.splice(i, 1)); }), { icon: 'fold', kind: 'quiet', title: '위로', action: 'up' }), { disabled: i === 0 }),
      Object.assign(button('', edit(() => { saved.steps.splice(i, 1); }), { icon: 'trash', kind: 'quiet', title: '이 활동 빼기', action: 'remove' }), { disabled: saved.steps.length === 1 })));
    return h('div', { className: 'timer-plan' },
      h('div', { className: 'timer-list hand' }, h('ol', {}, ...rows),
        saved.steps.length < MAX_STEPS ? button('활동 더하기', edit(() => { saved.steps.push({ name: '', sec: 300 }); }), { icon: 'plus', action: 'add-step' }) : ''),
      h('button', { type: 'button', className: 'timer-again hand focal', dataset: { action: 'start-steps' }, onclick: startSteps },
        h('span', {}, '모두'), total, h('span', { className: 'timer-go' }, iconEl('play'), '차례로 시작'), h('small', {}, 'Space')));
  }

  // ── 스톱워치
  const toggle = () => { state.watch ??= { base: 0, since: null, laps: [] }; toggleWatch(state.watch, nowMs()); sync(); };
  const lap = () => { if (state.watch && state.watch.since !== null) { state.watch.laps.push(watchMs(state.watch, nowMs())); sync(); } };
  function watchView(): HTMLElement {
    const w = state.watch;
    const running = !!w && w.since !== null;
    const time = h('div', { className: 'timer-time', role: 'timer' });
    paint = () => { const t = formatWatch(state.watch ? watchMs(state.watch, nowMs()) : 0); if (time.textContent !== t) time.textContent = t; };
    const laps = (w?.laps ?? []).map((ms, i, all) => h('li', {}, h('span', {}, `${i + 1}번째`), h('b', {}, formatWatch(ms)), h('small', {}, `+${formatWatch(ms - (all[i - 1] ?? 0))}`))).slice(-6).reverse();
    return h('div', { className: laps.length ? 'timer-watch with-laps' : 'timer-watch' },
      h('div', { className: 'timer-watch-main hand focal' }, time,
        h('div', { className: 'timer-controls' },
          button(running ? '멈춤' : w ? '이어서' : '시작', toggle, { icon: running ? 'pause' : 'play', kind: 'primary', action: 'watch' }),
          running ? button('기록', lap, { icon: 'pencil', action: 'lap', title: '지금 시간 기록 (Enter)' }) : '',
          w && !running ? button('0으로', () => { state.watch = null; sync(); }, { icon: 'undo', action: 'watch-reset' }) : '')),
      laps.length ? h('ol', { className: 'timer-laps hand' }, ...laps) : '');
  }

  // Space: 가장 자주 하는 동작 하나
  const onKey = (e: KeyboardEvent) => {
    if ((e.key !== ' ' && e.key !== 'Enter') || e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
    if ((e.target as Element | null)?.closest?.('input, textarea, select, button, a') || document.querySelector('.dialog-backdrop, .break-overlay:not(.minimized)')) return;
    const { slot } = screen;
    if (e.key === 'Enter') { if (slot === 'watch') lap(); return; }
    e.preventDefault();
    if (slot === 'watch') return toggle();
    const c = state[slot];
    if (!c) return slot === 'timer' ? startTimer(saved.last) : startSteps();
    if (c.done) state[slot] = null; else togglePause(c, nowMs());
    sync();
  };
  // 마우스로 누른 버튼에 초점이 남으면 Space가 그 버튼을 또 누른다
  const onClick = (e: MouseEvent) => { if (e.detail && document.activeElement instanceof HTMLButtonElement) document.activeElement.blur(); };
  document.addEventListener('keydown', onKey);
  root.addEventListener('click', onClick);
  sync();

  return () => {
    document.removeEventListener('keydown', onKey);
    saveSteps();
    detach();
    root.remove();
  };
}

export default { mount: (el, ctx) => mountTimer(el, ctx) } satisfies FeatureModule;
