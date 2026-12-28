// 도구 모음 화면(#/tools): 도구를 네 묶음으로 보여 주고, 별을 눌러 첫 화면에 꺼내 둔다.
import type { AppContext, FeatureDef, FeatureModule, ToolGroup } from '../core/registry';
import type { Settings } from '../core/types';
import { h } from '../core/dom';
import { openBreakLazy } from '../core/shell';
import { iconEl } from '../ui/icons';
import './tools.css';

export const MAX_FAVORITES = 5;
const GROUPS: [ToolGroup, string][] = [['lesson', '수업 진행'], ['play', '공부·놀이'], ['pick', '뽑기·모둠'], ['class', '학급 살림']];

// 첫 화면에 꺼낸 도구: 고른 순서대로, 없어진 도구와 겹친 것은 빼고 최대 5개
export function favoritesOf(s: Settings, features: FeatureDef[]): FeatureDef[] {
  return [...new Set(s.favorites)].map(id => features.find(f => f.id === id)).filter(f => !!f).slice(0, MAX_FAVORITES);
}

export function toolsPage(features: FeatureDef[], openBreak = openBreakLazy): FeatureModule {
  return {
    mount(el: HTMLElement, ctx: AppContext) {
      const count = h('p', { className: 'tools-count', role: 'status' });
      const stars = new Map<string, HTMLButtonElement>();

      const draw = (full = false) => {
        const on = favoritesOf(ctx.store.get(), features);
        for (const [id, b] of stars) {
          const picked = on.some(f => f.id === id);
          b.setAttribute('aria-pressed', String(picked));
          b.title = picked ? '첫 화면에서 빼기' : '첫 화면에 꺼내기';
        }
        count.classList.toggle('full', full);
        count.textContent = full ? `첫 화면에는 ${MAX_FAVORITES}개까지 꺼낼 수 있어요. 다른 별을 먼저 꺼 주세요.`
          : `별을 누르면 첫 화면에 나와요 (${on.length}/${MAX_FAVORITES})`;
      };
      const toggle = (id: string) => {
        const ids = favoritesOf(ctx.store.get(), features).map(f => f.id);
        if (!ids.includes(id) && ids.length >= MAX_FAVORITES) return draw(true);
        ctx.store.update(s => { s.favorites = ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id]; });
        draw(); // 구독이 이미 그렸어도 '꽉 찼어요' 안내를 지운다
      };

      const inside = (icon: string, name: string, desc: string) =>
        [h('span', { className: 'tile-icon' }, iconEl(icon)), h('span', { className: 'tile-text' }, h('b', {}, name), h('span', {}, desc))];
      const tile = (f: FeatureDef) => {
        const star = h('button', { type: 'button', className: 'tile-star', ariaLabel: `${f.title.ko} 첫 화면에 꺼내기`, dataset: { star: f.id }, onclick: () => toggle(f.id) }, iconEl('star'));
        stars.set(f.id, star);
        return h('div', { className: 'tile' }, h('a', { href: `#/f/${f.id}`, className: 'tile-open' }, ...inside(f.icon, f.title.ko, f.desc ?? '')), star);
      };
      const breakTile = () => h('div', { className: 'tile' }, h('button', { type: 'button', className: 'tile-open', dataset: { action: 'break' }, onclick: () => openBreak(ctx) },
        ...inside('cup', '쉬는 시간', '남은 시간과 할 일을 크게')));

      const page = h('section', { className: 'tools-page' },
        h('header', { className: 'tools-head' }, h('h1', {}, iconEl('grid'), '도구 모음'), count),
        ...GROUPS.map(([id, name]) => {
          // 묶음이 안 적힌 도구도 빠지지 않게 학급 살림에 둔다
          const list = features.filter(f => (f.group ?? 'class') === id).map(tile);
          if (id === 'lesson') list.push(breakTile());
          return h('section', { className: `tools-group hand ${id}` }, h('h2', {}, name), h('div', { className: 'tools-grid' }, ...list));
        }));
      el.append(page);
      draw();
      const unsub = ctx.store.subscribe(() => draw());
      return () => { unsub(); page.remove(); };
    },
  };
}
