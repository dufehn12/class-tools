// 활동 안내: 신호등 · 활동 방식 · 목소리 · 할 일 · 남은 시간을 아이들에게 크게 보여 준다
import type { AppContext, FeatureModule } from '../../core/registry';
import { h } from '../../core/dom';
import { readTool, writeTool } from '../../core/tools';
import { renderMulti } from '../../i18n/multi';
import { iconEl } from '../../ui/icons';
import { mascotFor, mascotSvg } from '../../ui/mascots';
import { voicePic } from '../../ui/pics';
import { playSound } from '../../ui/sound';
import { button, openDialog, segmented, soundButton, toolFrame } from '../../ui/tool';
import { fitBox, keepFit, keyBusy } from '../jobs/fit';
import { UI } from '../../i18n/ui';
import { formatRemaining } from '../break/schedule';
import { addMinute, leftOf, startCountdown, togglePause, type Countdown } from '../timer/clock';
import { attach, closeAlert, detach, nowMs, openTimer, state, sync } from '../timer/engine';
import { ALL_DONE, LIGHTS, LOOK_HERE, MAX_TASKS, MODES, NEXT_TITLE, QUICK_NEXT, QUICK_TASKS, TASK_TITLE, TIMES, VOICES, editTasks, nextLight, parseLines, parseSignal, withTranslation, type Light } from './model';
import './signal.css';

const LOOK_COUNT = 5; // '주목' 화면이 세는 수
let ours: Countdown | null = null; // 이 화면에서 시작한 타이머: 끝나면 신호등도 멈춤으로 바꾼다

