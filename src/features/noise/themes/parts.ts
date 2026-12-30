import { noiseAsset } from './types';

// 배경 위에 따로 얹어 움직이는 부품. 자리는 1920×1080 그림 기준 px, 회전 중심(ox·oy)은 부품 상자 안의 %.
// show: 그 단계에서만 보임(없으면 늘 보임), move: frame()에서 찾아 움직일 이름
export interface Part { file: string; x: number; y: number; w: number; ox?: number; oy?: number; show?: string; move?: string }

const pct = (n: number, total: number) => `${((n / total) * 100).toFixed(3)}%`;

export const partHtml = (p: Part) =>
  `<img class="tp-part"${p.show ? ` data-show="${p.show}"` : ''}${p.move ? ` data-move="${p.move}"` : ''} src="${noiseAsset(p.file)}" alt="" decoding="async" ` +
  `style="left:${pct(p.x, 1920)};top:${pct(p.y, 1080)};width:${pct(p.w, 1920)};transform-origin:${p.ox ?? 50}% ${p.oy ?? 100}%"/>`;

// 맑은 배경 위에 흐린 배경을 겹친다. 흐린 정도는 themes.css가 단계마다 정한다
export const skyHtml = (clear: string, gray: string) =>
  `<img class="tp-bg" src="${noiseAsset(clear)}" alt="" decoding="async"/>` +
  `<img class="tp-bg tp-gray" data-show="1 2 3" src="${noiseAsset(gray)}" alt="" decoding="async"/>`;

export const movers = (wrap: HTMLElement, name: string) => [...wrap.querySelectorAll<HTMLElement>(`[data-move="${name}"]`)];
export const setCss = (els: HTMLElement[], css: string) => els.forEach(el => { el.style.transform = css; });
export const isReduced = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// 그림을 하나라도 못 불러오면 예전 배경 한 장으로 돌아간다
export function fallback(wrap: HTMLElement, oldBg: string): void {
  const useOld = () => {
    if (wrap.classList.contains('tp-old')) return;
    wrap.classList.add('tp-old');
    wrap.querySelector('.scene-stage')!.insertAdjacentHTML('afterbegin', `<img class="tp-bg tp-old-bg" src="${noiseAsset(oldBg)}" alt="" decoding="async"/>`);
  };
  wrap.querySelectorAll('.tp-bg, .tp-part').forEach(el => el.addEventListener('error', useOld));
}
