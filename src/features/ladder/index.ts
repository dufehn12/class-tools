import '../../ui/classroom.css';
import { classFriend } from '../../ui/tool';
// 사다리 타기: 위의 이름을 누르면 길을 따라 내려가 아래 칸을 만난다. 가로줄은 첫 사람이 출발할 때 나타난다
import type { AppContext, FeatureModule } from '../../core/registry';
import type { Translatable } from '../../core/types';
import { h } from '../../core/dom';
import { labelOf, presentStudents, shuffle, type Rnd } from '../../core/roster';
import { readTool, writeTool } from '../../core/tools';
import { ymd } from '../../dashboard/day';
import { renderMulti } from '../../i18n/multi';
import { playSound } from '../../ui/sound';
import { button, openDialog, soundButton, toolFrame } from '../../ui/tool';
import { parseGroupsState } from '../groups/logic';
import { onActionKey } from '../pick/keys';
import { nameWidth } from '../pick/logic';
import { MAX, MIN, NAME_MAX, ROWS, makeRungs, oneEnds, orderEnds, parseLadder, partOf, setup, trace, type LadderState } from './logic';
import './ladder.css';

const READY: Translatable = { ko: '이름을 누르면 출발해요', tr: { ru: 'Нажми на имя', vi: 'Bấm vào tên để đi' } };
const END: Translatable = { ko: '모두 도착했어요!', tr: { ru: 'Все дошли!', vi: 'Tất cả đã đến nơi!' } };
const MS = 2600; // 한 사람이 내려가는 시간
const W = 1000, H = 420;
const SVG = 'http://www.w3.org/2000/svg';
const svg = (tag: string, attrs: Record<string, string | number>) => {
  const e = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
};