export function mountSignal(el: HTMLElement, ctx: AppContext, { now = () => new Date() }: { now?: () => Date } = {}): () => void {
  const d = readTool(ctx, 'signal', parseSignal);
  const { root, bar, stage } = toolFrame('signal', 'light', '활동 안내');
  const lights = h('div', { className: 'sg-lights hand' });
  const mode = h('div', { className: 'sg-panel sg-mode hand focal' });
  const voice = h('div', { className: 'sg-panel sg-voice hand' });
  const time = h('div', { className: 'sg-time hand' });
  const todo = h('div', { className: 'sg-todo' });
  const next = h('div', { className: 'sg-next', hidden: true });
  const tasks = h('div', { className: 'sg-tasks hand' }, todo, next);
  stage.append(lights, mode, time, voice, tasks);
  const uncheck = button('다 했어요 지우기', () => change(() => { d.tasks.forEach(x => { x.done = false; }); }), { icon: 'undo', kind: 'quiet', action: 'uncheck' });
  bar.append(uncheck, button('주목', lookHere, { icon: 'hand', action: 'look', title: '주목: 화면 가득 알리기 (A 키)' }),
    button('자주 쓰는 활동', openPresets, { icon: 'star', action: 'presets' }),
    button('할 일 적기', openTasks, { icon: 'pencil', action: 'edit-tasks' }),
    soundButton(ctx));
  el.append(root);

  const save = () => writeTool(ctx, 'signal', d);
  const change = (fn: () => void) => { fn(); save(); draw(); };
  const setLight = (l: Light) => { if (l !== d.light) { change(() => { d.light = l; }); playSound(ctx, 'pop'); } };

  function draw(): void {
    // 다시 그려도 키보드 초점은 같은 버튼에 남는다
    const key = (document.activeElement as HTMLElement | null)?.dataset;
    const back = key?.light ? `[data-light="${key.light}"]` : key?.task ? `[data-task="${key.task}"]`
      : key?.value ? `.${document.activeElement!.closest('.sg-voice') ? 'sg-voice' : 'sg-mode'} [data-value="${key.value}"]` : '';
    const langs = ctx.langs();
    lights.replaceChildren(...LIGHTS.map(l => {
      const on = l.id === d.light;
      const b = h('button', { type: 'button', className: `sg-light ${l.id}${on ? ' on' : ''}`, dataset: { light: l.id }, onclick: () => setLight(l.id) },
        iconEl(l.icon), renderMulti(l.text, on ? langs : []));
      b.setAttribute('aria-pressed', String(on));
      return b;
    }));
    const m = MODES.find(x => x.id === d.mode)!;
    mode.replaceChildren(
      h('div', { className: 'sg-hero' }, iconEl(m.icon), renderMulti(m.text, langs)),
      segmented('활동 방식', MODES.map(x => [x.id, x.short] as const), d.mode, v => change(() => { d.mode = v; })));
    voice.replaceChildren(
      h('div', { className: 'sg-hero' }, voicePic(d.voice), h('b', { className: 'sg-level' }, String(d.voice)), renderMulti(VOICES[d.voice].text, langs)),
      segmented('목소리', VOICES.map((x, i) => [String(i), `${i} ${x.short}`] as const), String(d.voice), v => change(() => { d.voice = Number(v); })));
    drawTasks();
    drawTime(true);
    if (back) root.querySelector<HTMLElement>(back)?.focus();
  }

  function drawTasks(): void {
    const langs = ctx.langs();
    uncheck.hidden = !d.tasks.some(x => x.done);
    next.hidden = !d.next;
    const after = withTranslation(d.next, ctx.store.get().phrases);
    const short = d.tasks.length > 3; // 할 일이 많으면 번역을 한 줄에 나란히
    next.classList.toggle('short', short);
    next.replaceChildren(renderMulti({ ko: `${NEXT_TITLE.ko} ${d.next}`, tr: Object.fromEntries(Object.entries(after.tr).map(([l, text]) => [l, short ? text : `${NEXT_TITLE.tr[l] ?? ''} ${text}`.trim()])) }, langs));
    if (!d.tasks.length) {
      const friend = h('div', { className: 'sg-friend' });
      friend.innerHTML = mascotSvg(mascotFor(ctx.store.get().mascot, now()), {
        pose: d.light === 'ready' ? 'sit' : d.light === 'stop' || d.voice === 0 ? 'quiet' : 'play',
      });
      todo.replaceChildren(friend, renderMulti(TASK_TITLE, langs, 'sg-task-title'),
        h('div', { className: 'sg-none' }, button('할 일 적기', openTasks, { icon: 'pencil', kind: 'primary' })));
      return;
    }
    const all = d.tasks.every(x => x.done);
    const list = h('ol', { className: `sg-list${d.tasks.length > 3 ? ' many' : ''}` }, ...d.tasks.map((x, i) => {
      const b = h('button', { type: 'button', className: `sg-task${x.done ? ' done' : ''}`, dataset: { task: String(i) },
        onclick: () => { change(() => { x.done = !x.done; }); if (x.done) playSound(ctx, 'pop'); } },
        h('span', { className: 'sg-no' }, x.done ? iconEl('check') : String(i + 1)),
        renderMulti(withTranslation(x.text, ctx.store.get().phrases), langs));
      b.setAttribute('aria-pressed', String(x.done));
      b.title = x.done ? '다시 하기로 바꾸기' : '다 했어요';
      return h('li', {}, b);
    }));
    todo.replaceChildren(renderMulti(all ? ALL_DONE : TASK_TITLE, langs, 'sg-task-title'), list);
    fit();
  }
  function fit(): void { const l = tasks.querySelector<HTMLElement>('.sg-list'); if (l) fitBox(l, 1.3, 0.4); }

  // ── 남은 시간: 타이머 도구와 같은 타이머라, 다른 화면으로 가도 이어진다
  let shown = '';
  const startTime = (min: number) => { closeAlert(); state.timer = ours = startCountdown([{ name: '', sec: min * 60 }], nowMs()); sync(); };
  const act = (fn: (c: Countdown, t: number) => void) => () => { if (state.timer) fn(state.timer, nowMs()); sync(); };
  const endTime = () => { state.timer = null; sync(); };
  function drawTime(force = false): void {
    const c = state.timer;
    if (c?.done && c === ours) { ours = null; if (d.light === 'go') return change(() => { d.light = 'stop'; }); }
    const key = !c ? 'none' : c.done ? 'done' : c.left !== null ? 'pause' : 'run';
    if (force || key !== shown) {
      shown = key;
      time.dataset.state = key;
      time.replaceChildren(...(!c ? [h('span', {}, '시간'), ...TIMES.map(m => button(`${m}분`, () => startTime(m), { action: `time-${m}` }))]
        : c.done ? [renderMulti(UI.timeUp, ctx.langs()), button('확인', endTime, { icon: 'check', action: 'time-stop' })]
        : [h('b', { role: 'timer' }), button('', act(togglePause), { icon: key === 'pause' ? 'play' : 'pause', action: 'time-pause', title: key === 'pause' ? '이어서' : '멈춤' }),
          button('1분', act(addMinute), { icon: 'plus', action: 'time-add', title: '1분 더하기' }), button('', endTime, { icon: 'close', action: 'time-stop', title: '시간 끄기' })]));
      fit();
    }
    const b = time.querySelector('b');
    if (!c || c.done || !b) return;
    const left = leftOf(c, nowMs()), text = formatRemaining(left);
    if (b.textContent !== text) b.textContent = text;
    time.classList.toggle('last', left <= 10e3);
  }

  // ── 주목: 화면 가득 알리고 다섯을 센다. 누르거나 Space·Esc로 닫는다
  let lookTimer: ReturnType<typeof setInterval> | undefined;
  let look: HTMLElement | null = null;
  function closeLook(): void { clearInterval(lookTimer); look?.remove(); look = null; }
  function lookHere(): void {
    if (look) return closeLook();
    const count = h('b', { className: 'sg-look-count' }, String(LOOK_COUNT));
    let n = LOOK_COUNT;
    look = h('div', { className: 'sg-look', role: 'alert', title: '누르면 닫혀요', onclick: closeLook }, iconEl('hand'), renderMulti(LOOK_HERE, ctx.langs()), count);
    root.append(look);
    playSound(ctx, 'pop');
    lookTimer = setInterval(() => {
      n--;
      if (n > 0) { count.textContent = String(n); playSound(ctx, 'tick'); }
      else { clearInterval(lookTimer); count.replaceChildren(iconEl('check')); }
    }, 1000);
  }

  function openTasks(): void {
    const area = h('textarea', { rows: MAX_TASKS, value: d.tasks.map(x => x.text).join('\n'), placeholder: '책 24쪽 읽기\n공책에 쓰기', dataset: { field: 'tasks' } });
    const full = h('p', { className: 'hint' }, `한 줄에 하나씩, ${MAX_TASKS}개까지 적어요. 아래 문장은 번역도 함께 보여요.`);
    const chips = h('div', { className: 'sg-chips' }, ...QUICK_TASKS.map(q => h('button', { type: 'button', className: 'btn', dataset: { quick: q.ko }, onclick: () => {
      const lines = parseLines(area.value);
      if (lines.length < MAX_TASKS) area.value = [...lines, q.ko].join('\n');
      else full.textContent = `${MAX_TASKS}개가 다 찼어요. 한 줄을 지우고 넣어 주세요.`;
    } }, q.ko)));
    const after = h('input', { type: 'text', value: d.next, maxLength: 40, placeholder: '예: 책 읽기 (비워 두면 안 보여요)', dataset: { field: 'next' } });
    const afterChips = h('div', { className: 'sg-chips' }, ...QUICK_NEXT.map(q => h('button', { type: 'button', className: 'btn', dataset: { next: q.ko }, onclick: () => { after.value = q.ko; } }, q.ko)));
    const close = openDialog('할 일 적기', full, area, chips, h('label', { className: 'sg-after' }, '다 했으면', after), afterChips,
      h('div', { className: 'actions' }, button('취소', () => close(), { kind: 'quiet' }),
        button('보여 주기', () => { change(() => { d.tasks = editTasks(d.tasks, area.value); d.next = after.value.replace(/\s+/g, ' ').trim(); }); close(); }, { kind: 'primary', icon: 'check', action: 'save-tasks' })));
  }

  function openPresets(): void {
    const name = h('input', { type: 'text', maxLength: 20, placeholder: '예: 국어 모둠 활동', ariaLabel: '새 이름', dataset: { field: 'preset-name' } });
    const list = h('div', { className: 'sg-presets' });
    const drawList = () => list.replaceChildren(...d.presets.map((p, i) => h('div', { className: 'sg-preset' },
      h('button', { type: 'button', className: 'btn', dataset: { preset: String(i) }, onclick: () => {
        change(() => { d.mode = p.mode; d.voice = p.voice; d.light = p.light; d.tasks = p.tasks.map(text => ({ text, done: false })); d.next = p.next; });
        if (p.min) startTime(p.min);
        close();
      } }, iconEl(MODES.find(m => m.id === p.mode)!.icon), h('b', {}, p.name), h('span', {}, `목소리 ${p.voice} · 할 일 ${p.tasks.length}개${p.min ? ` · ${p.min}분` : ''}`)),
      button('', () => { if (confirm(`'${p.name}'을(를) 지울까요?`)) { d.presets.splice(i, 1); save(); drawList(); } }, { icon: 'trash', kind: 'quiet', title: `${p.name} 지우기` }))),
    ...(d.presets.length ? [] : [h('p', { className: 'hint' }, '아직 저장한 활동이 없어요.')]));
    const add = () => {
      const n = name.value.trim();
      if (!n) { name.focus(); return; }
      const p = { name: n, mode: d.mode, voice: d.voice, light: d.light, tasks: d.tasks.map(x => x.text), next: d.next,
        min: state.timer && !state.timer.done ? Math.max(1, Math.round(state.timer.total / 60e3)) : 0 };
      const i = d.presets.findIndex(x => x.name === n);
      if (i >= 0 && !confirm(`'${n}'이(가) 이미 있어요. 지금 화면으로 바꿀까요?`)) return;
      if (i >= 0) d.presets[i] = p; else d.presets.push(p);
      name.value = ''; save(); drawList();
    };
    name.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) add(); };
    drawList();
    const close = openDialog('자주 쓰는 활동', h('p', { className: 'hint' }, '누르면 신호등, 활동 방식, 목소리, 할 일이 한 번에 바뀌고, 시간이 있으면 타이머도 시작해요. 타이머를 켠 채 저장하면 그 시간도 함께 담겨요.'), list,
      h('div', { className: 'row' }, '지금 화면 저장: ', name, button('저장', add, { icon: 'plus', action: 'preset-save' })),
      h('div', { className: 'actions' }, button('닫기', () => close(), { kind: 'quiet' })));
  }

  // Space: 신호등을 다음으로, 0~3: 목소리 단계, A: 주목
  const onKey = (e: KeyboardEvent) => {
    if (look && (e.key === 'Escape' || e.key === ' ')) { e.preventDefault(); return closeLook(); }
    if (keyBusy(e) || e.repeat || document.querySelector('.break-overlay:not(.minimized)')) return;
    if (e.key === ' ') { e.preventDefault(); setLight(nextLight(d.light)); }
    else if (/^[0-3]$/.test(e.key)) change(() => { d.voice = Number(e.key); });
    else if (e.code === 'KeyA') lookHere();
  };
  document.addEventListener('keydown', onKey);
  attach(ctx, now, { slot: 'timer', draw: () => drawTime(), open: openTimer });
  closeAlert();
  sync();
  draw();
  const stopFit = keepFit(fit);
  return () => { stopFit(); closeLook(); detach(); document.removeEventListener('keydown', onKey); document.querySelector('.tool-dialog')?.remove(); root.remove(); };
}

export default { mount: (el, ctx) => mountSignal(el, ctx) } satisfies FeatureModule;
