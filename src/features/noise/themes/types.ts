import type { Stage, Translatable } from '../../../core/types';

export interface ThemeInstance { setStage(stage: Stage): void; destroy(): void }
export interface NoiseTheme { id: string; title: Translatable; create(host: HTMLElement): ThemeInstance }

// SVG 한 장 + data-stage 로 CSS가 연출하는 테마. 요소의 data-show="0 1" 은 그 단계에서만 보인다.
export function svgTheme(id: string, title: Translatable, svg: string): NoiseTheme {
  return {
    id, title,
    create(host) {
      const wrap = document.createElement('div');
      wrap.className = `theme theme-${id}`;
      wrap.dataset.stage = '0';
      wrap.innerHTML = svg;
      host.append(wrap);
      return { setStage: s => { wrap.dataset.stage = String(s); }, destroy: () => wrap.remove() };
    },
  };
}
