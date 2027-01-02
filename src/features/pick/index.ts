import '../../ui/classroom.css';
import '../../ui/foot.css';
// 발표자 뽑기 화면: 친구 뽑기, 모둠 뽑기, 발표 순서(order.ts). 처음에는 오른쪽에 우리 반 이름판(뽑힘·이번만 빼기·결석), 뽑으면 이름판을 접고 이름이 화면을 다 쓴다
import type { AppContext, FeatureModule } from '../../core/registry';
import type { Translatable } from '../../core/types';
import { h } from '../../core/dom';
import { isAway, labelOf, presentStudents, type Rnd } from '../../core/roster';
import { readTool, writeTool } from '../../core/tools';
import { ymd } from '../../dashboard/day';
import { renderMulti } from '../../i18n/multi';
import { iconEl } from '../../ui/icons';
import { lessonFriend, mascotSvg } from '../../ui/mascots';
import { playSound } from '../../ui/sound';
import { privateView, button, openDialog, openRosterDialog, rosterEmpty, segmented, soundButton, toolFrame } from '../../ui/tool';
import { onActionKey } from './keys';
import { parseGroupsState } from '../groups/logic';
import { games, titles, type Style, candidates, drawNames, fitNames, forDay, nameWidth, packPick, parsePickAll, remaining, replaceOne, toggle, undoDraw, type Mode, type PickState, type View } from './logic';
import { mountOrder, noGroups } from './order';
import { contestants, planShow } from './show';
import { playShow, portrait, warmUp } from './theater';
import './pick.css';

const WHO: Translatable = { ko: '누가 발표할까요?', tr: { ru: 'Кто будет отвечать?', vi: 'Ai sẽ phát biểu?' } };
const TURN: Translatable = { ko: '발표해 주세요!', tr: { ru: 'Отвечай, пожалуйста!', vi: 'Mời bạn phát biểu!' } };
const TURNS: Translatable = { ko: '발표해 주세요!', tr: { ru: 'Отвечайте, пожалуйста!', vi: 'Mời các bạn phát biểu!' } };
const WHICH: Translatable = { ko: '어느 모둠이 발표할까요?', tr: { ru: 'Какая группа отвечает?', vi: 'Nhóm nào sẽ phát biểu?' } };
const ALL: Translatable = { ko: '모두 한 번씩 뽑혔어요!', tr: { ru: 'Все уже отвечали!', vi: 'Tất cả đã được chọn!' } };
const NEW: Translatable = { ko: '모두 한 번씩 해서 새로 시작했어요!', tr: { ru: 'Все ответили, начинаем снова!', vi: 'Tất cả đã xong, bắt đầu lại!' } };

const STEPS = [70, 80, 95, 115, 140, 175, 220, 270]; // 점점 느려지고 모두 1.2초 안

