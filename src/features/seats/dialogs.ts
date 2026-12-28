// 자리 바꾸기의 교사 창: 규칙(고정·앞자리·떨어뜨리기·지난번 피하기), 지난 자리 보기, 인쇄
import type { AppContext } from '../../core/registry';
import type { Student } from '../../core/types';
import { h } from '../../core/dom';
import { labelOf } from '../../core/roster';
import { iconEl } from '../../ui/icons';
import { button, openDialog, segmented } from '../../ui/tool';
import { drawRoom, nameSize } from './room';
import { dayText, type Broken, type Past, type Rules, type SeatState } from './rules';

const nameMap = (ctx: AppContext) => new Map(ctx.store.get().roster.map(s => [s.id, s]));

// 누를 수 없는 작은 자리표
function plainRoom(p: Pick<Past, 'shape' | 'seats'>, view: SeatState['view'], byId: Map<string, Student>): HTMLElement {
  return drawRoom(p.shape, view, [], (key, size) => {
    if (p.shape.off.includes(key)) return h('div', { className: 'seat gone' });
    const who = byId.get(p.seats[key]);
    const name = who ? labelOf(who) : '';
    const seat = h('div', { className: who ? 'seat' : 'seat empty' }, h('span', { className: 'name' }, name));
    seat.style.setProperty('--fs', String(nameSize(name, size.w, size.h)));
    return seat;
  });
}

function wide(body: HTMLElement): void { body.closest('.dialog')?.classList.add('seats-dialog'); }

const KIND: Record<Broken['kind'], string> = { apart: '떨어뜨릴 짝이 가까이 있어요', near: '도우미 짝이 떨어져 있어요', front: '앞자리가 아니에요', mate: '전에 짝이었어요', seat: '지난번과 자리가 같아요' };
type Tab = 'lock' | 'front' | 'near' | 'apart' | 'last';

