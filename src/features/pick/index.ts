// 발표자 뽑기 화면: 처음에는 오른쪽에 우리 반 이름판(뽑힘·이번만 빼기·결석), 뽑으면 이름판을 접고 이름이 화면을 다 쓴다
import type { AppContext, FeatureModule } from '../../core/registry';
import type { Translatable } from '../../core/types';
import { h } from '../../core/dom';
import { isAway, labelOf, presentStudents, type Rnd } from '../../core/roster';
import { readTool, writeTool } from '../../core/tools';
import { ymd } from '../../dashboard/day';
import { renderMulti } from '../../i18n/multi';
import { iconEl } from '../../ui/icons';
import { mascotFor, mascotSvg } from '../../ui/mascots';
import { playSound } from '../../ui/sound';
import { button, openDialog, openRosterDialog, rosterEmpty, segmented, soundButton, toolFrame } from '../../ui/tool';
import { onActionKey } from './keys';
import { candidates, drawNames, fitNames, forDay, nameWidth, parsePick, remaining, toggle, undoDraw, type Mode, type PickState } from './logic';
import './pick.css';

const WHO: Translatable = { ko: '누가 발표할까요?', tr: { ru: 'Кто будет отвечать?', vi: 'Ai sẽ phát biểu?' } };
const TURN: Translatable = { ko: '발표해 주세요!', tr: { ru: 'Отвечай, пожалуйста!', vi: 'Mời bạn phát biểu!' } };
const TURNS: Translatable = { ko: '발표해 주세요!', tr: { ru: 'Отвечайте, пожалуйста!', vi: 'Mời các bạn phát biểu!' } };
const ALL: Translatable = { ko: '모두 한 번씩 뽑혔어요!', tr: { ru: 'Все уже отвечали!', vi: 'Tất cả đã được chọn!' } };
const NEW: Translatable = { ko: '모두 한 번씩 해서 새로 시작했어요!', tr: { ru: 'Все ответили, начинаем снова!', vi: 'Tất cả đã xong, bắt đầu lại!' } };

const STEPS = [70, 80, 95, 115, 140, 175, 220, 270]; // 점점 느려지고 모두 1.2초 안