export function mountPick(el: HTMLElement, ctx: AppContext, { now = () => new Date(), rnd = Math.random as Rnd } = {}): () => void {
  const today = () => ymd(now());
  const all = () => readTool(ctx, 'pick', parsePickAll);
  let view: View = all().view;
  const kind = () => (view === 'group' ? 'group' : 'student');
  const load = () => forDay(all()[kind()], today());
  const save = (s: PickState) => writeTool(ctx, 'pick', packPick({ ...all(), [kind()]: s }));
  const { root, bar, stage } = toolFrame('pick', 'star', '발표자 뽑기', ctx);
  let tap: 'skip' | 'away' = 'skip';
  let board = true; // 이름판을 펼쳐 두었나
  let timer = 0; // 이름을 순환할 때 쓰는 타이머
  let stopShow: (() => void) | undefined;
  const styles = h('div', { className: 'pick-styles', role: 'group', ariaLabel: '한 명 뽑기 연출' });
  const thumbs: Record<Style, number> = { mix: 8, run: 0, car: 2, duck: 0, ufo: 0, pin: 12, quick: 0 };
  const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  function updateStyles(s: PickState) {
    const single = view === 'student' && s.count === 1;
    const pool = contestants(s, present());
    const badges = ctx.store.get().roster.filter(x => pool.includes(x.id)).map(x => x.no);
    const tooMany = pool.length > 15 || new Set(badges).size !== badges.length;
    styles.hidden = !single || !!reduced() || tooMany;
    if (styles.hidden) { styles.replaceChildren(); return; }
    const { style } = all();
    warmUp(style);
    const choices: Style[] = ['mix', ...games, 'quick'];
    styles.replaceChildren(...choices.map(key => {
      const b = h('button', { type: 'button', dataset: { style: key }, onclick: () => {
        if (timer || stopShow) return;
        writeTool(ctx, 'pick', packPick({ ...all(), style: key }));
        render();
        styles.querySelector<HTMLElement>('[data-style="' + key + '"]')?.focus({ preventScroll: true });
      } }, key === 'quick' ? iconEl('star') : portrait(key, thumbs[key]), titles[key]);
      b.setAttribute('aria-pressed', String(key === style));
      return b;
    }));
  }

  const result = h('div', { className: 'pick-result' });
  result.setAttribute('aria-live', 'polite');
  const go = button('뽑기', () => draw(), { icon: 'star', kind: 'primary', action: 'draw' });
  go.classList.add('pick-go');
  const swap = button('다른 친구로', () => { const last = load().log.at(-1); if (last?.ids.length === 1) other(last.ids[0]); }, { icon: 'redo', action: 'swap', title: '준비가 안 된 친구 대신 다른 친구를 뽑아요' });
  const strip = h('div', { className: 'pick-today hand thin' });
  const side = h('aside', { className: 'pick-side hand' });
  const main = h('div', { className: 'pick-main hand focal' }, result, h('div', { className: 'pick-acts' }, go, swap), styles);
  const showBoard = button('이름판', () => { if (!timer) { board = true; render(); side.querySelector<HTMLElement>('button')?.focus(); } }, { kind: 'quiet', icon: 'group', action: 'board' });
  const boardLabel = showBoard.lastChild!;
  const layout = h('div', { className: 'pick-layout' }, main, strip, side,
    h('div', { className: 'pick-foot' }, showBoard,
      button('명단 고치기', () => openRosterDialog(ctx, render), { kind: 'quiet', icon: 'group', action: 'roster' }),
      button('처음부터', () => {
        if (timer || !confirm('뽑힌 표시를 모두 지우고 처음부터 다시 할까요?')) return;
        save({ ...load(), used: [] });
        render();
      }, { kind: 'quiet', icon: 'undo', action: 'restart' })));

  // 함께 뽑힌 친구는 모두 같은 크기. sizeBy: 크기를 정할 이름들(도는 동안에는 후보 전체라 크기가 흔들리지 않는다)
  // ids를 주면 이름을 눌러 그 친구만 다른 친구로 바꿀 수 있다
  const names = (list: string[], tight = false, sizeBy = list, ids?: string[]) => {
    const wide = layout.classList.contains('wide');
    const { cols, size } = fitNames(sizeBy, list.length, wide ? 86 : 52, wide ? (tight ? 21.5 : 27) : 20, wide ? (!styles.hidden && ctx.langs().length ? 18 : 22) : 16);
    const one = (name: string, i: number) => ids && ids.length > 1
      ? h('button', { type: 'button', className: 'pick-name', title: '누르면 다른 친구로 바꿔요', onclick: () => other(ids[i]) }, name) : h('b', {}, name);
    const box = h('div', { className: 'pick-names' });
    box.style.fontSize = `calc(var(--u) * ${size.toFixed(2)})`;
    for (let k = 0; k < list.length; k += cols) box.append(h('div', {}, ...list.slice(k, k + cols).map((name, i) => one(name, k + i))));
    return box;
  };
  // 뽑힐 수 있는 것: 우리 반 친구 또는 모둠 짜기에서 만든 모둠
  const groups = () => readTool(ctx, 'groups', parseGroupsState).groups;
  const items = () => (view === 'group' ? groups().map((g, i) => ({ id: `g${i}`, label: g.name, away: false }))
    : ctx.store.get().roster.map(s => ({ id: s.id, label: labelOf(s), away: isAway(s, today()) })));
  const labels = (ids: string[]) => { const all = new Map(items().map(x => [x.id, x.label])); return ids.flatMap(id => all.get(id) ?? []); };
  const present = () => (view === 'group' ? items().map(x => x.id) : presentStudents(ctx.store.get(), today()).map(s => s.id));

  function other(id: string): void {
    if (timer) return;
    const next = replaceOne(load(), present(), id, rnd);
    if (!next) return;
    save(next);
    render();
    playSound(ctx, 'pop');
  }

  function draw(): void {
    if (stopShow || timer || view === 'order' || !ctx.store.get().roster.length) return;
    const before = load();
    const here = present();
    const single = view === 'student' && before.count === 1;
    const eligible = single ? contestants(before, here) : candidates(before, here);
    const pool = labels(eligible);
    const { state, ids } = drawNames(before, here, rnd);
    if (!ids.length) return;
    board = false;
    fold(before, true);
    const options = all();
    const show = single && !reduced() ? planShow(options.style, options.previous, eligible, ids[0], ctx.store.get().roster) : null;
    if (show) {
      writeTool(ctx, 'pick', packPick({ ...options, student: state, previous: show.game }));
      result.setAttribute('aria-busy', 'true');
      root.inert = true;
      stopShow = playShow(show, () => {
        root.inert = false;
        stopShow = undefined;
        render();
        result.firstElementChild?.classList.add('pop');
        go.focus({ preventScroll: true });
        playSound(ctx, 'pop');
      });
      return;
    }
    save(state); // 이름이 도는 동안 새로고침해도 기록은 남는다
    if (reduced() || eligible.length === 1) { render(); playSound(ctx, 'pop'); return; }
    go.disabled = true;
    swap.hidden = true;
    result.setAttribute('aria-busy', 'true');
    let i = 0;
    const spin = () => {
      if (i === STEPS.length) {
        timer = 0;
        render();
        result.firstElementChild?.classList.add('pop');
        playSound(ctx, 'pop');
        return;
      }
      const at = Math.floor(Math.random() * pool.length);
      result.replaceChildren(names(ids.map((_, k) => pool[(at + k) % pool.length]), false, pool));
      result.firstElementChild!.classList.add('spin');
      playSound(ctx, 'tick');
      timer = window.setTimeout(spin, STEPS[i++]);
    };
    spin();
  }

  function fold(s: PickState, picked: boolean): void {
    layout.classList.toggle('wide', !board && picked);
    boardLabel.textContent = s.mode === 'once' ? view === 'group' ? `남은 모둠 ${remaining(s, present()).length}개` : `남은 친구 ${remaining(s, present()).length}명` : '이름판 보기';
  }

  function renderBar(): void {
    const views = segmented<View>('무엇을 뽑을까요', [['student', '친구'], ['group', '모둠'], ['order', '발표 순서']], view, v => {
      if (timer || v === view) return;
      view = v;
      board = true;
      writeTool(ctx, 'pick', packPick({ ...all(), view }));
      render();
      bar.querySelector<HTMLElement>(`[data-value="${v}"]`)?.focus();
    });
    if (view === 'order') { bar.replaceChildren(views, soundButton(ctx)); return; }
    const s = load();
    const set = (change: Partial<PickState>, focus: string) => {
      if (timer) return;
      save({ ...load(), ...change });
      render();
      bar.querySelector<HTMLElement>(`[data-value="${focus}"]`)?.focus();
    };
    bar.replaceChildren(views,
      segmented<Mode>('뽑는 방법', [['once', '모두 한 번씩'], ['free', '아무나']], s.mode, v => set({ mode: v }, v)),
      h('span', { className: 'pick-label' }, '한 번에'),
      segmented('한 번에 뽑을 사람 수', ['1', '2', '3', '4', '5'].map(n => [n, n] as const), String(s.count), v => set({ count: Number(v) }, v)),
      h('span', { className: 'pick-label' }, view === 'group' ? '모둠' : '명'), soundButton(ctx));
  }

  function renderResult(s: PickState): void {
    result.removeAttribute('aria-busy');
    const last = s.log.at(-1);
    const picked = last ? labels(last.ids) : [];
    const pool = candidates(s, present());
    go.disabled = !pool.length;
    const can = !!last && picked.length === last.ids.length && last.ids.some(id => replaceOne(s, present(), id));
    swap.hidden = !can || picked.length !== 1;
    swap.lastChild!.textContent = view === 'group' ? '다른 모둠으로' : '다른 친구로';
    if (!picked.length) {
      const pet = h('div', { className: 'pick-pet' });
      pet.innerHTML = mascotSvg(lessonFriend(ctx.store.get().mascot, now(), 'pick'), { pose: 'play' }); // 고정 그림
      if (!styles.hidden && all().style !== 'quick') {
        pet.className = 'pick-lineup';
        const style = all().style;
        const scene = style === 'mix' ? [portrait('car', 2), portrait('run', 0), portrait('duck', 0)]
          : style === 'ufo' ? [portrait('run', 3), portrait('ufo', 0), portrait('run', 8)]
          : (style === 'pin' ? [10, 12, 11] : [4, 0, 8]).map(i => portrait(style, i));
        pet.replaceChildren(...scene);
      }
      result.replaceChildren(pet, renderMulti(view === 'group' ? WHICH : WHO, ctx.langs(), 'pick-say'));
    } else {
      const done = s.mode === 'once' && !remaining(s, present()).length;
      const note = done ? ALL : last!.prev ? NEW : null; // 두 줄이 되는 긴 안내라 이름을 줄여 자리를 낸다
      result.replaceChildren(names(picked, !!note, picked, can ? last!.ids : undefined), renderMulti(note ?? (picked.length > 1 ? TURNS : TURN), ctx.langs(), 'pick-say'));
    }
    if (!pool.length) result.append(h('p', { className: 'pick-none' }, '뽑을 친구가 없어요. 오른쪽에서 이름을 눌러 다시 넣어 주세요.'));
  }

  function renderToday(s: PickState): void {
    const word = view === 'group' ? '모둠' : '친구';
    const all = s.log.flatMap(d => labels(d.ids));
    const undo = button('되돌리기', () => { if (!timer) { save(undoDraw(load())); render(); } }, { icon: 'undo', action: 'undo' });
    undo.disabled = !s.log.length;
    const more = button('기록', () => privateView('기록 보기', () => openLog(all, word)), { kind: 'quiet', icon: 'book', action: 'all' });
    strip.replaceChildren(h('strong', {}, `오늘 뽑힌 ${word}`),
      h('div', { className: 'pick-list' }, ...(all.length ? [...all].reverse().map(n => h('span', {}, n)) : ['아직 없어요'])),
      more, undo);
  }

  // 선생님 기록: 오늘 뽑힌 차례와 지금까지 발표한 횟수. 아이들 화면에는 횟수를 내보이지 않는다
  function openLog(today: string[], word: string): void {
    const counts = h('div', { className: 'pick-counts' });
    const drawCounts = () => {
      const { total } = load();
      counts.replaceChildren(...items().map(x => h('span', { className: total[x.id] ? '' : 'none' }, x.label, h('b', {}, `${total[x.id] ?? 0}번`))));
    };
    drawCounts();
    const shut = button('닫기', () => close(), { kind: 'primary' });
    const close = openDialog('뽑기 기록',
      h('h3', {}, `오늘 뽑힌 ${word}`), today.length ? h('ol', { className: 'pick-all' }, ...today.map(n => h('li', {}, n))) : h('p', { className: 'hint' }, '아직 없어요.'),
      h('h3', {}, '지금까지 발표한 횟수'), h('p', { className: 'hint' }, '노란 칸은 아직 한 번도 뽑히지 않았어요.'), counts,
      h('div', { className: 'actions' }, button('횟수 지우기', () => {
        if (!confirm('지금까지 발표한 횟수를 모두 0으로 할까요? 되돌릴 수 없어요.')) return;
        save({ ...load(), total: {} });
        drawCounts();
      }, { kind: 'danger', icon: 'trash', action: 'total-clear' }), shut));
    shut.focus(); // Enter가 지우기를 누르지 않게
  }

  function renderSide(s: PickState): void {
    const list = items();
    const day = today();
    const here = present();
    const n = s.mode === 'once' ? remaining(s, here).length : here.length;
    const grid = h('div', { className: 'pick-grid' }, ...list.map(st => {
      const { away, label } = st, skip = !away && s.skip.includes(st.id), used = s.mode === 'once' && s.used.includes(st.id);
      const state = away ? '결석' : skip ? '빼기' : used ? '뽑힘' : '';
      const name = h('span', {}, label);
      const cols = list.length > 30 ? 4 : 3;
      const room = (cols === 4 ? 7.2 : 10) - (state ? 2.7 : 0);
      const size = room / nameWidth(label);
      if (size < 1.7) name.className = 'two'; // 아주 긴 이름은 두 줄로
      name.style.fontSize = `calc(var(--u) * ${size < 1.7 ? 1.5 : Math.min(2.5, size).toFixed(2)})`;
      const b = h('button', { type: 'button', className: `pick-chip ${away ? 'away' : skip ? 'skip' : used ? 'used' : ''}`.trim(), title: label, dataset: { student: st.id },
        onclick: () => {
          if (timer) return;
          if (view !== 'group' && (tap === 'away' || away)) ctx.store.update(x => { const t = x.roster.find(y => y.id === st.id); if (t) t.away = away ? '' : day; });
          else { const c = load(); save({ ...c, skip: toggle(c.skip, st.id) }); }
          render();
          side.querySelector<HTMLElement>(`[data-student="${CSS.escape(st.id)}"]`)?.focus();
        } }, name);
      if (state) b.append(used && !away && !skip ? iconEl('check') : h('small', {}, state));
      b.setAttribute('aria-label', `${label}${state ? `, ${state}` : ''}`);
      return b;
    }));
    grid.classList.toggle('wide', list.length > 30);
    side.replaceChildren(
      h('p', { className: 'pick-left' }, view === 'group' ? '남은 모둠 ' : s.mode === 'once' ? '남은 친구 ' : '우리 반 ', h('b', {}, String(n)), view === 'group' ? '개' : '명'),
      view === 'group' ? h('p', { className: 'pick-tap' }, '모둠을 누르면 이번 한 번만 빼요') : h('div', { className: 'pick-tap' }, h('span', {}, '누르면'),
        segmented<'skip' | 'away'>('이름을 누르면', [['skip', '이번만 빼기'], ['away', '오늘 결석']], tap, v => { tap = v; if (!timer) { renderSide(load()); side.querySelector<HTMLElement>(`[data-value="${v}"]`)?.focus(); } })),
      grid);
  }

  let offOrder = () => {};
  function render(): void {
    offOrder(); offOrder = () => {};
    if (!ctx.store.get().roster.length) { bar.replaceChildren(); stage.replaceChildren(rosterEmpty(ctx, render)); return; }
    if (view === 'order') { renderBar(); offOrder = mountOrder(stage, ctx, { today, rnd }); return; }
    if (view === 'group' && !groups().length) { renderBar(); stage.replaceChildren(noGroups()); return; }
    const s = load();
    if (layout.parentElement !== stage) stage.replaceChildren(layout);
    fold(s, !!s.log.length);
    renderBar(); updateStyles(s); renderResult(s); renderToday(s); renderSide(s);
  }

  el.replaceChildren(root);
  render();
  const offKey = onActionKey(draw);
  return () => { offKey(); offOrder(); stopShow?.(); clearTimeout(timer); el.replaceChildren(); };
}

export default { mount: (el, ctx) => mountPick(el, ctx) } satisfies FeatureModule;