export function openRules(ctx: AppContext, st: SeatState, broken: Broken[], save: (r: Rules) => Broken[]): void {
  const roster = ctx.store.get().roster;
  const byId = nameMap(ctx);
  const nameOf = (id: string) => labelOf(byId.get(id)!);
  const known = (id: string) => byId.has(id);
  let rules = st.rules;
  let tab: Tab = 'lock';
  const body = h('div', { className: 'seats-rules' });

  const set = (r: Partial<Rules>) => { rules = { ...rules, ...r }; broken = save(rules); draw(); };
  const toggle = (list: string[], id: string) => list.includes(id) ? list.filter(x => x !== id) : [...list, id];

  const tabs: Record<Tab, () => (Node | string)[]> = {
    lock: () => [h('p', { className: 'hint' }, '자물쇠를 채운 학생은 섞어도 지금 자리에 그대로 있어요. 자리를 눌러 채우고 풀어요.'),
      drawRoom(st.shape, st.view, [], (key, size) => {
        const who = byId.get(st.seats[key]);
        if (!who) return h('div', { className: st.shape.off.includes(key) ? 'seat gone' : 'seat empty' });
        const on = rules.locks.includes(who.id);
        const seat = h('button', { type: 'button', className: `seat ${on ? 'locked' : ''}`, dataset: { lock: who.id }, onclick: () => set({ locks: toggle(rules.locks, who.id) }) });
        if (on) seat.append(iconEl('lock'));
        seat.append(h('span', { className: 'name' }, labelOf(who)));
        seat.setAttribute('aria-pressed', String(on));
        seat.style.setProperty('--fs', String(nameSize(labelOf(who), size.w - (on ? 2.6 : 0), size.h)));
        return seat;
      })],
    front: () => [h('p', { className: 'hint' }, '눈이 나쁜 학생처럼 앞줄에 앉아야 하는 학생을 눌러 주세요.'),
      h('div', { className: 'seats-chips' }, ...roster.map(s => {
        const on = rules.front.includes(s.id);
        const b = h('button', { type: 'button', className: `seats-chip ${on ? 'on' : ''}`, dataset: { front: s.id }, onclick: () => set({ front: toggle(rules.front, s.id) }) });
        if (on) b.append(iconEl('check'));
        b.append(labelOf(s));
        b.setAttribute('aria-pressed', String(on));
        return b;
      }))],
    near: () => pairTab('near', st.shape.pair === 2 ? '두 학생을 짝꿍으로 앉혀요. 우리말이 서툰 친구 옆에 도와줄 친구를 앉힐 때 써요.' : '두 학생을 바로 옆이나 앞뒤에 앉혀요. 우리말이 서툰 친구 곁에 도와줄 친구를 앉힐 때 써요.'),
    apart: () => pairTab('apart', '두 학생을 옆자리와 앞뒤 자리에 앉히지 않아요. 통로 건너 옆자리도 피해요.'),
    last: () => {
      const check = (field: 'newSeat' | 'newMate', text: string) => h('label', { className: 'seats-check' },
        h('input', { type: 'checkbox', checked: rules[field], dataset: { field }, onchange: e => set({ [field]: (e.target as HTMLInputElement).checked }) }), text);
      const back = segmented('짝을 견줄 기록', [['1', '지난번만'], ['3', '지난 3번'], ['10', '지난 10번']] as const, (rules.back ?? 1) >= 10 ? '10' : (rules.back ?? 1) > 1 ? '3' : '1', v => set({ back: Number(v) }));
      return [h('p', { className: 'hint' }, st.history.length ? `마지막으로 확정한 ${dayText(st.history[0].date)} 자리와 견줘요.` : '자리를 정한 뒤 [확정하기]를 눌러 두면 다음에 섞을 때 견줘요.'),
        check('newSeat', '지난번과 같은 자리 피하기'), check('newMate', '전에 짝이었던 친구 피하기'),
        ...(rules.newMate ? [h('div', { className: 'seats-check' }, back, `확정한 기록 ${st.history.length}개가 있어요`)] : [])];
    },
  };

  // 두 학생을 골라 넣는 칸: 도우미 짝과 떨어뜨리기가 함께 쓴다
  function pairTab(kind: 'near' | 'apart', hint: string): (Node | string)[] {
    const pick = (field: string, first: string) => {
      const s = h('select', { ariaLabel: first, dataset: { field } }, h('option', { value: '' }, first), ...roster.map(x => h('option', { value: x.id }, `${x.no}번 ${x.name}`.trim())));
      return s;
    };
    const a = pick(`${kind}-a`, '한 학생'), b = pick(`${kind}-b`, '다른 학생');
    const add = () => {
      if (!a.value || !b.value || a.value === b.value || [...rules.apart, ...rules.near ?? []].some(p => p.includes(a.value) && p.includes(b.value))) return;
      set({ [kind]: [...rules[kind] ?? [], [a.value, b.value]] });
    };
    const pairs = (rules[kind] ?? []).filter(p => p.every(known));
    return [h('p', { className: 'hint' }, hint),
      h('div', { className: 'row' }, a, b, button('넣기', add, { icon: 'plus', action: `${kind}-add` })),
      h('div', { className: 'seats-chips' }, ...pairs.map(p => h('span', { className: 'seats-chip on' }, `${nameOf(p[0])} · ${nameOf(p[1])}`,
        button('', () => set({ [kind]: (rules[kind] ?? []).filter(x => x !== p) }), { icon: 'close', kind: 'quiet', action: `${kind}-remove`, title: '빼기' }))))];
  }

  function result(): HTMLElement {
    if (!broken.length) return h('div', { className: 'seats-result ok' }, iconEl('check'), '지금 자리는 규칙을 모두 지켰어요');
    const kinds = (Object.keys(KIND) as Broken['kind'][]).filter(k => broken.some(b => b.kind === k));
    return h('div', { className: 'seats-result' }, h('b', {}, '지금 자리에서 못 지킨 규칙'),
      ...kinds.map(k => h('div', {}, `${KIND[k]}: ${broken.filter(b => b.kind === k).map(b => b.ids.map(nameOf).join('·')).join(', ')}`)));
  }

  function draw(): void {
    const had = body.contains(document.activeElement) ? { ...(document.activeElement as HTMLElement).dataset } : null;
    body.replaceChildren(result(),
      segmented('규칙', [['lock', '고정 자리'], ['front', '앞자리'], ['near', '도우미 짝'], ['apart', '떨어뜨리기'], ['last', '지난번 피하기']] as const, tab, t => { tab = t; draw(); }),
      h('div', { className: 'seats-tab' }, ...tabs[tab]()));
    for (const [k, v] of Object.entries(had ?? {})) body.querySelector<HTMLElement>(`[data-${k}="${v}"]`)?.focus();
  }
  draw();
  const close = openDialog('선생님 규칙', h('p', { className: 'hint' }, '아이들 화면에는 나오지 않아요. TV를 잠깐 끄고 여는 것이 좋아요. 다음에 섞을 때부터 지켜요.'),
    body, h('div', { className: 'actions' }, button('닫기', () => close(), { kind: 'primary', action: 'rules-close' })));
  wide(body);
}

