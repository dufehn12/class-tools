import '../../ui/classroom.css';
// 자리 바꾸기 화면: 섞기, 두 자리 맞바꾸기, 하나씩 공개, 확정 기록, 교실 모양 고치기. 규칙은 dialogs.ts의 교사 창에만 있다.
import type { AppContext, FeatureModule } from '../../core/registry';
import type { Student } from '../../core/types';
import type { Rnd } from '../../core/roster';
import { h } from '../../core/dom';
import { isAway, labelOf } from '../../core/roster';
import { readTool, writeTool } from '../../core/tools';
import { ymd } from '../../dashboard/day';
import { iconEl } from '../../ui/icons';
import { playSound } from '../../ui/sound';
import { privateView, button, rosterEmpty, segmented, soundButton, toolFrame } from '../../ui/tool';
import { openMove, openPast, openRules, printSeats } from './dialogs';
import { drawRoom, nameSize } from './room';
import { MAX, addHistory, brokenRules, dayText, fitSeats, moveSeats, nextHidden, openSeats, parseSeats, sameSeats, shuffleSeats, swapSeats, type SeatState } from './rules';
import './seats.css';

export function mountSeats(el: HTMLElement, ctx: AppContext, { now = () => new Date(), rnd = Math.random }: { now?: () => Date; rnd?: Rnd } = {}): () => void {
  const { root, bar, stage } = toolFrame('seats', 'seat', '자리 바꾸기', ctx);
  let st: SeatState;
  let left: Student[] = []; // 자리가 모자라 못 앉은 학생
  let past: Pick<SeatState, 'shape' | 'seats' | 'hidden'>[] = []; // 되돌리기
  let picked: string | null = null;
  let editing = false;
  let pop: string | null = null; // 방금 공개해 살짝 튀어나올 자리 ('all' = 전부)
  let revealEnd = 0;
  let stopPrint = () => {};

  const students = () => new Map(ctx.store.get().roster.map(s => [s.id, s]));
  const ids = () => ctx.store.get().roster.map(s => s.id);

  function load(): void {
    st = readTool(ctx, 'seats', raw => parseSeats(raw, ctx.store.get().roster.length));
    settle();
  }
  // 명단·교실 모양에 맞춰 자리를 정리한다
  function settle(): void {
    const byId = students();
    const fit = fitSeats(st.seats, st.shape, ids());
    st.seats = fit.seats;
    left = fit.left.map(id => byId.get(id)!);
    st.hidden = st.hidden.filter(k => st.seats[k] !== undefined);
  }
  function save(): void { settle(); writeTool(ctx, 'seats', st); draw(); }
  // 자리가 바뀌는 일은 모두 되돌릴 수 있게
  function change(next: Partial<Pick<SeatState, 'shape' | 'seats' | 'hidden'>>): void {
    past = [...past.slice(-29), { shape: st.shape, seats: st.seats, hidden: st.hidden }];
    Object.assign(st, next);
    picked = null;
    save();
  }

  // 지난번 자리: 지금 자리를 이미 확정했으면 그 앞의 기록과 견준다
  const previous = () => st.history.findIndex(p => !sameSeats(p.seats, st.seats));
  const older = (i: number) => st.history.slice(i + 1, i + (st.rules.back ?? 1));
  const broken = () => { const i = previous(); return brokenRules(st.seats, st.shape, st.rules, st.history[i], i < 0 ? [] : older(i)); };

  function mix(): void {
    const next = shuffleSeats({ shape: st.shape, seats: st.seats, ids: ids(), rules: st.rules, prev: st.history[0], olds: older(0), rnd });
    pop = 'all';
    playSound(ctx, 'pop');
    change({ ...next, hidden: st.reveal === 'one' ? Object.keys(next.seats) : [] });
  }
  function move(kind: 'row' | 'col'): void {
    pop = 'all';
    playSound(ctx, 'pop');
    change({ seats: moveSeats(st.seats, st.shape, st.rules.locks, kind), hidden: [] });
  }
  function show(key: string | undefined): void {
    if (key === undefined) return;
    st.hidden = st.hidden.filter(k => k !== key);
    pop = key;
    if (!st.hidden.length) revealEnd = now().getTime();
    playSound(ctx, st.hidden.length ? 'pop' : 'done');
    save();
  }
  function showAll(): void {
    st.hidden = [];
    pop = 'all';
    playSound(ctx, 'done');
    save();
  }
  function undo(): void {
    const p = past.pop();
    if (!p) return;
    Object.assign(st, p);
    picked = null;
    save();
  }
  function settleDown(): void {
    st.history = addHistory(st.history, { date: ymd(now()), shape: st.shape, seats: st.seats });
    playSound(ctx, 'done');
    save();
  }

  function tapSeat(key: string): void {
    if (editing) {
      const off = st.shape.off.includes(key) ? st.shape.off.filter(k => k !== key) : [...st.shape.off, key];
      return change({ shape: { ...st.shape, off } });
    }
    if (st.hidden.includes(key)) return show(key);
    if (picked === key) picked = null;
    else if (picked !== null && (st.seats[picked] ?? st.seats[key]) !== undefined) return change({ seats: swapSeats(st.seats, picked, key) });
    else picked = key;
    draw();
  }

  // 끌어서 바꾸기: 조금 움직이면 끌기, 아니면 그냥 누르기
  let dragged = false;
  function drag(seat: HTMLElement, key: string, e: PointerEvent): void {
    dragged = false;
    if (editing || st.hidden.length || e.button !== 0) return;
    const move = (m: PointerEvent) => {
      const dx = m.clientX - e.clientX, dy = m.clientY - e.clientY;
      if (!dragged && Math.hypot(dx, dy) < 10) return;
      dragged = true;
      seat.classList.add('dragging');
      seat.style.translate = `${dx}px ${dy}px`;
    };
    const end = (u: PointerEvent) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      if (!dragged) return;
      const target = u.type === 'pointerup' ? document.elementFromPoint(u.clientX, u.clientY)?.closest<HTMLElement>('.tool-seats [data-seat]')?.dataset.seat : undefined;
      if (target !== undefined && target !== key && !st.shape.off.includes(target)) change({ seats: swapSeats(st.seats, key, target) });
      else draw();
      setTimeout(() => { dragged = false; }); // 끌고 난 뒤 따라오는 click은 무시
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  }

  function seatEl(key: string, size: { w: number; h: number }, byId: Map<string, Student>): HTMLElement {
    const off = st.shape.off.includes(key);
    if (off && !editing) return h('div', { className: 'seat gone' });
    const who = byId.get(st.seats[key]);
    const covered = !off && st.hidden.includes(key);
    const seat = h('button', { type: 'button', className: 'seat', dataset: { seat: key } });
    const name = who ? labelOf(who) : '';
    if (off) { seat.classList.add('off'); seat.append(iconEl('plus')); seat.setAttribute('aria-label', '없앤 자리'); }
    else if (covered) { seat.classList.add('covered', 'hand', 'thin'); seat.append('?'); seat.setAttribute('aria-label', '아직 공개하지 않은 자리'); }
    else if (who) {
      seat.classList.add('hand', 'thin');
      seat.append(h('span', { className: 'name' }, name));
      if (isAway(who, ymd(now()))) { seat.classList.add('away'); seat.append(h('small', {}, '결석')); }
      seat.style.setProperty('--fs', String(nameSize(name, size.w, size.h)));
    } else { seat.classList.add('empty'); seat.setAttribute('aria-label', '빈자리'); }
    if (picked === key) seat.classList.add('picked');
    if (who && !covered && (pop === 'all' || pop === key)) seat.classList.add('pop');
    seat.setAttribute('aria-pressed', String(picked === key));
    seat.onclick = () => { if (!dragged) tapSeat(key); };
    if (who) seat.onpointerdown = e => drag(seat, key, e);
    return seat;
  }

  function stepper(name: string, action: string, value: number, max: number, set: (n: number) => void): HTMLElement {
    const minus = button('', () => set(value - 1), { icon: 'minus', action: `${action}-minus`, title: `${name} 줄이기` });
    const plus = button('', () => set(value + 1), { icon: 'plus', action: `${action}-plus`, title: `${name} 늘리기` });
    minus.disabled = value <= 1;
    plus.disabled = value >= max;
    return h('div', { className: 'seats-step' }, name, minus, h('b', {}, String(value)), plus);
  }

  function status(): string {
    if (left.length) return `자리가 ${left.length}개 모자라요: ${left.slice(0, 4).map(labelOf).join(', ')}${left.length > 4 ? ' …' : ''}`;
    if (st.hidden.length) return `남은 자리 ${st.hidden.length}개`;
    if (picked) return '바꿀 자리를 하나 더 눌러 주세요';
    const done = st.history.find(p => sameSeats(p.seats, st.seats));
    return done ? `${dayText(done.date)}에 확정한 자리예요` : '아직 확정하지 않은 자리예요';
  }

  function drawBar(): void {
    const covered = st.hidden.length > 0;
    const rules = button('선생님 규칙', () => privateView('규칙 보기', () => openRules(ctx, st, broken(), r => { st.rules = r; save(); return broken(); })), { icon: 'lock', action: 'rules' });
    if (!covered && broken().length) { rules.append(h('span', { className: 'seats-mark' }, '!')); rules.title = '확인할 것이 있어요'; }
    const shift = button('옮기기', () => openMove(move), { icon: 'redo', action: 'move', title: '섞지 않고 줄이나 분단을 차례로 옮겨요' });
    const shape = button('교실 모양', () => { editing = !editing; picked = null; draw(); }, { icon: 'grid', action: 'shape' });
    shape.setAttribute('aria-pressed', String(editing));
    const old = button('지난 자리', () => openPast(ctx, st, {
      use: p => change({ shape: p.shape, seats: p.seats, hidden: [] }),
      remove: p => { st.history = st.history.filter(x => x !== p); save(); },
    }), { icon: 'calendar', action: 'past' });
    const print = button('', () => { stopPrint(); stopPrint = printSeats(ctx, st, dayText(ymd(now()))); }, { icon: 'print', action: 'print', title: '자리표 인쇄' });
    // 공개하기 전에는 결과가 새어 나갈 수 있는 것을 잠근다
    for (const b of [rules, shape, shift, print]) b.disabled = covered;
    old.disabled = covered || !st.history.length;
    bar.replaceChildren(
      segmented('보는 쪽', [['student', '학생 눈'], ['teacher', '선생님 눈']] as const, st.view, v => { st.view = v; save(); }),
      ...(editing ? [segmented('학생이 칠판을 바라볼 때 창가', [['off', '표시 안 함'], ['left', '학생 왼쪽 창가'], ['right', '학생 오른쪽 창가']] as const,
        st.windowSide ?? 'off', v => { st.windowSide = v === 'off' ? undefined : v; save(); })] : [shift]),
      shape, ...(editing ? [] : [rules, old, print, soundButton(ctx)]));
  }

  function footer(): HTMLElement {
    const foot = h('div', { className: 'seats-foot' });
    const back = button('되돌리기', undo, { icon: 'undo', action: 'undo' });
    back.disabled = !past.length;
    const say = h('p', { className: `seats-status ${left.length ? 'warn' : ''}`, role: 'status' }, status());
    if (editing) {
      const set = (s: Partial<SeatState['shape']>) => change({ shape: { ...st.shape, ...s } });
      foot.append(
        stepper('분단', 'cols', st.shape.cols, MAX.cols, cols => set({ cols })),
        segmented('한 줄에', [['1', '한 명씩'], ['2', '짝꿍']] as const, String(st.shape.pair) as '1' | '2', v => { if (Number(v) !== st.shape.pair) set({ pair: v === '1' ? 1 : 2, off: [] }); }),
        stepper('줄', 'rows', st.shape.rows, MAX.rows, rows => set({ rows })),
        back, button('다 했어요', () => { editing = false; draw(); }, { icon: 'check', kind: 'primary', action: 'shape-done' }),
        left.length ? say : h('p', { className: 'seats-status' }, '자리를 누르면 없어지고, 다시 누르면 생겨요'));
    } else if (st.hidden.length) {
      foot.append(button('다음 자리 공개', () => show(nextHidden(st.hidden)), { icon: 'play', kind: 'primary', action: 'next' }),
        button('한꺼번에 공개', showAll, { action: 'show-all' }), back, say);
    } else {
      foot.append(button('섞기', mix, { icon: 'dice', kind: 'primary', action: 'mix' }),
        segmented('공개 방법', [['all', '바로 보기'], ['one', '하나씩 공개']] as const, st.reveal, v => { st.reveal = v; save(); }),
        back, button('확정하기', settleDown, { icon: 'check', action: 'confirm' }), say);
    }
    return foot;
  }

  function draw(): void {
    if (!ctx.store.get().roster.length) {
      bar.replaceChildren();
      stage.replaceChildren(rosterEmpty(ctx, () => { load(); draw(); }));
      return;
    }
    // 다시 그려도 키보드 초점은 같은 버튼에 둔다
    const on = document.activeElement instanceof HTMLElement && root.contains(document.activeElement) ? document.activeElement.dataset : {};
    const again = on.seat ? `[data-seat="${on.seat}"]` : on.action ? `[data-action="${on.action}"]` : on.value ? `[data-value="${on.value}"]` : '';
    const byId = students();
    drawBar();
    const room = drawRoom(st.shape, st.view, ctx.langs(), (key, size) => seatEl(key, size, byId));
    if (st.windowSide) {
      const left = (st.windowSide === 'left') !== (st.view === 'teacher');
      const board = room.querySelector('.seats-board')!;
      board.prepend(h('span', {}, left ? '창가' : '복도'));
      board.append(h('span', {}, left ? '복도' : '창가'));
    }
    room.classList.toggle('editing', editing);
    stage.replaceChildren(h('div', { className: 'seats-main' }, room), footer());
    pop = null;
    if (again) root.querySelector<HTMLElement>(again)?.focus();
  }

  const onKey = (e: KeyboardEvent) => {
    if (!ctx.store.get().roster.length || document.querySelector('.dialog-backdrop, .break-overlay')) return;
    const t = e.target instanceof HTMLElement ? e.target : null;
    if (t?.closest('input, textarea, select')) return;
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ' && !e.shiftKey) { e.preventDefault(); undo(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape' && (picked || editing)) { picked = null; editing = false; draw(); return; }
    if ((e.key !== ' ' && e.key !== 'Enter') || e.repeat || editing || t?.closest('button')) return;
    e.preventDefault();
    if (st.hidden.length) show(nextHidden(st.hidden));
    else if (now().getTime() - revealEnd > 3000) mix(); // 마지막 자리를 공개하고 한 번 더 눌러도 다시 섞이지 않게
  };

  load();
  draw();
  el.append(root);
  document.addEventListener('keydown', onKey);
  return () => { document.removeEventListener('keydown', onKey); stopPrint(); root.remove(); };
}

export default { mount: (el, ctx) => mountSeats(el, ctx) } satisfies FeatureModule;
