import '../../ui/classroom.css';
import { classFriend } from '../../ui/tool';
// 제출 확인: 가정통신문·숙제를 낸 친구를 눌러 표시한다. 순위나 벌 없이 '몇 명 냈는지'만 크게 보여 준다
import type { AppContext, FeatureModule } from '../../core/registry';
import type { Translatable } from '../../core/types';
import { isAway, labelOf } from '../../core/roster';
import { h } from '../../core/dom';
import { readTool, writeTool } from '../../core/tools';
import { ymd } from '../../dashboard/day';
import { renderMulti } from '../../i18n/multi';
import { button, openDialog, openRosterDialog, rosterEmpty, soundButton, toolFrame } from '../../ui/tool';
import { playSound } from '../../ui/sound';
import { iconEl } from '../../ui/icons';
import { countOf, leftText, listOf, LISTS_MAX, NAME_LEN, parseCheck, toggleDone } from './model';
import '../../ui/foot.css';
import './check.css';

const T = {
  ask: { ko: '냈으면 말해 주세요', tr: { ru: 'Сдай и скажи', vi: 'Nộp rồi thì nói nhé' } },
  all: { ko: '모두 냈어요!', tr: { ru: 'Все сдали!', vi: 'Tất cả đã nộp!' } },
} satisfies Record<string, Translatable>;
const PRESETS = ['가정통신문', '숙제', '일기장', '수학 익힘책', '독서 기록장', '준비물'];

