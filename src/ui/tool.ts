// 새 도구들이 함께 쓰는 화면 틀: 위 한 줄(제목 + 버튼) + 큰 무대. 모양은 tool.css
import type { AppContext } from '../core/registry';
import { h } from '../core/dom';
import { iconEl } from './icons';
import { numberRoster, parseRoster, rosterText } from '../core/roster';
import './tool.css';
import { toolArt } from './toolArt';
import { lessonFriend, mascotSvg, type MascotOpts } from './mascots';

export function classFriend(ctx: AppContext, pose: MascotOpts['pose'], tool: string) {
  const friend = h('span', { className: 'class-friend', ariaHidden: 'true' });
  friend.innerHTML = mascotSvg(lessonFriend(ctx.store.get().mascot, new Date(), tool), { pose });
  return friend;
}

// 화면 가운데 이미 친구가 있으면 제목에는 도구 그림만 쓴다.
const poses: Record<string, MascotOpts['pose']> = {
  clock: 'sit', dictation: 'quiet', chosung: 'read', numbers: 'sit', seats: 'sit',
  jobs: 'play', words: 'read', score: 'play', notice: 'read', check: 'sit', qr: 'sit',
};

export function toolFrame(id: string, icon: string, title: string, ctx?: AppContext): { root: HTMLElement; bar: HTMLElement; stage: HTMLElement } {
  const bar = h('div', { className: 'tool-actions' });
  const stage = h('div', { className: 'tool-stage' });
  const root = h('section', { className: `tool tool-${id}` },
    h('header', { className: 'tool-bar' }, h('h1', { className: 'tool-title' }, iconEl(icon), title), bar), stage);
  if (ctx) {
    root.classList.add('classroom');
    const head = root.querySelector('.tool-title')!;
    if (poses[id]) head.replaceChildren(classFriend(ctx, poses[id], id), title);
    else head.replaceChildren(toolArt(icon, 'lesson-art'), title);
  }
  return { root, bar, stage };
}

export function button(label: string, onclick: () => void, o: { icon?: string; kind?: 'primary' | 'quiet' | 'danger'; action?: string; title?: string } = {}): HTMLButtonElement {
  const b = h('button', { type: 'button', className: `btn ${o.kind ?? ''}`.trim(), onclick });
  if (o.icon) b.append(iconEl(o.icon));
  if (label) b.append(label);
  if (o.action) b.dataset.action = o.action;
  if (o.title) { b.title = o.title; b.setAttribute('aria-label', o.title); }
  return b;
}

// 여러 개 중 하나 고르기 (알약 묶음)
export function segmented<T extends string>(name: string, options: readonly (readonly [T, string])[], value: T, onpick: (v: T) => void): HTMLElement {
  const box = h('div', { className: 'segmented' });
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', name);
  for (const [v, label] of options) {
    const b = h('button', { type: 'button', className: v === value ? 'selected' : '', dataset: { value: v }, onclick: () => onpick(v) }, label);
    b.setAttribute('aria-pressed', String(v === value));
    box.append(b);
  }
  return box;
}

export function soundButton(ctx: AppContext): HTMLButtonElement {
  const b = h('button', { type: 'button', className: 'btn quiet', dataset: { action: 'sound' } });
  const draw = () => {
    const on = ctx.store.get().sound;
    b.replaceChildren(iconEl(on ? 'speaker' : 'mute'));
    b.title = on ? '효과음 끄기' : '효과음 켜기';
    b.setAttribute('aria-label', b.title);
  };
  b.onclick = () => { ctx.store.update(s => { s.sound = !s.sound; }); draw(); };
  draw();
  return b;
}

// 창 하나. Esc·바깥 누르기·[취소]로 닫힌다. 반환값 = 닫기
export function openDialog(title: string, ...kids: (Node | string)[]): () => void {
  const back = h('div', { className: 'dialog-backdrop tool-dialog' });
  const before = document.activeElement as HTMLElement | null;
  const close = () => { window.removeEventListener('hashchange', close); back.remove(); document.removeEventListener('keydown', onKey, true); before?.focus?.(); };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  const box = h('div', { className: 'dialog hand', role: 'dialog', ariaModal: 'true', ariaLabel: title }, h('h2', {}, title), ...kids);
  back.append(box);
  back.onclick = e => { if (e.target === back) close(); };
  document.addEventListener('keydown', onKey, true);
  window.addEventListener('hashchange', close);
  document.body.append(back);
  box.querySelector<HTMLElement>('input, textarea, button')?.focus();
  return close;
}

// 화면 복제를 감지할 수 없으므로 확인을 받은 뒤에만 내용을 만든다.
export function privateView(label: string, show: () => void): void {
  const close = openDialog('선생님만 보는 내용이에요',
    h('p', { className: 'hint' }, 'TV에도 이 창이 보여요. 화면 공유를 멈춘 뒤 열어 주세요.'),
    h('div', { className: 'actions' },
      button('취소', () => close(), { kind: 'quiet' }),
      button(label, () => { close(); show(); }, { kind: 'primary', icon: 'lock', action: 'reveal-private' })));
}

// 명단 넣기 창: 이름 붙여 넣기 또는 번호만 만들기
export function openRosterDialog(ctx: AppContext, onsave: () => void = () => {}): void {
  const old = ctx.store.get().roster;
  const area = h('textarea', { rows: 12, value: rosterText(old), placeholder: '1 김하나\n2 이두리\n(엑셀에서 복사해 붙여 넣어도 돼요)', dataset: { field: 'roster' } });
  const count = h('input', { type: 'number', min: '1', max: '40', value: String(old.length || 24), dataset: { field: 'roster-count' } });
  const save = (list: ReturnType<typeof parseRoster>) => { ctx.store.update(s => { s.roster = list; }); close(); onsave(); };
  const close = openDialog('우리 반 명단',
    h('p', { className: 'hint' }, '한 줄에 한 명씩 적어요. 이 컴퓨터와 백업 파일에만 저장되고 인터넷에 올라가지 않아요.'),
    area,
    h('div', { className: 'row' }, '이름 없이 번호만: 1번부터 ', count, '번까지 ',
      button('번호로 만들기', () => {
        const n = Math.min(40, Math.max(1, Math.floor(Number(count.value)) || 0));
        if (old.some(s => s.name) && !confirm('지금 명단의 이름이 사라져요. 번호로 바꿀까요?')) return;
        save(numberRoster(n, old));
      }, { action: 'roster-numbers' })),
    h('div', { className: 'actions' }, button('취소', () => close(), { kind: 'quiet' }),
      button('저장', () => save(parseRoster(area.value, ctx.store.get().roster)), { kind: 'primary', icon: 'check', action: 'roster-save' })));
}

// 명단이 비었을 때 무대에 놓는 안내
export function rosterEmpty(ctx: AppContext, onsave: () => void): HTMLElement {
  return h('div', { className: 'tool-empty' }, h('p', {}, '먼저 우리 반 명단을 넣어 주세요.'),
    button('명단 넣기', () => openRosterDialog(ctx, onsave), { kind: 'primary', icon: 'group', action: 'roster' }));
}
