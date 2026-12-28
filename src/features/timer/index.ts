// 타이머 화면: 타이머 / 스톱워치 / 활동 순서. 시간은 engine.ts가 화면을 나가도 이어 간다
import type { AppContext, FeatureModule } from '../../core/registry';
import { h } from '../../core/dom';
import { UI } from '../../i18n/ui';
import { fillTemplate, renderMulti } from '../../i18n/multi';
import { readTool, writeTool } from '../../core/tools';
import { button, openDialog, segmented, soundButton, toolFrame } from '../../ui/tool';
import { iconEl } from '../../ui/icons';
import { mascotFor, mascotSvg } from '../../ui/mascots';
import { playSound } from '../../ui/sound';
import { formatRemaining } from '../break/schedule';
import { withTranslation } from '../signal/model';
import { addMinute, canSubtract, clockText, formatWatch, lastMinute, leftOf, lengthText, MAX_PLANS, MAX_SEC, MAX_STEPS, nextStep, parseTimer, periodNow, pieLeft, pieTicks, roadPos, secUntil, startCountdown, subMinute, togglePause, toggleWatch, watchMs, type Countdown, type Face } from './clock';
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
  let closePlans = () => {};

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
      const face = c && !c.done ? [segmented('모양', [['road', '길'], ['pie', '원']] as const, saved.face, (v: Face) => { saved.face = v; save(); shown = ''; draw(); })] : [];
      const plans = slot === 'steps' && !c ? [button('순서 보관함', openPlans, { icon: 'star', action: 'plans' })] : [];
      bar.replaceChildren(...plans, ...face, segmented('방식', [['timer', '타이머'], ['steps', '활동 순서'], ['watch', '스톱워치']] as const, slot, v => screen.open(v)), soundButton(ctx));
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
        button('시작', go, { icon: 'play', action: 'custom' })), untilRow()));
  }
  // 시계에 맞춰 끝내기: 지금 교시가 끝날 때까지 한 번에, 또는 시각을 적어서
  function untilRow(): HTMLElement {
    const time = h('input', { type: 'time', ariaLabel: '끝나는 시각', dataset: { field: 'until' } });
    const say = h('small', {});
    say.setAttribute('role', 'status');
    const until = (hm: string) => {
      const sec = secUntil(hm, nowMs());
      if (sec === null) { say.textContent = hm ? '지금부터 3시간 안으로 적어 주세요' : '시각을 적어 주세요'; return time.focus(); }
      state.timer = startCountdown([{ name: '', sec }], nowMs()); // '지난번처럼'은 바꾸지 않는다
      sync();
    };
    time.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); until(time.value); } };
    const p = periodNow(ctx.store.get().bellSchedule, nowMs());
    return h('div', { className: 'timer-until hand' },
      p ? button(`${p.label} 끝(${p.end})까지`, () => until(p.end), { icon: 'school', action: 'until-period' }) : '',
      h('label', {}, time, '까지'), button('시작', () => until(time.value), { icon: 'play', action: 'until' }), say);
  }

  // ── 가는 중: 아주 큰 숫자 + 캐릭터가 도착까지 걸어가는 길. 남은 길이 남은 시간이다
  function runView(c: Countdown, slot: 'timer' | 'steps'): HTMLElement {
    const road = h('div', { className: 'timer-road' });
    road.setAttribute('aria-hidden', 'true');
    road.innerHTML = `<div class="road-line"><i></i></div><div class="road-walker"><div>${mascotSvg(mascotFor(ctx.store.get().mascot, new Date(nowMs())), { cls: 'road-mascot' })}</div></div>`;
    const walker = road.querySelector<HTMLElement>('.road-walker > div')!;
    walker.onanimationend = () => walker.classList.remove('walking');
    let at = -1;
    const pie = h('div', { className: 'timer-pie' }, h('i'));
    pie.setAttribute('aria-hidden', 'true');
    const isPie = saved.face === 'pie';
    const name = c.steps[c.index].name;
    const nameTr = slot === 'steps' ? renderMulti(withTranslation(name, ctx.store.get().phrases), ctx.langs(), 'timer-step-tr') : null;
    nameTr?.querySelector('.ko')?.remove(); // 한국어는 옆의 큰 글자로 이미 있다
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
    const minusBtn = button('1분', act(subMinute), { icon: 'minus', action: 'sub', title: '1분 빼기' });
    const view = h('div', { className: `timer-run ${slot}${isPie ? ' with-pie' : ''}` },
      slot === 'steps' ? h('ol', { className: 'timer-strip' }, ...c.steps.map((s, i) => {
        const li = h('li', { className: i < c.index ? 'past' : i === c.index ? 'cur' : '' }, i < c.index ? iconEl('check') : h('i', {}, String(i + 1)), h('span', {}, s.name));
        if (i === c.index) li.setAttribute('aria-current', 'step');
        return li;
      })) : '',
      h('div', { className: 'timer-main' },
        h('div', { className: 'timer-now' }, isPie ? pie : '', slot === 'steps' ? h('div', { className: 'timer-step-box' }, h('div', { className: name.length > 6 ? 'timer-step long' : 'timer-step' }, name), nameTr!) : '', time),
        note, minute, soon,
        h('div', { className: 'timer-controls' },
          button(paused ? '이어서' : '멈춤', act(togglePause), { icon: paused ? 'play' : 'pause', kind: 'primary', action: 'pause' }),
          button('1분', act(addMinute), { icon: 'plus', action: 'add', title: '1분 더하기' }),
          minusBtn,
          next ? button('다음 활동', act(nextStep), { action: 'next' }) : '',
          button('다시', () => restart(c, slot), { icon: 'undo', action: 'restart' }),
          button('끝내기', () => { state[slot] = null; sync(); }, { icon: 'close', action: 'stop' }))),
      isPie ? '' : road);
    paint = () => {
      const left = leftOf(c, nowMs());
      minusBtn.disabled = !canSubtract(c, nowMs());
      if (isPie) {
        const part = pieLeft(c, nowMs()).toFixed(3);
        if (pie.style.getPropertyValue('--left') !== part) pie.style.setProperty('--left', part);
        pie.style.setProperty('--ticks', String(pieTicks(c.total)));
      }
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

  // 자주 쓰는 순서를 이름 붙여 넣어 두고 꺼내 쓴다
  function openPlans(): void {
    saveSteps();
    const name = h('input', { type: 'text', maxLength: 20, placeholder: '예: 국어 모둠 활동', ariaLabel: '새 이름', dataset: { field: 'plan-name' } });
    const list = h('div', { className: 'timer-plans' });
    const note = h('p', { className: 'hint' }, '누르면 그 순서로 바뀌어요. 시작은 따로 눌러요.');
    const drawList = () => list.replaceChildren(...saved.plans.map((p, i) => h('div', {},
      h('button', { type: 'button', className: 'btn', dataset: { plan: String(i) }, onclick: () => { saved.steps = structuredClone(p.steps); save(); closePlans(); shown = ''; draw(); } },
        h('b', {}, p.name), h('span', {}, `${p.steps.length}가지 · ${lengthText(p.steps.reduce((a, s) => a + s.sec, 0))}`)),
      button('', () => { if (confirm(`'${p.name}'을(를) 지울까요?`)) { saved.plans.splice(i, 1); save(); drawList(); } }, { icon: 'trash', kind: 'quiet', title: `${p.name} 지우기` }))),
    ...(saved.plans.length ? [] : [h('p', { className: 'hint' }, '아직 넣어 둔 순서가 없어요.')]));
    const add = () => {
      const n = name.value.trim();
      if (!n) return name.focus();
      const i = saved.plans.findIndex(p => p.name === n);
      if (i < 0 && saved.plans.length >= MAX_PLANS) { note.textContent = `${MAX_PLANS}개가 다 찼어요. 하나를 지우고 넣어 주세요.`; return; }
      if (i >= 0 && !confirm(`'${n}'이(가) 이미 있어요. 지금 순서로 바꿀까요?`)) return;
      const plan = { name: n, steps: structuredClone(saved.steps) };
      if (i >= 0) saved.plans[i] = plan; else saved.plans.push(plan);
      name.value = ''; save(); drawList();
    };
    name.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) add(); };
    drawList();
    closePlans = openDialog('순서 보관함', note, list,
      h('div', { className: 'row' }, '지금 순서 넣기: ', name, button('저장', add, { icon: 'plus', action: 'plan-save' })),
      h('div', { className: 'actions' }, button('닫기', () => closePlans(), { kind: 'quiet' })));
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
    closePlans();
    detach();
    root.remove();
  };
}

export default { mount: (el, ctx) => mountTimer(el, ctx) } satisfies FeatureModule;
