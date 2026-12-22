// 설정 화면의 틀: 왼쪽 탭·찾기·저장 표시와, 바뀐 칸만 초점과 스크롤을 지키며 다시 그리는 일
import type { AppContext } from '../core/registry';
import type { Settings } from '../core/types';
import { h } from '../core/dom';
import { iconEl } from '../ui/icons';

export const TABS = [
  { id: 'class', icon: 'school', name: '우리 반' },
  { id: 'day', icon: 'calendar', name: '하루' },
  { id: 'screen', icon: 'star', name: '화면' },
  { id: 'tools', icon: 'grid', name: '도구' },
  { id: 'backup', icon: 'book', name: '백업' },
] as const;
type TabId = (typeof TABS)[number]['id'];

export interface SectionDef {
  id: string;
  tab: TabId;
  title: string;
  words?: string; // 제목에 없지만 찾을 때 떠올릴 말
  deps(s: Settings): unknown; // 이 값이 바뀔 때만 다시 그린다
  build(s: Settings): (Node | string)[];
}

export interface Frame {
  save(fn: (s: Settings) => void): void;
  erase(what: string, fn: (s: Settings) => void): void; // 지우고 [되돌리기]를 보여 준다
  rebuild(id: string): void;
  say(text: string): void;
  destroy(): void;
}

// [되돌리기]가 되살리는 것: 이 화면에서 지울 수 있는 목록들
const LISTS = ['bellSchedule', 'timetable', 'subjects', 'phrases', 'lastExtras', 'events', 'hiddenEvents', 'weekly', 'favorites'] as const;
const FOCUSABLE = 'input, select, textarea, button';
const squash = (t: string) => t.replace(/\s+/g, '').toLowerCase();

let lastTab: TabId = 'class'; // 창을 닫을 때까지 마지막 탭을 기억한다

