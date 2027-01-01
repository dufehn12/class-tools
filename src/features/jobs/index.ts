import '../../ui/classroom.css';
// 1인 1역: 역할을 나누고, 누를 때만 다음 차례로 돌린다. '오늘 확인'에서는 이름을 눌러 다 한 일을 표시한다
import type { AppContext, FeatureModule } from '../../core/registry';
import { h } from '../../core/dom';
import { isAway, labelOf, type Rnd } from '../../core/roster';
import { readTool, writeTool } from '../../core/tools';
import { renderMulti } from '../../i18n/multi';
import { iconEl } from '../../ui/icons';
import { playSound } from '../../ui/sound';
import { button, openDialog, rosterEmpty, segmented, toolFrame } from '../../ui/tool';
import { fitBox, keepFit, keyBusy } from './fit';
import { ALL_DONE, DUE, EVERY, JOB_NAMES, MAX_JOBS, MAX_NEED, REST, allDone, assignAll, at, cleanName, coverAway, duties, evenNeeds, freshDay, isAssigned, isDue, jobText, newJob, parseJobs, rotate, swap, tidy, uncovered, type Job, type Spot } from './model';
import './jobs.css';

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const same = (a: Spot | null, b: Spot) => !!a && a.job === b.job && a.i === b.i;

