// 도감: 달 기지와 공룡 박물관에서 모은 것을 보여 준다. 오른쪽 작은 판(최근에 찾은 것, 모은 수)과 전체를 펼친 창
import type { AppContext } from '../../core/registry';
import { h } from '../../core/dom';
import { readTool, writeTool } from '../../core/tools';
import { button, openDialog } from '../../ui/tool';
import { emptyBag, parseBag, type Bag, type Keeper } from './themes/collect';
import { FINDS } from './themes/finds';
import { noiseAsset } from './themes/types';

const toolId = (id: string) => `noise-bag-${id}`;
const load = (ctx: AppContext, id: string): Bag => readTool(ctx, toolId(id), raw => parseBag(raw, FINDS[id].names.length));

export const clearBag = (ctx: AppContext, id: string) => writeTool(ctx, toolId(id), emptyBag());

// 테마가 모은 것을 읽고 쓰는 통로. 모으지 않는 테마면 undefined
export const keeperFor = (ctx: AppContext, id: string, onsave: () => void): Keeper | undefined => FINDS[id] && {
  load: () => load(ctx, id),
  save: bag => { writeTool(ctx, toolId(id), bag); onsave(); },
};

export function albumCard(ctx: AppContext, onopen: () => void) {
  const pic = h('img', { alt: '' }), name = h('span', { className: 'noise-find-name' }), count = h('b');
  const el = h('button', { type: 'button', className: 'noise-find', hidden: true, title: '도감 펼치기', dataset: { action: 'album' }, onclick: onopen },
    name, pic, count);
  let shown = '';
  return {
    el,
    render(id: string) {
      const set = FINDS[id];
      el.hidden = !set;
      if (!set) { shown = ''; return; }
      const { got } = load(ctx, id), last = got.at(-1);
      const key = `${id}:${got.length}`;
      if (key === shown) return;
      const isNew = shown === `${id}:${got.length - 1}`; // 보는 앞에서 하나 늘었을 때만 커졌다 돌아온다
      shown = key;
      pic.hidden = last === undefined;
      if (last !== undefined) pic.src = noiseAsset(set.file(last));
      name.textContent = last === undefined ? `${set.title} 도감` : set.names[last];
      count.textContent = `${got.length} / ${set.names.length}`;
      el.classList.remove('new');
      if (isNew) { void el.offsetWidth; el.classList.add('new'); }
    },
  };
}

export function openAlbum(ctx: AppContext, id: string, onreset: () => void): () => void {
  const set = FINDS[id], { got } = load(ctx, id);
  const cells = set.names.map((_, n) => {
    const has = got.includes(n);
    return h('li', { className: `album-cell${has ? ' has' : ''}` },
      h('img', { src: noiseAsset(set.file(n)), alt: '', loading: 'lazy' }), h('span', {}, has ? set.names[n] : '?'));
  });
  const hint = got.length === set.names.length ? '모두 모았어요! 조용히 하면 계속 다시 만날 수 있어요.'
    : got.length ? '흐린 그림은 아직 못 찾은 것이에요. 조용히 하면 하나씩 나와요.' : '조용히 하면 하나씩 나와요.';
  const done = button('닫기', () => close(), { kind: 'primary', action: 'album-close' });
  const close = openDialog(`${set.title} 도감 ${got.length} / ${set.names.length}`,
    h('p', { className: 'hint' }, hint, id === 'moon' ? ' 실제 별자리가 아니라 상상으로 만든 별자리예요.' : ''),
    h('ul', { className: `album album-${id}` }, ...cells),
    h('div', { className: 'actions' },
      button('처음부터 다시 모으기', () => {
        if (!confirm(`모은 ${set.title} ${got.length}개가 사라져요. 처음부터 다시 모을까요?`)) return;
        close();
        onreset();
      }, { kind: 'quiet', action: 'album-reset' }),
      done));
  done.focus({ preventScroll: true });
  const box = done.closest('.dialog');
  if (box) box.scrollTop = 0; // 첫 칸부터 보이게
  return close;
}