// makeDefs는 save 같은 틀의 동작을 받아 칸 목록을 만든다
export function createFrame(el: HTMLElement, ctx: AppContext, makeDefs: (f: Frame) => SectionDef[]): Frame {
  const status = h('div', { className: 'settings-status', role: 'status' });
  const query = h('input', { type: 'search', placeholder: '설정 찾기', ariaLabel: '설정 찾기', dataset: { field: 'search' } });
  const nav = h('nav', { className: 'settings-tabs', ariaLabel: '설정 묶음' });
  const panel = h('div', { className: 'settings-panel' });
  const none = h('p', { className: 'settings-none', hidden: true }, '찾는 설정이 없어요. 다른 말로 찾아 보세요.');
  el.append(h('div', { className: 'settings' },
    h('div', { className: 'settings-side' }, h('h1', {}, iconEl('gear'), '설정'),
      h('label', { className: 'settings-search' }, iconEl('search'), query), nav, status),
    panel));

  // ── 저장 표시
  const say = (text: string, bad = false) => {
    status.classList.toggle('bad', bad);
    status.replaceChildren(h('span', {}, bad ? '' : iconEl('check'), text));
  };
  let own = false;
  const save = (fn: (s: Settings) => void): boolean => {
    own = true;
    try { ctx.store.update(fn); say('저장됐어요'); return true; }
    catch { say('저장하지 못했어요. 저장 공간을 확인해 주세요.', true); return false; }
    finally { own = false; }
  };
  const erase = (what: string, fn: (s: Settings) => void) => {
    const s = ctx.store.get();
    const before = structuredClone(Object.fromEntries(LISTS.map(k => [k, s[k]])));
    if (!save(fn)) return;
    say(`${what} 지웠어요`);
    status.append(h('button', { type: 'button', className: 'btn', dataset: { action: 'undo' },
      onclick: () => { if (save(st => { Object.assign(st, before); })) say('되돌렸어요'); } }, iconEl('undo'), '되돌리기'));
  };

  // ── 칸 그리기
  const keyOf = (x: HTMLElement) => JSON.stringify([x.dataset, x.closest<HTMLElement>('.row')?.dataset]);
  const typing = (box: HTMLElement) => {
    const a = document.activeElement;
    return box.contains(a) && (a instanceof HTMLInputElement || a instanceof HTMLTextAreaElement) && a.value !== focusValue;
  };
  let focusValue = '';

  const draw = (part: Part) => {
    const s = ctx.store.get();
    const top = panel.scrollTop;
    const active = part.box.contains(document.activeElement) ? document.activeElement as HTMLElement : null;
    const key = active && keyOf(active);
    const index = active ? [...part.box.querySelectorAll(FOCUSABLE)].indexOf(active) : -1;
    const caret = active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement ? active.selectionStart : null;
    part.sig = JSON.stringify(part.def.deps(s));
    part.box.replaceChildren(h('h2', {}, part.def.title), ...part.def.build(s));
    if (active) {
      const all = [...part.box.querySelectorAll<HTMLElement>(FOCUSABLE)];
      const same = all.filter(x => keyOf(x) === key);
      const next = same.length === 1 ? same[0] : all[Math.min(index, all.length - 1)];
      next?.focus({ preventScroll: true });
      if (caret !== null && same.length === 1) (next as HTMLInputElement).setSelectionRange(caret, caret);
    }
    panel.scrollTop = top;
  };

  // 바깥(자동 백업 등)에서 온 변화는 지금 쓰고 있는 칸을 건드리지 않고, 다 쓴 뒤에 그린다
  const flush = (force = false) => {
    clearTimeout(timer);
    timer = 0;
    const s = ctx.store.get();
    for (const p of parts) if (JSON.stringify(p.def.deps(s)) !== p.sig && (force || !typing(p.box))) draw(p);
  };
  // 입력 칸을 고치고 바로 다른 버튼을 누르면, 그 사이에 다시 그려져 누른 것이 사라진다: 손을 뗀 뒤에 그린다
  let timer = 0;
  let changing = false;
  let pressed = false;
  const later = () => { clearTimeout(timer); timer = window.setTimeout(flush, pressed ? 400 : 0); };
  const release = () => { if (!pressed) return; pressed = false; if (timer) later(); };
  panel.addEventListener('pointerdown', () => { pressed = true; }, true);
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  panel.addEventListener('change', e => { changing = true; focusValue = (e.target as HTMLInputElement).value; later(); }, true);
  panel.addEventListener('change', () => { changing = false; });
  panel.addEventListener('focusin', e => { focusValue = (e.target as HTMLInputElement).value ?? ''; });
  panel.addEventListener('focusout', later);
  const unsub = ctx.store.subscribe(() => { if (changing) later(); else flush(own); });

  // ── 탭과 찾기
  const show = () => {
    const q = squash(query.value);
    const hit = (text: string) => squash(text).includes(q);
    let found: Part[] = q ? parts.filter(p => hit(`${p.def.title} ${p.def.words ?? ''}`)) : parts.filter(p => p.def.tab === lastTab);
    if (q && !found.length) found = parts.filter(p => hit((p.box.textContent ?? '')
      + [...p.box.querySelectorAll<HTMLInputElement>('input:not([type]), textarea')].map(i => i.value).join('\n')));
    for (const p of parts) p.box.hidden = !found.includes(p);
    none.hidden = found.length > 0;
    for (const b of nav.querySelectorAll('button')) {
      const on = !q && b.dataset.tab === lastTab;
      b.classList.toggle('selected', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    }
    panel.scrollTop = 0;
  };
  query.oninput = show;
  query.onkeydown = e => { if (e.key === 'Escape' && query.value) { query.value = ''; show(); } };
  for (const t of TABS) nav.append(h('button', { type: 'button', className: `tab-${t.id}`, dataset: { tab: t.id },
    onclick: () => { lastTab = t.id; query.value = ''; show(); } }, iconEl(t.icon), t.name));

  const frame: Frame = {
    save, erase, say,
    rebuild: id => { const p = parts.find(x => x.def.id === id); if (p) draw(p); },
    destroy: () => {
      clearTimeout(timer);
      unsub();
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
    },
  };
  type Part = { def: SectionDef; box: HTMLElement; sig: string };
  const parts: Part[] = makeDefs(frame).map(def => ({ def, sig: '',
    box: h('section', { className: `hand thin tab-${def.tab}`, dataset: { section: def.id } }) }));
  parts.forEach(draw);
  panel.append(...parts.map(p => p.box), none);
  show();
  return frame;
}
