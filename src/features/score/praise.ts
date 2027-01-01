// 친구 칭찬: 칭찬할 일을 고르고 이름을 누르면 크게 보여 준다. 누가 몇 번 받았는지는 선생님 기록 창에만 있다
import type { AppContext } from '../../core/registry';
import type { Translatable } from '../../core/types';
import { h } from '../../core/dom';
import { isAway, labelOf } from '../../core/roster';
import { renderMulti } from '../../i18n/multi';
import { mascotFor, mascotSvg } from '../../ui/mascots';
import { privateView, button, openDialog, rosterEmpty } from '../../ui/tool';
import { nameWidth } from '../pick/logic';
import { WHYS, whyText, type ScoreState } from './model';

const READY: Translatable = { ko: '오늘은 누구를 칭찬할까요?', tr: { ru: 'Кого сегодня похвалим?', vi: 'Hôm nay khen bạn nào?' } };

interface Acts { today(): string; save(): void; undo(): void; rebuild(): void; give(id: string): void }

// 반환값 = 바뀐 뒤 다시 그리기
export function buildPraise(stage: HTMLElement, ctx: AppContext, s: ScoreState, on: Acts): () => void {
  if (!ctx.store.get().roster.length) { stage.replaceChildren(rosterEmpty(ctx, on.rebuild)); return () => {}; }
  const now = h('div', { className: 'praise-now hand focal' });
  const whys = h('div', { className: 'praise-whys' });
  const names = h('div', { className: 'praise-names' });
  const undoBtn = button('되돌리기', on.undo, { icon: 'undo', action: 'undo' });
  const warm = h('input', { type: 'checkbox', checked: s.praise.warm, dataset: { field: 'warm' }, onchange: () => { s.praise.warm = warm.checked; on.save(); } });
  stage.replaceChildren(h('div', { className: 'praise-row' }, now, h('div', { className: 'praise-side hand' }, whys, names)),
    h('div', { className: 'score-foot' }, undoBtn, button('칭찬 기록', () => privateView('칭찬 기록 보기', openLog), { icon: 'book', action: 'praise-log' }), h('label', { className: 'praise-warm' }, warm, '온도계도 함께 올리기')));

  function openLog(): void {
    const { roster } = ctx.store.get();
    const day = on.today();
    const list = h('div', { className: 'praise-list' });
    const drawList = () => list.replaceChildren(...roster.map(st => {
      const mine = s.praise.log.filter(x => x.id === st.id);
      const n = mine.filter(x => x.day === day).length;
      const box = h('span', { className: mine.length ? '' : 'none' }, labelOf(st), h('b', {}, `${mine.length}번${n ? ` (오늘 ${n})` : ''}`));
      box.title = WHYS.flatMap(w => { const k = mine.filter(x => x.why === w.id).length; return k ? `${w.text.ko} ${k}번` : []; }).join(', ');
      return box;
    }));
    drawList();
    const shut = button('닫기', () => close(), { kind: 'primary' });
    const close = openDialog('칭찬 기록', h('p', { className: 'hint' }, '노란 칸은 아직 칭찬을 못 받은 친구예요. 이름에 마우스를 올리면 무엇으로 칭찬했는지 나와요.'), list,
      h('div', { className: 'actions' }, button('기록 지우기', () => {
        if (!confirm('친구 칭찬 기록을 모두 지울까요? 되돌릴 수 없어요. 온도계는 그대로예요.')) return;
        s.praise.log = [];
        on.save(); drawList(); paint();
      }, { kind: 'danger', icon: 'trash', action: 'praise-clear' }), shut));
    shut.focus(); // Enter가 지우기를 누르지 않게
  }

  function drawWhys(): void {
    whys.replaceChildren(...WHYS.map(w => {
      const b = h('button', { type: 'button', dataset: { why: w.id }, onclick: () => { s.praise.why = w.id; on.save(); drawWhys(); whys.querySelector<HTMLElement>(`[data-why="${w.id}"]`)?.focus(); } }, w.text.ko);
      b.setAttribute('aria-pressed', String(s.praise.why === w.id));
      return b;
    }));
  }

  const { roster, mascot } = ctx.store.get();
  const cols = roster.length > 30 ? 6 : roster.length > 20 ? 5 : 4;
  names.style.setProperty('--cols', String(cols));
  names.style.gridTemplateColumns = 'repeat(var(--cols), minmax(0, 1fr))';
  names.append(...roster.map(st => {
    const b = h('button', { type: 'button', dataset: { praise: st.id }, title: labelOf(st), onclick: () => on.give(st.id) }, labelOf(st));
    b.style.setProperty('--letters', String(Math.max(3, nameWidth(labelOf(st))) + 0.6));
    b.disabled = isAway(st, on.today());
    return b;
  }));

  let shown: number | null = null;
  function paint(): void {
    const last = s.praise.log.at(-1);
    const st = last?.day === on.today() ? roster.find(x => x.id === last.id) : undefined;
    undoBtn.disabled = !s.praise.log.length;
    now.classList.remove('pop');
    if (!st) {
      const art = document.createElement('template');
      art.innerHTML = mascotSvg(mascotFor(mascot, new Date(`${on.today()}T12:00`))); // 고정 그림
      now.replaceChildren(art.content, renderMulti(READY, ctx.langs()));
    } else {
      const name = h('b', {}, labelOf(st));
      name.style.fontSize = `calc(var(--u) * ${Math.max(4, Math.min(11, 38 / nameWidth(labelOf(st)))).toFixed(2)})`;
      now.replaceChildren(name, renderMulti(whyText(last!.why), ctx.langs()));
      if (shown !== null && s.praise.log.length > shown) { void now.offsetWidth; now.classList.add('pop'); }
    }
    shown = s.praise.log.length;
  }
  drawWhys();
  return paint;
}