export function mountPick(el: HTMLElement, ctx: AppContext, { now = () => new Date(), rnd = Math.random as Rnd } = {}): () => void {
  const today = () => ymd(now());
  const load = () => forDay(readTool(ctx, 'pick', parsePick), today());
  const save = (s: PickState) => writeTool(ctx, 'pick', s);
  const { root, bar, stage } = toolFrame('pick', 'star', '발표자 뽑기');
  let tap: 'skip' | 'away' = 'skip';
  let board = true; // 이름판을 펼쳐 두었나
  let timer = 0; // 0이 아니면 이름이 도는 중

  const result = h('div', { className: 'pick-result' });
  result.setAttribute('aria-live', 'polite');
  const go = button('뽑기', () => draw(), { icon: 'star', kind: 'primary', action: 'draw' });
  go.classList.add('pick-go');
  const strip = h('div', { className: 'pick-today hand thin' });
  const side = h('aside', { className: 'pick-side hand' });
  const main = h('div', { className: 'pick-main hand focal' }, result, go);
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
  const names = (list: string[], tight = false, sizeBy = list) => {
    const wide = layout.classList.contains('wide');
    const { cols, size } = fitNames(sizeBy, list.length, wide ? 86 : 52, wide ? (tight ? 21.5 : 27) : 20, wide ? 22 : 16);
    const box = h('div', { className: 'pick-names' });
    box.style.fontSize = `calc(var(--u) * ${size.toFixed(2)})`;
    for (let k = 0; k < list.length; k += cols) box.append(h('div', {}, ...list.slice(k, k + cols).map(name => h('b', {}, name))));
    return box;
  };
  const labels = (ids: string[]) => ids.flatMap(id => ctx.store.get().roster.filter(s => s.id === id).map(labelOf));
  const present = () => presentStudents(ctx.store.get(), today()).map(s => s.id);

  function draw(): void {
    if (timer || !ctx.store.get().roster.length) return;
    const before = load();
    const pool = labels(candidates(before, present()));
    const { state, ids } = drawNames(before, present(), rnd);
    if (!ids.length) return;
    board = false;
    fold(before, true);
    save(state); // 이름이 도는 동안 새로고침해도 기록은 남는다
    if (matchMedia?.('(prefers-reduced-motion: reduce)').matches) { render(); playSound(ctx, 'pop'); return; }
    go.disabled = true;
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
    boardLabel.textContent = s.mode === 'once' ? `남은 친구 ${remaining(s, present()).length}명` : '이름판 보기';
  }

  function renderBar(): void {
    const s = load();
    const set = (change: Partial<PickState>, focus: string) => {
      if (timer) return;
      save({ ...load(), ...change });
      render();
      bar.querySelector<HTMLElement>(`[data-value="${focus}"]`)?.focus();
    };
    bar.replaceChildren(
      segmented<Mode>('뽑는 방법', [['once', '모두 한 번씩'], ['free', '아무나']], s.mode, v => set({ mode: v }, v)),
      h('span', { className: 'pick-label' }, '한 번에'),
      segmented('한 번에 뽑을 사람 수', ['1', '2', '3', '4', '5'].map(n => [n, n] as const), String(s.count), v => set({ count: Number(v) }, v)),
      h('span', { className: 'pick-label' }, '명'), soundButton(ctx));
  }

  function renderResult(s: PickState): void {
    result.removeAttribute('aria-busy');
    const last = s.log.at(-1);
    const picked = last ? labels(last.ids) : [];
    const pool = candidates(s, present());
    go.disabled = !pool.length;
    if (!picked.length) {
      const pet = h('div', { className: 'pick-pet' });
      pet.innerHTML = mascotSvg(mascotFor(ctx.store.get().mascot, now())); // 고정 그림
      result.replaceChildren(pet, renderMulti(WHO, ctx.langs(), 'pick-say'));
    } else {
      const done = s.mode === 'once' && !remaining(s, present()).length;
      const note = done ? ALL : last!.prev ? NEW : null; // 두 줄이 되는 긴 안내라 이름을 줄여 자리를 낸다
      result.replaceChildren(names(picked, !!note), renderMulti(note ?? (picked.length > 1 ? TURNS : TURN), ctx.langs(), 'pick-say'));
    }
    if (!pool.length) result.append(h('p', { className: 'pick-none' }, '뽑을 친구가 없어요. 오른쪽에서 이름을 눌러 다시 넣어 주세요.'));
  }

  function renderToday(s: PickState): void {
    const all = s.log.flatMap(d => labels(d.ids));
    const undo = button('되돌리기', () => { if (!timer) { save(undoDraw(load())); render(); } }, { icon: 'undo', action: 'undo' });
    undo.disabled = !s.log.length;
    const more = button(`모두 ${all.length}명`, () => openDialog('오늘 뽑힌 친구',
      h('ol', { className: 'pick-all' }, ...all.map(n => h('li', {}, n)))), { kind: 'quiet', action: 'all' });
    strip.replaceChildren(h('strong', {}, '오늘 뽑힌 친구'),
      h('div', { className: 'pick-list' }, ...(all.length ? [...all].reverse().map(n => h('span', {}, n)) : ['아직 없어요'])),
      ...(all.length ? [more] : []), undo);
  }

  function renderSide(s: PickState): void {
    const { roster } = ctx.store.get();
    const day = today();
    const here = present();
    const n = s.mode === 'once' ? remaining(s, here).length : here.length;
    const grid = h('div', { className: 'pick-grid' }, ...roster.map(st => {
      const away = isAway(st, day), skip = !away && s.skip.includes(st.id), used = s.mode === 'once' && s.used.includes(st.id);
      const state = away ? '결석' : skip ? '빼기' : used ? '뽑힘' : '';
      const name = h('span', {}, labelOf(st));
      const cols = roster.length > 30 ? 4 : 3;
      const room = (cols === 4 ? 7.2 : 10) - (state ? 2.7 : 0);
      const size = room / nameWidth(labelOf(st));
      if (size < 1.7) name.className = 'two'; // 아주 긴 이름은 두 줄로
      name.style.fontSize = `calc(var(--u) * ${size < 1.7 ? 1.5 : Math.min(2.5, size).toFixed(2)})`;
      const b = h('button', { type: 'button', className: `pick-chip ${away ? 'away' : skip ? 'skip' : used ? 'used' : ''}`.trim(), title: labelOf(st), dataset: { student: st.id },
        onclick: () => {
          if (timer) return;
          if (tap === 'away' || away) ctx.store.update(x => { const t = x.roster.find(y => y.id === st.id); if (t) t.away = away ? '' : day; });
          else { const c = load(); save({ ...c, skip: toggle(c.skip, st.id) }); }
          render();
          side.querySelector<HTMLElement>(`[data-student="${CSS.escape(st.id)}"]`)?.focus();
        } }, name);
      if (state) b.append(used && !away && !skip ? iconEl('check') : h('small', {}, state));
      b.setAttribute('aria-label', `${labelOf(st)}${state ? `, ${state}` : ''}`);
      return b;
    }));
    grid.classList.toggle('wide', roster.length > 30);
    side.replaceChildren(
      h('p', { className: 'pick-left' }, s.mode === 'once' ? '남은 친구 ' : '우리 반 ', h('b', {}, String(n)), '명'),
      h('div', { className: 'pick-tap' }, h('span', {}, '누르면'),
        segmented<'skip' | 'away'>('이름을 누르면', [['skip', '이번만 빼기'], ['away', '오늘 결석']], tap, v => { tap = v; if (!timer) { renderSide(load()); side.querySelector<HTMLElement>(`[data-value="${v}"]`)?.focus(); } })),
      grid);
  }

  function render(): void {
    if (!ctx.store.get().roster.length) { bar.replaceChildren(); stage.replaceChildren(rosterEmpty(ctx, render)); return; }
    const s = load();
    if (layout.parentElement !== stage) stage.replaceChildren(layout);
    fold(s, !!s.log.length);
    renderBar(); renderResult(s); renderToday(s); renderSide(s);
  }

  el.replaceChildren(root);
  render();
  const offKey = onActionKey(draw);
  return () => { offKey(); clearTimeout(timer); el.replaceChildren(); };
}

export default { mount: (el, ctx) => mountPick(el, ctx) } satisfies FeatureModule;