export function openPast(ctx: AppContext, st: SeatState, on: { use(p: Past): void; remove(p: Past): void }): void {
  const byId = nameMap(ctx);
  const body = h('div', { className: 'seats-past' });
  let i = 0;
  const draw = () => {
    const p = st.history[i];
    if (!p) return close();
    body.replaceChildren(
      h('div', { className: 'seats-dates' }, ...st.history.map((x, n) => {
        const b = h('button', { type: 'button', className: `seats-chip ${n === i ? 'on' : ''}`, dataset: { past: String(n) }, onclick: () => { i = n; draw(); } }, dayText(x.date));
        b.setAttribute('aria-pressed', String(n === i));
        return b;
      })),
      plainRoom(p, st.view, byId));
  };
  const close = openDialog('지난 자리', body, h('div', { className: 'actions' },
    button('이 기록 지우기', () => {
      const p = st.history[i];
      if (!confirm(`${dayText(p.date)} 자리 기록을 지울까요? 되돌릴 수 없어요.`)) return;
      on.remove(p);
      i = 0;
      draw();
    }, { kind: 'danger', icon: 'trash', action: 'past-remove' }),
    button('이 자리로 앉기', () => { on.use(st.history[i]); close(); }, { icon: 'seat', action: 'past-use' }),
    button('닫기', () => close(), { kind: 'primary' })));
  draw();
  wide(body);
}

// 섞지 않고 차례로 옮기기
export function openMove(run: (kind: 'row' | 'col') => void): void {
  const go = (kind: 'row' | 'col') => () => { close(); run(kind); };
  const close = openDialog('차례로 옮기기', h('p', { className: 'hint' }, '섞지 않고 그대로 옮겨요. 고정한 학생은 움직이지 않아요.'),
    h('div', { className: 'seats-move' },
      button('한 줄씩 뒤로', go('row'), { action: 'move-row' }), h('span', {}, '맨 뒷줄은 맨 앞으로 와요'),
      button('옆 분단으로', go('col'), { action: 'move-col' }), h('span', {}, '끝 분단은 첫 분단으로 가요')),
    h('div', { className: 'actions' }, button('취소', () => close(), { kind: 'quiet' })));
}

// 자리표만 A4 가로로. 화면에는 보이지 않는 종이를 붙였다가 인쇄가 끝나면 뗀다. 반환값 = 바로 떼기
export function printSeats(ctx: AppContext, st: SeatState, day: string): () => void {
  const sheet = h('div', { className: 'seats-print' },
    h('h1', {}, `${ctx.store.get().classroom.name} 자리표`.trim(), h('small', {}, day)), plainRoom(st, st.view, nameMap(ctx)));
  const clear = () => { sheet.remove(); window.removeEventListener('afterprint', clear); };
  document.body.append(sheet);
  window.addEventListener('afterprint', clear);
  window.print();
  return clear;
}
