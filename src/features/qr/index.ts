import '../../ui/classroom.css';
import { classFriend } from '../../ui/tool';
// QR 크게 보기: 주소를 넣으면 아이들이 태블릿으로 찍을 수 있게 TV에 크게 띄운다. 만들기는 모두 이 컴퓨터 안에서 한다
import type { AppContext, FeatureModule } from '../../core/registry';
import type { Translatable } from '../../core/types';
import { h } from '../../core/dom';
import { readTool, writeTool } from '../../core/tools';
import { renderMulti } from '../../i18n/multi';
import { button, openDialog, toolFrame } from '../../ui/tool';
import { fixAddress, ITEMS_MAX, NAME_LEN, parseQr, qrSvg, shortAddress, TEXT_LEN } from './model';
import './qr.css';

const SCAN: Translatable = { ko: '카메라로 찍어 보세요', tr: { ru: 'Наведи камеру', vi: 'Quét bằng máy ảnh' } };

export function mountQr(el: HTMLElement, ctx: AppContext): () => void {
  const s = readTool(ctx, 'qr', parseQr);
  const save = () => writeTool(ctx, 'qr', s);
  const { root, bar, stage } = toolFrame('qr', 'qr', 'QR 크게 보기', ctx);
  let closeDialog = () => {};

  function dialog(id: string | null) {
    const item = s.items.find(x => x.id === id);
    const text = h('input', { value: item?.text ?? '', maxLength: TEXT_LEN, placeholder: 'https://…', className: 'qr-text', dataset: { field: 'text' } });
    const name = h('input', { value: item?.name ?? '', maxLength: NAME_LEN, placeholder: '예: 우리 반 패들렛', dataset: { field: 'name' } });
    const actions = h('div', { className: 'actions' });
    if (item) actions.append(button('지우기', () => {
      if (!confirm(`'${item.name || shortAddress(item.text)}'을(를) 지울까요?`)) return;
      s.items = s.items.filter(x => x !== item); s.current = s.items[0]?.id ?? '';
      save(); closeDialog(); build();
    }, { kind: 'danger', icon: 'trash', action: 'delete-qr' }));
    const done = () => {
      const value = fixAddress(text.value);
      if (!value) { text.focus(); return; }
      const next = { id: item?.id ?? crypto.randomUUID(), name: name.value.trim(), text: value };
      if (item) s.items[s.items.indexOf(item)] = next; else s.items.unshift(next);
      s.current = next.id;
      save(); closeDialog(); build();
    };
    text.onkeydown = name.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) done(); };
    actions.append(button('취소', () => closeDialog(), { kind: 'quiet' }), button('저장', done, { kind: 'primary', icon: 'check', action: 'save-qr' }));
    closeDialog = openDialog(item ? 'QR 고치기' : 'QR 만들기', h('label', { className: 'qr-field' }, '주소나 글', text), h('label', { className: 'qr-field' }, '이름 (없어도 돼요)', name), actions);
  }

  function build() {
    const item = s.items.find(x => x.id === s.current) ?? s.items[0];
    const add = button('QR 만들기', () => dialog(null), { icon: 'plus', action: 'new-qr' });
    add.disabled = s.items.length >= ITEMS_MAX;
    if (add.disabled) add.title = `${ITEMS_MAX}개까지 만들 수 있어요. 안 쓰는 것은 지워 주세요.`;
    bar.replaceChildren(...(item ? [button('고치기·지우기', () => dialog(item.id), { icon: 'pencil', action: 'edit-qr' }), add] : []));
    if (!item) return stage.replaceChildren(h('div', { className: 'tool-empty' }, classFriend(ctx, 'read', 'qr'), h('p', {}, '아이들이 들어갈 주소를 넣어 주세요.'),
      button('QR 만들기', () => dialog(null), { kind: 'primary', icon: 'plus', action: 'new-qr' })));
    const code = h('div', { className: 'qr-code' });
    code.innerHTML = qrSvg(item.text);
    const list = h('div', { className: 'qr-list' }, ...(s.items.length > 1 ? s.items : []).map(x => {
      const b = h('button', { type: 'button', className: x === item ? 'selected' : '', dataset: { qr: x.id }, onclick: () => { s.current = x.id; save(); build(); } }, x.name || shortAddress(x.text));
      b.setAttribute('aria-pressed', String(x === item));
      return b;
    }));
    const address = shortAddress(item.text);
    stage.replaceChildren(h('div', { className: 'qr-main' }, h('div', { className: 'qr-box hand focal' }, code),
      h('div', { className: 'qr-side' }, ...(item.name ? [h('h2', {}, item.name)] : []), renderMulti(SCAN, ctx.langs(), 'qr-scan'),
        h('p', { className: `qr-address ${address.length > 36 ? 'long' : ''}` }, address), list)));
  }

  build();
  el.replaceChildren(root);
  return () => { closeDialog(); el.replaceChildren(); };
}

export default { mount: mountQr } satisfies FeatureModule;