export function mountLadder(el: HTMLElement, ctx: AppContext, { now = () => new Date(), rnd = Math.random as Rnd } = {}): () => void {
  const { root, bar, stage } = toolFrame('ladder', 'ladder', '사다리 타기', ctx);
  let s: LadderState = readTool(ctx, 'ladder', parseLadder);
  if (!s.rungs.length) s.rungs = makeRungs(s.top.length, rnd);
  let running = -1; // 지금 내려가는 사람
  let timer = 0;
  let frame = 0;
  let closeDialog = () => {};
  const save = () => writeTool(ctx, 'ladder', s);
  const still = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  function run(i: number): void {
    if (running >= 0 || s.opened.includes(i)) return;
    s.opened = [...s.opened, i];
    save(); // 내려가는 동안 새로고침해도 결과는 남는다
    if (still()) { draw(); arrive(); return; }
    running = i;
    draw();
    playSound(ctx, 'tick');
    timer = window.setTimeout(() => { running = -1; draw(); arrive(); }, MS);
  }
  const arrive = () => playSound(ctx, s.opened.length === s.top.length ? 'done' : 'pop');
  const next = () => { const i = s.top.findIndex((_, k) => !s.opened.includes(k)); if (i >= 0) run(i); };

  function fresh(change: Partial<LadderState> = {}): void {
    clearTimeout(timer);
    running = -1;
    s = { ...s, ...change, rungs: makeRungs((change.top ?? s.top).length, rnd), opened: [] };
    save();
    draw();
  }

  function draw(): void {
    cancelAnimationFrame(frame);
    const focus = root.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.action : '';
    const n = s.top.length, all = s.opened.length === n;
    const x = (col: number) => (col + 0.5) / n * W;
    const line = (points: [number, number][]) => points.map(([c, y]) => `${x(c).toFixed(1)},${(y * H).toFixed(1)}`).join(' ');
    const size = (names: string[]) => `calc(var(--u) * ${Math.min(3.4, 90 / n / Math.max(3, ...names.map(nameWidth))).toFixed(2)})`;

    const art = svg('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', 'aria-hidden': 'true' });
    for (let c = 0; c < n; c++) art.append(svg('polyline', { class: 'rail', points: line([[c, 0], [c, 1]]) }));
    if (s.opened.length) for (const r of s.rungs) { const y = (r.row + 1) / (ROWS + 1); art.append(svg('polyline', { class: 'rail', points: line([[r.col, y], [r.col + 1, y]]) })); }
    // 마지막에 내려간 사람의 길이 맨 위에 온다
    const came = new Map<number, number>();
    for (const i of s.opened) {
      const { points, end } = trace(s.rungs, i);
      const path = svg('polyline', { class: `path p${i}${i === s.opened.at(-1) ? ' last' : ''}`, points: line(i === running ? points.slice(0, 1) : points) });
      art.append(path);
      if (i !== running) { came.set(end, i); continue; }
      // 줄 사이 거리와 높이를 화면 비율로 바꿔 빠르기를 고르게 한다
      const shape = points.map(([c, y]): [number, number] => [x(c), y * H]);
      let from = 0;
      const grow = (t: number) => {
        from ||= t;
        path.setAttribute('points', partOf(shape, Math.min(1, (t - from) / (MS - 150))).map(p => p.map(v => v.toFixed(1)).join(',')).join(' '));
        frame = requestAnimationFrame(grow);
      };
      frame = requestAnimationFrame(grow);
    }

    const tops = h('div', { className: 'ladder-ends' }, ...s.top.map((name, i) => {
      const b = h('button', { type: 'button', className: `ladder-top${s.opened.includes(i) ? ` on p${i}` : ''}`, title: `${name} 출발`, dataset: { action: `go-${i}` }, onclick: () => run(i) }, name);
      b.disabled = s.opened.includes(i);
      return b;
    }));
    tops.style.fontSize = size(s.top);
    const ends = h('div', { className: 'ladder-ends bottom' }, ...s.bottom.map((text, i) => {
      const who = came.get(i);
      const select = () => {
        if (who === undefined || running >= 0) return;
        const path = art.querySelector(`.path.p${who}`)!;
        art.querySelector('.last')?.classList.remove('last');
        path.classList.add('last');
        art.append(path);
      };
      return h('button', { type: 'button', disabled: who === undefined || running >= 0, onclick: select, className: `ladder-end${who === undefined ? '' : ` on p${who}`}` }, h('b', {}, text), h('span', {}, who === undefined ? '' : s.top[who]));
    }));
    ends.style.fontSize = size([...s.bottom, ...s.top.map(t => t.slice(0, Math.ceil(t.length * 0.8)))]);
    for (const e of [tops, ends]) e.style.gridTemplateColumns = `repeat(${n}, minmax(0, 1fr))`;

    const quick = button('한꺼번에 보기', () => { clearTimeout(timer); running = -1; s.opened = s.top.map((_, i) => i); save(); draw(); arrive(); }, { action: 'all' });
    quick.disabled = all;
    const again = button('새 사다리', () => fresh(), { icon: 'redo', kind: all ? 'primary' : undefined, action: 'again' });
    const go = button('다음 사람 출발', next, { icon: 'play', kind: 'primary', action: 'next' });
    go.disabled = running >= 0;
    stage.replaceChildren(h('div', { className: 'ladder hand' }, tops, h('div', { className: 'ladder-art' }, art, ...(s.opened.length ? [] : [h('div', { className: 'ladder-say' }, classFriend(ctx, 'play', 'ladder'), renderMulti(READY, ctx.langs()))])), ends),
      h('div', { className: 'ladder-foot' }, ...(all ? [] : [go]), again, quick, ...(running >= 0 ? [] : all ? [renderMulti(END, ctx.langs())] : [])));
    if (focus) root.querySelector<HTMLElement>(`[data-action="${focus}"]`)?.focus();
  }

  function openSetup(): void {
    let top = [...s.top], bottom = [...s.bottom];
    const count = h('div', { className: 'row' });
    const grid = h('div', { className: 'ladder-setup' });
    const msg = h('p', { className: 'ladder-msg', role: 'status' });
    const resize = (n: number) => {
      const len = Math.min(MAX, Math.max(MIN, n));
      top = Array.from({ length: len }, (_, i) => top[i] ?? `${i + 1}번`);
      bottom = Array.from({ length: len }, (_, i) => bottom[i] ?? `${i + 1}번째`);
      form();
    };
    const form = () => {
      const less = button('', () => resize(top.length - 1), { icon: 'minus', action: 'fewer', title: '한 명 줄이기' });
      const more = button('', () => resize(top.length + 1), { icon: 'plus', action: 'more', title: '한 명 늘리기' });
      less.disabled = top.length <= MIN;
      more.disabled = top.length >= MAX;
      count.replaceChildren('사람 수 ', less, h('b', {}, String(top.length)), more);
      const input = (list: string[], i: number, label: string) => {
        const e = h('input', { type: 'text', value: list[i], maxLength: NAME_MAX, ariaLabel: `${i + 1}번째 ${label}`, dataset: { [label === '이름' ? 'top' : 'bottom']: String(i) }, oninput: () => { list[i] = e.value; } });
        return e;
      };
      grid.replaceChildren(h('strong', {}, '출발 (이름)'), h('strong', {}, '도착 (결과)'), ...top.flatMap((_, i) => [input(top, i, '이름'), input(bottom, i, '결과')]));
    };
    const fill = (names: string[], none: string) => {
      msg.textContent = names.length < MIN ? none : names.length > MAX ? `${MAX}칸까지라 앞의 ${MAX}개만 넣었어요.` : '';
      if (names.length < MIN) return;
      top = names.slice(0, MAX);
      resize(top.length);
    };
    form();
    closeDialog = openDialog('사다리 정하기', count,
      h('div', { className: 'row' }, '이름 ',
        button('모둠 이름', () => fill(readTool(ctx, 'groups', parseGroupsState).groups.map(g => g.name), '모둠 짜기에서 모둠을 먼저 만들어 주세요.'), { icon: 'group', action: 'from-groups' }),
        button('친구 아무나', () => fill(shuffle(presentStudents(ctx.store.get(), ymd(now())), rnd).slice(0, top.length).map(labelOf), '우리 반 명단을 먼저 넣어 주세요.'), { icon: 'star', action: 'from-roster' }),
        button('번호', () => fill(top.map((_, i) => `${i + 1}번`), ''), { action: 'from-numbers' })),
      h('div', { className: 'row' }, '결과 ',
        button('순서', () => { bottom = orderEnds(top.length); form(); }, { action: 'ends-order' }),
        button('한 명만 당첨', () => { bottom = oneEnds(top.length); form(); }, { action: 'ends-one' })),
      msg, grid,
      h('div', { className: 'actions' }, button('취소', () => closeDialog(), { kind: 'quiet' }),
        // 한 명만 당첨처럼 칸이 정해진 결과도 어디에 놓일지 모르게 섞는다
        button('사다리 만들기', () => { closeDialog(); const m = setup(top, bottom, rnd); fresh({ top: m.top, bottom: shuffle(m.bottom, rnd) }); }, { kind: 'primary', icon: 'check', action: 'make' })));
  }

  bar.append(button('사다리 정하기', openSetup, { icon: 'pencil', action: 'setup' }), soundButton(ctx));
  el.replaceChildren(root);
  draw();
  const offKey = onActionKey(next);
  return () => { offKey(); clearTimeout(timer); cancelAnimationFrame(frame); closeDialog(); el.replaceChildren(); };
}

export default { mount: (el, ctx) => mountLadder(el, ctx) } satisfies FeatureModule;
