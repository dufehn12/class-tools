import type { Stage, Translatable } from '../../../core/types';

export interface ThemeOpts { mascot: string } // 오늘의 캐릭터 id
export interface ThemeInstance { setStage(stage: Stage): void; destroy(): void }
export interface NoiseTheme { id: string; title: Translatable; create(host: HTMLElement, opts?: ThemeOpts): ThemeInstance }

// SVG 한 장 + data-stage 로 CSS가 연출하는 테마. 요소의 data-show="0 1" 은 그 단계에서만 보인다.
export function svgTheme(id: string, title: Translatable, svg: (o: ThemeOpts) => string): NoiseTheme {
  return {
    id, title,
    create(host, opts = { mascot: 'nagano' }) {
      const wrap = document.createElement('div');
      wrap.className = `theme theme-${id}`;
      wrap.dataset.stage = '0';
      wrap.innerHTML = svg(opts);
      host.append(wrap);
      return { setStage: s => { wrap.dataset.stage = String(s); }, destroy: () => wrap.remove() };
    },
  };
}