export function mountCheck(el: HTMLElement, ctx: AppContext, now: () => Date = () => new Date()): () => void {
  const s = readTool(ctx, 'check', parseCheck);
  const save = () => writeTool(ctx, 'check', s);
  const { root, bar, stage } = toolFrame('check', 'check', '제출 확인', ctx);
  let closeDialog = () => {};
  let noteTimer = 0;

  function listDialog(id: string | null) {
    const list = s.lists.find(x => x.id === id);
    const name = h('input', { value: list?.name ?? '', maxLength: NAME_LEN, placeholder: '예: 체험학습 동의서', dataset: { field: 'name' } });
    const countOnly = h('input', { type: 'checkbox', checked: list?.countOnly ?? false, dataset: { field: 'count-only' } });
    const actions = h('div', { className: 'actions' });
    if (list) actions.append(button('지우기', () => {
      if (!confirm(`'${list.name}' 기록을 지울까요?`)) return;
      s.lists = s.lists.filter(x => x !== list); s.current = s.lists[0]?.id ?? '';
      save(); closeDialog(); build();
    }, { kind: 'danger', icon: 'trash', action: 'delete-list' }));
    const done = () => {
      const text = name.value.replace(/\s+/g, ' ').trim();
      if (!text) { name.focus(); return; }
      if (list) { list.name = text; list.countOnly = countOnly.checked; }
      else { const next = { id: crypto.randomUUID(), name: text, date: ymd(now()), done: [], countOnly: countOnly.checked }; s.lists.push(next); s.current = next.id; }
      save(); closeDialog(); build();
    };
    name.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) done(); };
    actions.append(button('취소', () => closeDialog(), { kind: 'quiet' }), button('저장', done, { kind: 'primary', icon: 'check', action: 'save-list' }));
    closeDialog = openDialog(list ? '이름 고치기' : '무엇을 걷을까요?', h('div', { className: 'row' }, name),
      h('label', { className: 'row' }, countOnly, '인원만 보기'),
      ...(list ? [] : [h('div', { className: 'row' }, ...PRESETS.map(p => button(p, () => { name.value = p; done(); })))]), actions);
  }

  function build() {
    const roster = ctx.store.get().roster;
    const today = ymd(now());
    const list = listOf(s);
    const add = button('걷을 것 더하기', () => listDialog(null), { icon: 'plus', action: 'new-list' });
    add.disabled = s.lists.length >= LISTS_MAX;
    if (add.disabled) add.title = `${LISTS_MAX}개까지 만들 수 있어요. 다 걷은 것은 지워 주세요.`;
    bar.replaceChildren(...(list ? [add] : []), button('명단', () => openRosterDialog(ctx, build), { icon: 'group', action: 'roster-edit' }), soundButton(ctx));
    if (!roster.length) return stage.replaceChildren(rosterEmpty(ctx, build));
    if (!list) return stage.replaceChildren(h('div', { className: 'tool-empty' }, classFriend(ctx, 'read', 'check'), h('p', {}, '무엇을 걷을까요?'), button('걷을 것 더하기', () => listDialog(null), { kind: 'primary', icon: 'plus', action: 'new-list' })));

    const tabs = h('div', { className: 'check-tabs' }, ...s.lists.map(l => {
      const c = countOf(l, roster, today);
      const b = h('button', { type: 'button', className: l === list ? 'selected' : '', dataset: { list: l.id }, onclick: () => { s.current = l.id; save(); build(); } },
        h('b', {}, l.name), h('span', {}, `${l.date ? `${Number(l.date.slice(5, 7))}/${Number(l.date.slice(8))} · ` : ''}${c.done}/${c.all}`));
      b.setAttribute('aria-pressed', String(l === list));
      return b;
    }));

    const cols = roster.length > 30 ? 7 : roster.length > 20 ? 6 : 5;
    const grid = h('div', { className: 'check-grid' }, ...[...roster].sort((a, b) => a.no - b.no).map(x => {
      const on = list.done.includes(x.id);
      const away = !on && isAway(x, today);
      const b = h('button', { type: 'button', className: `check-cell ${on ? 'on' : ''} ${away ? 'away' : ''} ${!s.numbers && labelOf(x).length > 4 ? 'long' : ''}`, dataset: { student: x.id }, onclick: () => {
        if (toggleDone(list, x.id)) playSound(ctx, countOf(list, roster, today).left.length ? 'tick' : 'done');
        save(); build();
      } }, on ? iconEl('check') : '', h('span', {}, s.numbers ? `${x.no}번` : labelOf(x)), away ? h('small', {}, '결석') : '');
      b.setAttribute('aria-pressed', String(on));
      return b;
    }));
    grid.style.setProperty('--cols', String(cols));
    grid.style.setProperty('--rows', String(Math.ceil(roster.length / cols)));

    const c = countOf(list, roster, today);
    const fill = h('i');
    fill.style.width = `${c.all ? c.done / c.all * 100 : 0}%`;
    const head = h('div', { className: 'check-head hand focal' }, h('h2', {}, list.name),
      h('p', { className: 'check-count' }, h('strong', {}, String(c.done)), ` / ${c.all}명`), h('div', { className: 'check-track' }, fill),
      renderMulti(c.all && !c.left.length ? T.all : T.ask, ctx.langs(), 'check-say'));
    head.setAttribute('role', 'status');

    const toggle = button(list.countOnly ? '제출판 열기' : '인원만 보기', () => {
      list.countOnly = !list.countOnly;
      save(); build();
      stage.querySelector<HTMLElement>('[data-action="count-only"]')?.focus();
    }, { action: 'count-only' });
    const edit = button('항목 편집', () => listDialog(list.id), { icon: 'pencil', action: 'edit-list' });
    if (list.countOnly) {
      stage.replaceChildren(tabs, h('div', { className: 'check-total' }, head), h('div', { className: 'foot' }, edit, toggle));
      return;
    }
    const note = h('span', { className: 'foot-note', role: 'status' }, s.numbers ? '번호를 눌러 체크해요' : '이름을 눌러 체크해요');
    const copy = button('미제출자 이름 복사', () => {
      const text = leftText(list, c.left);
      const say = (m: string) => { note.textContent = m; clearTimeout(noteTimer); noteTimer = window.setTimeout(() => { note.textContent = ''; }, 4000); };
      if (!navigator.clipboard) return say('이 브라우저에서는 복사할 수 없어요');
      navigator.clipboard.writeText(text).then(() => say('복사했어요. 메신저나 메모에 붙여 넣으세요.'), () => say('복사하지 못했어요'));
    }, { action: 'copy' });
    copy.disabled = !c.left.length;
    const numbers = h('input', { type: 'checkbox', checked: s.numbers, dataset: { field: 'numbers' }, onchange: () => { s.numbers = numbers.checked; save(); build(); } });
    stage.replaceChildren(tabs, h('div', { className: 'check-main' }, head, grid),
      h('div', { className: 'foot' }, edit, copy, h('label', {}, numbers, '번호로 보기'), toggle, note));
  }

  build();
  el.replaceChildren(root);
  return () => { clearTimeout(noteTimer); closeDialog(); el.replaceChildren(); };
}

export default { mount: (el, ctx) => mountCheck(el, ctx) } satisfies FeatureModule;
