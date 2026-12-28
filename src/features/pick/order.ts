// 발표 순서: 친구나 모둠을 한꺼번에 섞어 순서표를 만들고, 한 차례씩 넘긴다
import type { AppContext } from '../../core/registry';
import type { Translatable } from '../../core/types';
import { h } from '../../core/dom';
import { labelOf, presentStudents, shuffle, type Rnd } from '../../core/roster';
import { readTool, writeTool } from '../../core/tools';
import { renderMulti } from '../../i18n/multi';
import { iconEl } from '../../ui/icons';
import { playSound } from '../../ui/sound';
import { button, segmented } from '../../ui/tool';
import { parseGroupsState } from '../groups/logic';
import { onActionKey } from './keys';
import { nameWidth, orderCols, packPick, parsePickAll, type Order } from './logic';

const READY: Translatable = { ko: '발표 순서를 정해 볼까요?', tr: { ru: 'Определим порядок?', vi: 'Chọn thứ tự nhé?' } };
const NOW: Translatable = { ko: '지금 차례예요', tr: { ru: 'Сейчас отвечает', vi: 'Đến lượt bạn' } };
const END: Translatable = { ko: '모두 발표했어요!', tr: { ru: 'Все ответили!', vi: 'Tất cả đã xong!' } };

// 모둠이 아직 없을 때의 안내
export const noGroups = () => h('div', { className: 'tool-empty' }, h('p', {}, '먼저 모둠 짜기에서 모둠을 만들어 주세요.'),
  button('모둠 짜기로 가기', () => { location.hash = '#/f/groups'; }, { kind: 'primary', icon: 'group', action: 'go-groups' }));

export function mountOrder(stage: HTMLElement, ctx: AppContext, { today, rnd }: { today: () => string; rnd: Rnd }): () => void {
  const load = () => readTool(ctx, 'pick', parsePickAll).order;
  const set = (o: Partial<Order>) => { writeTool(ctx, 'pick', packPick({ ...readTool(ctx, 'pick', parsePickAll), order: { ...load(), ...o } })); draw(); };
  const items = (of: Order['of']) => new Map(of === 'group'
    ? readTool(ctx, 'groups', parseGroupsState).groups.map((g, i) => [`g${i}`, g.name] as const)
    : ctx.store.get().roster.map(s => [s.id, labelOf(s)] as const));

  function mix(): void {
    const { of } = load();
    const ids = of === 'group' ? [...items(of).keys()] : presentStudents(ctx.store.get(), today()).map(s => s.id);
    if (!ids.length) return;
    set({ ids: shuffle(ids, rnd), at: 0 });
    playSound(ctx, 'pop');
  }
  // 지워진 친구를 뺀 순서표. at은 저장된 목록에서의 자리라 함께 옮긴다
  function live(): Order & { names: string[] } {
    const o = load(), all = items(o.of);
    return { ...o, ids: o.ids.filter(id => all.has(id)), at: o.ids.slice(0, o.at).filter(id => all.has(id)).length, names: o.ids.flatMap(id => all.get(id) ?? []) };
  }
  function go(at: number): void {
    const { ids } = live();
    if (at < 0 || at > ids.length) return;
    set({ ids, at });
    playSound(ctx, at === ids.length ? 'done' : 'pop');
  }
  const next = () => { const { ids, at } = live(); if (!ids.length) mix(); else if (at < ids.length) go(at + 1); };

  function draw(): void {
    const focus = stage.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.action : '';
    const { of, ids, at, names } = live();
    const who = segmented('누구의 순서', [['student', '친구 한 명씩'], ['group', '모둠끼리']] as const, of, v => { if (v !== of) set({ of: v, ids: [], at: 0 }); });
    const mixBtn = (label: string, primary: boolean) => button(label, () => {
      if (at > 0 && at < ids.length && !confirm('순서를 처음부터 다시 정할까요?')) return;
      mix();
    }, { icon: 'dice', kind: primary ? 'primary' : undefined, action: 'order-mix' });
    if (of === 'group' && !items(of).size) { stage.replaceChildren(h('div', { className: 'order' }, noGroups(), h('div', { className: 'order-foot' }, who))); return; }
    const main = h('div', { className: 'order-now hand focal' });
    const foot = h('div', { className: 'order-foot' });
    const kids: HTMLElement[] = [main];
    if (!ids.length) {
      main.append(renderMulti(READY, ctx.langs()));
      main.style.flex = '1';
      foot.append(mixBtn('순서 정하기', true), who);
    } else {
      const done = at >= ids.length;
      if (!done) main.append(h('b', {}, `${at + 1}. ${names[at]}`));
      main.append(renderMulti(done ? END : NOW, ctx.langs()));
      const { cols, size } = orderCols(ids.length, Math.max(3, ...names.map(nameWidth)));
      const list = h('ol', { className: 'order-list' }, ...names.map((name, i) => {
        const b = h('button', { type: 'button', className: i === at ? 'now' : i < at ? 'done' : '', title: '누르면 이 차례로 가요', dataset: { action: `turn-${i}` }, onclick: () => go(i) },
          h('i', {}, String(i + 1)), h('span', {}, name));
        if (i < at) b.append(iconEl('check'));
        if (i === at) b.setAttribute('aria-current', 'true');
        return h('li', {}, b);
      }));
      list.style.fontSize = `calc(var(--u) * ${size.toFixed(2)})`;
      list.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;
      list.style.gridTemplateRows = `repeat(${Math.ceil(ids.length / cols)}, minmax(0, 1fr))`;
      kids.push(list);
      const back = button('앞 차례로', () => go(at - 1), { icon: 'undo', action: 'order-back' });
      back.disabled = !at;
      const on = button('다음 차례', next, { icon: 'play', kind: 'primary', action: 'order-next' });
      on.disabled = done;
      foot.append(on, back, mixBtn('다시 섞기', false), who);
    }
    stage.replaceChildren(h('div', { className: 'order' }, ...kids, foot));
    if (focus) stage.querySelector<HTMLElement>(`[data-action="${focus}"]`)?.focus();
  }

  draw();
  return onActionKey(next);
}
