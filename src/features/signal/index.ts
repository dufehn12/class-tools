// 활동 안내: 신호등 · 활동 방식 · 목소리 · 할 일을 아이들에게 크게 보여 준다
import type { AppContext, FeatureModule } from '../../core/registry';
import { h } from '../../core/dom';
import { readTool, writeTool } from '../../core/tools';
import { renderMulti } from '../../i18n/multi';
import { iconEl } from '../../ui/icons';
import { playSound } from '../../ui/sound';
import { button, openDialog, segmented, soundButton, toolFrame } from '../../ui/tool';
import { fitBox, keepFit, keyBusy } from '../jobs/fit';
import { ALL_DONE, LIGHTS, MAX_TASKS, MODES, QUICK_TASKS, TASK_TITLE, VOICES, editTasks, nextLight, parseLines, parseSignal, withTranslation, type Light } from './model';
import './signal.css';

export function mountSignal(el: HTMLElement, ctx: AppContext): () => void {
  const d = readTool(ctx, 'signal', parseSignal);
  const { root, bar, stage } = toolFrame('signal', 'light', '활동 안내');
  const lights = h('div', { className: 'sg-lights hand' });
  const mode = h('div', { className: 'sg-panel sg-mode hand' });
  const voice = h('div', { className: 'sg-panel sg-voice hand' });
  const tasks = h('div', { className: 'sg-tasks hand' });
  stage.append(lights, mode, voice, tasks);
  const uncheck = button('다 했어요 지우기', () => change(() => { d.tasks.forEach(x => { x.done = false; }); }), { icon: 'undo', kind: 'quiet', action: 'uncheck' });
  bar.append(uncheck,
    button('자주 쓰는 활동', openPresets, { icon: 'star', kind: 'primary', action: 'presets' }),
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
      h('div', { className: 'sg-hero' }, h('b', { className: 'sg-level' }, String(d.voice)), renderMulti(VOICES[d.voice].text, langs)),
      segmented('목소리', VOICES.map((x, i) => [String(i), `${i} ${x.short}`] as const), String(d.voice), v => change(() => { d.voice = Number(v); })));
    drawTasks();
    if (back) root.querySelector<HTMLElement>(back)?.focus();
  }

  function drawTasks(): void {
    const langs = ctx.langs();
    uncheck.hidden = !d.tasks.some(x => x.done);
    if (!d.tasks.length) {
      tasks.replaceChildren(renderMulti(TASK_TITLE, langs, 'sg-task-title'),
        h('div', { className: 'sg-none' }, button('할 일 적기', openTasks, { icon: 'pencil', kind: 'primary' })));
      return;
    }
    const all = d.tasks.every(x => x.done);
    const list = h('ol', { className: 'sg-list' }, ...d.tasks.map((x, i) => {
      const b = h('button', { type: 'button', className: `sg-task${x.done ? ' done' : ''}`, dataset: { task: String(i) },
        onclick: () => { change(() => { x.done = !x.done; }); if (x.done) playSound(ctx, 'pop'); } },
        h('span', { className: 'sg-no' }, x.done ? iconEl('check') : String(i + 1)),
        renderMulti(withTranslation(x.text, ctx.store.get().phrases), langs));
      b.setAttribute('aria-pressed', String(x.done));
      b.title = x.done ? '다시 하기로 바꾸기' : '다 했어요';
      return h('li', {}, b);
    }));
    tasks.replaceChildren(renderMulti(all ? ALL_DONE : TASK_TITLE, langs, 'sg-task-title'), list);
    fit();
  }
  function fit(): void { const l = tasks.querySelector<HTMLElement>('.sg-list'); if (l) fitBox(l, 1.3); }

  function openTasks(): void {
    const area = h('textarea', { rows: MAX_TASKS, value: d.tasks.map(x => x.text).join('\n'), placeholder: '책 24쪽 읽기\n공책에 쓰기', dataset: { field: 'tasks' } });
    const full = h('p', { className: 'hint' }, `한 줄에 하나씩, ${MAX_TASKS}개까지 적어요. 아래 문장은 번역도 함께 보여요.`);
    const chips = h('div', { className: 'sg-chips' }, ...QUICK_TASKS.map(q => h('button', { type: 'button', className: 'btn', dataset: { quick: q.ko }, onclick: () => {
      const lines = parseLines(area.value);
      if (lines.length < MAX_TASKS) area.value = [...lines, q.ko].join('\n');
      else full.textContent = `${MAX_TASKS}개가 다 찼어요. 한 줄을 지우고 넣어 주세요.`;
    } }, q.ko)));
    const close = openDialog('할 일 적기', full, area, chips,
      h('div', { className: 'actions' }, button('취소', () => close(), { kind: 'quiet' }),
        button('보여 주기', () => { change(() => { d.tasks = editTasks(d.tasks, area.value); }); close(); }, { kind: 'primary', icon: 'check', action: 'save-tasks' })));
  }

  function openPresets(): void {
    const name = h('input', { type: 'text', maxLength: 20, placeholder: '예: 국어 모둠 활동', ariaLabel: '새 이름', dataset: { field: 'preset-name' } });
    const list = h('div', { className: 'sg-presets' });
    const drawList = () => list.replaceChildren(...d.presets.map((p, i) => h('div', { className: 'sg-preset' },
      h('button', { type: 'button', className: 'btn', dataset: { preset: String(i) }, onclick: () => {
        change(() => { d.mode = p.mode; d.voice = p.voice; d.light = p.light; d.tasks = p.tasks.map(text => ({ text, done: false })); });
        close();
      } }, iconEl(MODES.find(m => m.id === p.mode)!.icon), h('b', {}, p.name), h('span', {}, `목소리 ${p.voice} · 할 일 ${p.tasks.length}개`)),
      button('', () => { if (confirm(`'${p.name}'을(를) 지울까요?`)) { d.presets.splice(i, 1); save(); drawList(); } }, { icon: 'trash', kind: 'quiet', title: `${p.name} 지우기` }))),
    ...(d.presets.length ? [] : [h('p', { className: 'hint' }, '아직 저장한 활동이 없어요.')]));
    const add = () => {
      const n = name.value.trim();
      if (!n) { name.focus(); return; }
      const p = { name: n, mode: d.mode, voice: d.voice, light: d.light, tasks: d.tasks.map(x => x.text) };
      const i = d.presets.findIndex(x => x.name === n);
      if (i >= 0 && !confirm(`'${n}'이(가) 이미 있어요. 지금 화면으로 바꿀까요?`)) return;
      if (i >= 0) d.presets[i] = p; else d.presets.push(p);
      name.value = ''; save(); drawList();
    };
    name.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) add(); };
    drawList();
    const close = openDialog('자주 쓰는 활동', h('p', { className: 'hint' }, '누르면 신호등, 활동 방식, 목소리, 할 일이 한 번에 바뀌어요.'), list,
      h('div', { className: 'row' }, '지금 화면 저장: ', name, button('저장', add, { icon: 'plus', action: 'preset-save' })),
      h('div', { className: 'actions' }, button('닫기', () => close(), { kind: 'quiet' })));
  }

  // Space: 신호등을 다음으로, 0~3: 목소리 단계
  const onKey = (e: KeyboardEvent) => {
    if (keyBusy(e) || e.repeat) return;
    if (e.key === ' ') { e.preventDefault(); setLight(nextLight(d.light)); }
    else if (/^[0-3]$/.test(e.key)) change(() => { d.voice = Number(e.key); });
  };
  document.addEventListener('keydown', onKey);
  draw();
  const stopFit = keepFit(fit);
  return () => { stopFit(); document.removeEventListener('keydown', onKey); document.querySelector('.tool-dialog')?.remove(); root.remove(); };
}

export default { mount: (el, ctx) => mountSignal(el, ctx) } satisfies FeatureModule;