export function mountJobs(el: HTMLElement, ctx: AppContext, o: { now?: () => Date; rnd?: Rnd } = {}): () => void {
  const now = o.now ?? (() => new Date());
  const { root, bar, stage } = toolFrame('jobs', 'broom', '1인 1역', ctx);
  let d = readTool(ctx, 'jobs', raw => parseJobs(raw, ctx.store.get().roster.length));
  let checking = false; // 오늘 확인 중
  let stopPrint = () => {};
  let picked: Spot | null = null;
  let past: string[] = []; // 되돌리기용 (이 화면에 있는 동안만)
  el.append(root);

  const change = (fn: () => void) => {
    past = [...past.slice(-19), JSON.stringify(d)];
    fn();
    tidy(d, ctx.store.get().roster);
    writeTool(ctx, 'jobs', d);
    picked = null;
    draw();
  };
  const undo = () => {
    const last = past.pop();
    if (!last) return;
    d = parseJobs(JSON.parse(last));
    tidy(d, ctx.store.get().roster);
    writeTool(ctx, 'jobs', d);
    picked = null;
    draw();
  };
  const setBig = (on: boolean) => { root.classList.toggle('big', on); picked = null; draw(); };

  const awayIds = () => ctx.store.get().roster.filter(x => isAway(x, iso(now()))).map(x => x.id);

  function check(id: string): void {
    if (!duties(d, awayIds()).includes(id)) return;
    const on = d.today.done.includes(id);
    change(() => { d.today.done = on ? d.today.done.filter(x => x !== id) : [...d.today.done, id]; });
    if (!on) playSound(ctx, allDone(d, awayIds()) ? 'done' : 'pop');
  }

  function tap(s: Spot): void {
    if (checking) { if (s.job !== null) check(at(d, s)); return; }
    if (!picked) { if (!at(d, s)) return; picked = s; draw(); }
    else if (same(picked, s)) { picked = null; draw(); }
    else { const from = picked; change(() => swap(d, from, s)); }
  }

  function chip(s: Spot): HTMLElement {
    const { roster } = ctx.store.get();
    const st = roster.find(x => x.id === at(d, s));
    const away = !!st && isAway(st, iso(now()));
    const b = h('button', { type: 'button', className: `jb-who${st ? '' : ' empty'}${away ? ' away' : ''}${same(picked, s) ? ' picked' : ''}`,
      dataset: { spot: `${s.job ?? 'rest'}:${s.i}` }, onclick: () => tap(s) }, st ? labelOf(st) : '빈 자리');
    if (st && d.pinned.includes(st.id)) b.append(iconEl('lock'));
    if (away) b.append(h('span', { className: 'jb-away' }, '결석'));
    const sub = away && s.job !== null ? roster.find(x => x.id === d.today.cover[st!.id]) : undefined;
    if (sub) { b.classList.add('covered'); b.append(h('span', { className: 'jb-sub' }, `대신 ${labelOf(sub)}`)); }
    const done = !!st && s.job !== null && (!away || !!sub) && d.today.done.includes(st.id);
    if (done) { b.classList.add('done'); b.append(iconEl('check')); }
    b.setAttribute('aria-pressed', String(checking ? done : same(picked, s)));
    return b;
  }

  function jobCard(j: Job, i: number): HTMLElement {
    const head = h('div', { className: 'jb-name' }, renderMulti(jobText(j.name), ctx.langs()));
    if (j.locked) { const l = iconEl('lock'); l.setAttribute('class', 'icon jb-lock'); head.append(l); }
    return h('div', { className: `jb-card hand c${i % 4}`, dataset: { job: j.id } }, head,
      h('div', { className: 'jb-people' }, ...j.who.map((_, k) => chip({ job: j.id, i: k }))));
  }

  function draw(): void {
    const focus = (document.activeElement as HTMLElement | null)?.dataset;
    const back = focus?.spot ? `[data-spot="${focus.spot}"]` : focus?.action ? `[data-action="${focus.action}"]` : '';
    const { roster } = ctx.store.get();
    if (!roster.length) {
      bar.replaceChildren();
      stage.replaceChildren(rosterEmpty(ctx, () => { d = readTool(ctx, 'jobs', raw => parseJobs(raw, ctx.store.get().roster.length)); draw(); }));
      return;
    }
    tidy(d, roster);
    const day = iso(now()), away = awayIds();
    freshDay(d, day);
    if (!isAssigned(d)) checking = false;
    const on = isAssigned(d), big = root.classList.contains('big');
    const undoBtn = button('', undo, { icon: 'undo', kind: 'quiet', action: 'undo', title: '되돌리기' });
    undoBtn.disabled = !past.length;
    const checkBtn = button(checking ? '확인 끝내기' : '오늘 확인', () => { checking = !checking; picked = null; draw(); }, { icon: 'check', kind: checking ? 'primary' : undefined, action: 'check' });
    const icon = (label: string, run: () => void, i: string, action: string) => button(label, run, { icon: i, action });
    // 새로 나누거나 돌리면 오늘 확인도 처음부터
    const deal = (fn: () => void) => () => change(() => { fn(); d.since = day; d.today = { day, done: [], cover: {} }; });
    const big1 = button('', () => setBig(true), { icon: 'search', action: 'big', title: '크게 보기' });
    const assign = button('역할 나누기', deal(() => assignAll(d, o.rnd)), { icon: 'group', kind: 'primary', action: 'assign' });
    const due = isDue(d, day);
    const since = h('span', { className: `jb-since${due ? ' due' : ''}` }, `${Number(d.since.slice(5, 7))}월 ${Number(d.since.slice(8))}일부터`);
    if (due) { since.title = since.textContent!; since.textContent = '바꿀 때가 됐어요'; }
    if (big) bar.replaceChildren();
    else if (checking) bar.replaceChildren(undoBtn, big1, checkBtn);
    else if (!on) bar.replaceChildren(undoBtn, icon('역할 정하기', openEdit, 'pencil', 'edit'), big1, assign);
    else bar.replaceChildren(...(d.since ? [since] : []), undoBtn,
      button('', () => { stopPrint(); stopPrint = printJobs(); }, { icon: 'print', kind: 'quiet', action: 'print', title: '역할표 인쇄' }),
      button('새로 섞기', deal(() => assignAll(d, o.rnd)), { action: 'shuffle' }),
      icon('역할 정하기', openEdit, 'pencil', 'edit'), big1, checkBtn,
      button('다음 차례로 돌리기', deal(() => rotate(d)), { icon: 'redo', kind: 'primary', action: 'rotate' }));

    const grid = h('div', { className: 'jb-grid' }, ...d.jobs.map(jobCard));
    if (!d.jobs.length) grid.append(h('p', { className: 'jb-none' }, "'역할 정하기'에서 역할을 넣어 주세요."));
    const n = d.jobs.length;
    grid.style.setProperty('--cols', String(n <= 4 ? 2 : n <= 9 ? 3 : 4));
    const foot = h('div', { className: 'jb-foot' });
    const st = picked && roster.find(x => x.id === at(d, picked!));
    if (st) {
      const pinned = d.pinned.includes(st.id);
      foot.append(h('b', {}, labelOf(st)), h('span', {}, '바꿀 이름이나 빈 자리를 눌러 주세요.'),
        button(pinned ? '고정 풀기' : '이 자리에 고정', () => change(() => { d.pinned = pinned ? d.pinned.filter(x => x !== st.id) : [...d.pinned, st.id]; }), { icon: 'lock', action: 'pin' }),
        button('취소', () => { picked = null; draw(); }, { kind: 'quiet' }));
      foot.classList.add('on');
    } else if (checking) {
      const todo = duties(d, away), done = todo.filter(id => d.today.done.includes(id)).length;
      if (allDone(d, away)) { foot.append(iconEl('star'), renderMulti(ALL_DONE, ctx.langs())); foot.classList.add('all'); }
      else foot.append(h('b', {}, `${done} / ${todo.length}`), h('span', {}, '다 한 친구의 이름을 눌러요.'));
    } else if (isDue(d, day) && big) {
      foot.append(renderMulti(DUE, ctx.langs()));
    } else if (on && d.rest.length) {
      foot.append(renderMulti(REST, ctx.langs()), h('div', { className: 'jb-people' }, ...d.rest.map((_, i) => chip({ job: null, i }))));
    } else if (!on) foot.append(h('span', {}, "'역할 나누기'를 누르면 한 사람씩 맡아요."));
    if (on && !st && uncovered(d, away).length) foot.append(button('결석 자리 대신 정하기', () => change(() => coverAway(d, awayIds(), o.rnd)), { icon: 'group', action: 'cover' }));
    if (big && !on) foot.append(assign);
    if (big) foot.prepend(button('작게 보기', () => setBig(false), { icon: 'close', action: 'big' }));
    stage.replaceChildren(grid, foot);
    fit();
    if (back) root.querySelector<HTMLElement>(back)?.focus();
  }
  function fit(): void { const g = stage.querySelector<HTMLElement>('.jb-grid'); if (g) fitBox(g, root.classList.contains('big') ? 2.1 : 1.6); }

  // 역할표만 A4 가로로. 반환값 = 바로 떼기
  function printJobs(): () => void {
    const { roster, classroom } = ctx.store.get();
    const name = (id: string) => { const st = roster.find(x => x.id === id); return st ? labelOf(st) : ''; };
    const sheet = h('div', { className: 'jobs-print' },
      h('h1', {}, `${classroom.name} 1인 1역`.trim(), h('small', {}, d.since ? `${Number(d.since.slice(5, 7))}월 ${Number(d.since.slice(8))}일부터` : '')),
      h('div', { className: 'jobs-print-grid' }, ...d.jobs.map(j => h('section', {}, renderMulti(jobText(j.name), ctx.langs()), h('p', {}, j.who.map(name).filter(Boolean).join(', '))))));
    const clear = () => { sheet.remove(); window.removeEventListener('afterprint', clear); };
    document.body.append(sheet);
    window.addEventListener('afterprint', clear);
    window.print();
    return clear;
  }

  function openEdit(): void {
    const work = structuredClone(d.jobs);
    let every = d.every;
    const period = h('div', { className: 'row' });
    const drawPeriod = () => period.replaceChildren('바꿀 때 알려 주기', segmented('바꿀 때 알려 주기', EVERY.map(([n, text]) => [String(n), text] as const), String(every), v => { every = Number(v); drawPeriod(); }));
    drawPeriod();
    const total = ctx.store.get().roster.length;
    const list = h('div', { className: 'jb-edit' });
    const sum = h('b', { className: 'jb-sum' });
    const name = h('input', { type: 'text', maxLength: 14, placeholder: '새 역할 이름', ariaLabel: '새 역할 이름', dataset: { field: 'job-new' } });
    const chips = h('div', { className: 'jb-chips' });
    const drawSum = () => {
      const n = work.reduce((a, j) => a + j.need, 0);
      sum.textContent = `우리 반 ${total}명 · 맡을 자리 ${n}개${n < total ? ` (${total - n}명은 쉬어요)` : n > total ? ` (${n - total}자리가 비어요)` : ''}`;
    };
    const add = (n: string) => { if (cleanName(n) && work.length < MAX_JOBS) { work.push(newJob(n)); name.value = ''; drawList(); list.scrollTop = list.scrollHeight; } };
    const drawList = () => {
      list.replaceChildren(...work.map((j, i) => {
        const nm = h('input', { type: 'text', maxLength: 14, value: j.name, ariaLabel: '역할 이름', dataset: { field: 'job-name' }, oninput: () => { j.name = nm.value; } });
        const need = h('output', {}, `${j.need}명`);
        const step = (by: number) => { j.need = Math.min(MAX_NEED, Math.max(1, j.need + by)); need.textContent = `${j.need}명`; drawSum(); };
        const lock = h('input', { type: 'checkbox', checked: j.locked, dataset: { field: 'job-lock' }, onchange: () => { j.locked = lock.checked; } });
        return h('div', { className: 'jb-row' }, nm,
          button('', () => step(-1), { icon: 'minus', kind: 'quiet', title: `${j.name} 한 명 줄이기` }), need,
          button('', () => step(1), { icon: 'plus', kind: 'quiet', title: `${j.name} 한 명 늘리기` }),
          h('label', { title: '돌려도 이 역할은 그대로 두어요' }, lock, '고정'),
          button('', () => { work.splice(i, 1); drawList(); }, { icon: 'trash', kind: 'quiet', title: `${j.name} 지우기` }));
      }));
      chips.replaceChildren(...JOB_NAMES.filter(x => !work.some(j => j.name === x.ko)).map(x => h('button', { type: 'button', className: 'btn', onclick: () => add(x.ko) }, x.ko)));
      drawSum();
    };
    name.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) add(name.value); };
    drawList();
    const close = openDialog('역할 정하기', h('p', { className: 'hint' }, `필요한 사람 수를 정해요. '고정'한 역할은 돌려도 맡은 사람이 그대로예요. 역할은 ${MAX_JOBS}개까지 넣을 수 있어요.`),
      h('div', { className: 'row' }, sum, button('인원 고르게 맞추기', () => { if (work.length) { evenNeeds(work, total); drawList(); } }, { action: 'even' })), list,
      h('div', { className: 'row' }, name, button('넣기', () => add(name.value), { icon: 'plus', action: 'job-add' })), chips, period,
      h('div', { className: 'actions' }, button('취소', () => close(), { kind: 'quiet' }),
        button('저장', () => { close(); change(() => { d.every = every; d.jobs = work.map(j => ({ ...j, name: cleanName(j.name) })).filter(j => j.name); }); }, { kind: 'primary', icon: 'check', action: 'job-save' })));
  }

  // Esc: 고르기 취소 → 크게 보기 닫기, Ctrl+Z: 되돌리기
  const onKey = (e: KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !document.querySelector('.dialog-backdrop')) { e.preventDefault(); undo(); return; }
    if (e.key !== 'Escape' || keyBusy(e)) return;
    if (picked) { picked = null; draw(); } else if (checking) { checking = false; draw(); } else if (root.classList.contains('big')) setBig(false);
  };
  document.addEventListener('keydown', onKey);
  draw();
  const stopFit = keepFit(fit);
  return () => { stopFit(); stopPrint(); document.removeEventListener('keydown', onKey); document.querySelector('.tool-dialog')?.remove(); root.remove(); };
}

export default { mount: (el, ctx) => mountJobs(el, ctx) } satisfies FeatureModule;
