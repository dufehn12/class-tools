import type { Stage } from '../../../core/types';
import { liveTheme, captions, ease, INK } from './types';

// 조용히 피는 꽃: 조용한 시간이 쌓일수록 씨앗 → 싹 → 잎 → 꽃봉오리 → 활짝, 그다음 둘레에 꽃이 하나씩 더 핀다.
// 시끄러우면 자라기만 멈추고(바람·비), 절대 줄어들지 않는다. 화면을 닫으면 처음부터.
const RATE = [1, 0.5, 0, 0];   // 단계별 자라는 빠르기(조용한 1초 = 1)
const SWAY = [1.2, 2.5, 7, 13]; // 단계별 흔들림(도)
const clamp = (v: number) => Math.min(1, Math.max(0, v));

export const grow = (g: number, dtMs: number, stage: Stage) => g + (dtMs / 1000) * RATE[stage];

// 쌓인 조용한 시간(초) → 자란 정도. 2분쯤 큰 꽃이 활짝, 그 뒤 50초마다 꽃이 하나씩 더
export function growth(g: number) {
  return {
    seed: g < 6,
    stem: clamp((g - 4) / 70), leafL: clamp((g - 18) / 12), leafR: clamp((g - 38) / 12),
    bud: clamp((g - 70) / 12), bloom: clamp((g - 84) / 30),
    extra: [0, 1, 2, 3].map(i => clamp((g - 150 - i * 50) / 25)),
  };
}

const S = (w = 5) => `stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;
const PETAL = 'M0 0C-26-20-24-78 0-92 24-78 26-20 0 0Z';

function plant(stem: number, leafL: number, leafR: number, bud: number, bloom: number, color: [string, string], height: number): string {
  if (stem <= 0) return '';
  const h = height * stem, top = -h;
  const leaf = (y: number, k: number, flip: number) => k <= 0 ? '' :
    `<path transform="translate(0 ${y.toFixed(1)}) scale(${(flip * k).toFixed(3)} ${k.toFixed(3)})" d="M0 0C-30-42-100-44-124-12-92 12-42 14 0 0Z" fill="#7fcf95" ${S(4.5)}/>
     <path transform="translate(0 ${y.toFixed(1)}) scale(${(flip * k).toFixed(3)} ${k.toFixed(3)})" d="M-8-4C-40-16-70-18-96-12" fill="none" stroke="#5fb27a" stroke-width="3.5" stroke-linecap="round"/>`;
  const stemD = `M0 0C10 ${(top * 0.35).toFixed(1)}-12 ${(top * 0.7).toFixed(1)} 0 ${top.toFixed(1)}`;
  const open = 0.35 + 0.65 * bloom;
  const head = bloom > 0
    ? `<g transform="translate(0 ${top.toFixed(1)}) scale(${(0.25 + 0.75 * bloom).toFixed(3)})">
        ${[0, 1, 2, 3, 4, 5, 6, 7].map(i => `<path transform="rotate(${i * 45 + 22.5}) scale(${open.toFixed(3)} 1)" d="${PETAL}" fill="${color[i % 2]}" ${S(4.5)}/>`).join('')}
        <circle r="30" fill="#ffd75e" ${S(4.5)}/>
        <g fill="#e8a93a"><circle cx="-9" cy="-6" r="3.6"/><circle cx="9" cy="-4" r="3.6"/><circle cx="0" cy="9" r="3.6"/></g>
      </g>`
    : bud > 0
      ? `<g transform="translate(0 ${top.toFixed(1)}) scale(${bud.toFixed(3)})"><path d="M0 4C-24-8-22-50 0-66 22-50 24-8 0 4Z" fill="#7fcf95" ${S(4.5)}/><path d="M-8-44C-4-56 4-56 8-44" fill="none" stroke="${color[1]}" stroke-width="6" stroke-linecap="round"/></g>`
      : `<g transform="translate(0 ${top.toFixed(1)})"><path d="M0 0C-20-6-30-22-26-30-12-30-2-18 0 0ZM0 0C20-6 30-22 26-30 12-30 2-18 0 0Z" fill="#a9dfa0" ${S(3.5)}/></g>`;
  return `<path d="${stemD}" fill="none" ${S(17)}/><path d="${stemD}" fill="none" stroke="#7fcf95" stroke-width="9" stroke-linecap="round"/>
    ${leaf(top * 0.4, leafL, 1)}${leaf(top * 0.62, leafR, -1)}${head}`;
}

const EXTRAS: { x: number; y: number; k: number; color: [string, string] }[] = [
  { x: 430, y: 748, k: 0.78, color: ['#fff0b0', '#ffd75e'] },
  { x: 1170, y: 748, k: 0.82, color: ['#cfe7f6', '#9fcdec'] },
  { x: 230, y: 812, k: 0.66, color: ['#ffe1c7', '#f6b98a'] },
  { x: 1380, y: 812, k: 0.7, color: ['#e6dcf5', '#c6b3ea'] },
];

export const flower = liveTheme('flower', { ko: '조용히 피는 꽃', tr: { ru: 'Цветок тишины', vi: 'Bông hoa yên lặng' } }, wrap => {
  wrap.innerHTML = `<svg class="scene" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <rect x="-120" y="0" width="1840" height="900" fill="#cfe7f6"/>
  <g transform="translate(1270 170)">
    <g class="fl-rays" stroke="#ffd75e" stroke-width="10" stroke-linecap="round">${[0, 1, 2, 3, 4, 5, 6, 7].map(i => `<path transform="rotate(${i * 45})" d="M0-92V-122"/>`).join('')}</g>
    <circle r="66" fill="#ffd75e" ${S()}/>
  </g>
  <g fill="#fff" stroke="${INK}" stroke-width="5" stroke-linejoin="round" filter="url(#ct-wobble-sm)">
    <path d="M214 190C182 190 178 148 212 144 212 108 262 98 282 124 298 88 362 90 370 132 412 126 426 176 394 190Z"/>
    <path transform="translate(560 30) scale(.7)" d="M214 190C182 190 178 148 212 144 212 108 262 98 282 124 298 88 362 90 370 132 412 126 426 176 394 190Z"/>
  </g>
  <path class="fl-cloud" d="M1150 210C1110 210 1106 160 1146 154 1146 110 1206 98 1228 128 1246 84 1324 86 1334 136 1384 128 1402 190 1364 210Z" fill="#e3e9f0" ${S()}/>
  <g class="fl-rain" stroke="#6fb5e6" stroke-width="6" stroke-linecap="round">
    ${Array.from({ length: 34 }, (_, i) => `<path d="M${-60 + i * 50} ${(i * 97) % 300}l-14 34"/>`).join('')}
  </g>
  <path d="M-120 900V640C200 600 420 650 800 640 1180 630 1400 590 1720 620V900Z" fill="#a9d8b4" ${S()}/>
  <path d="M-120 900V720C300 690 600 730 900 716 1200 702 1450 700 1720 724V900Z" fill="#d6f0dc" ${S()}/>
  <path d="M640 712C700 668 900 668 960 712Z" fill="#c99a74" ${S()}/>
  <ellipse class="fl-seed" cx="800" cy="686" rx="16" ry="11" fill="#8a5a3a" ${S(4)}/>
  <g class="fl-extras">${EXTRAS.map(e => `<g class="fl-extra" transform="translate(${e.x} ${e.y}) scale(${e.k})"></g>`).join('')}</g>
  <g class="fl-main" transform="translate(800 700)"></g>
  <g class="fl-fly"><g class="fl-wings">
    <path d="M0 0C-18-30-46-26-42-4-38 12-14 12 0 0Z" fill="#f7b3c4" ${S(4)}/><path d="M0 0C18-30 46-26 42-4 38 12 14 12 0 0Z" fill="#f7b3c4" ${S(4)}/>
  </g><path d="M0-12V12" ${S(6)}/></g>
</svg>${captions(['', '쉿, 꽃이 천천히 자라요', '바람이 불어서 자라기를 멈췄어요', '비바람이 불어요! 쉿…'])}`;

  const main = wrap.querySelector<SVGGElement>('.fl-main')!;
  const extras = [...wrap.querySelectorAll<SVGGElement>('.fl-extra')];
  const seed = wrap.querySelector<SVGElement>('.fl-seed')!;
  const fly = wrap.querySelector<SVGGElement>('.fl-fly')!, wings = wrap.querySelector<SVGGElement>('.fl-wings')!;
  const say = wrap.querySelector<HTMLElement>('.theme-caption[data-show="0"]')!;
  let g = 0, drawn = -1, sway = SWAY[0];

  const draw = () => {
    const p = growth(g);
    main.innerHTML = plant(p.stem, p.leafL, p.leafR, p.bud, p.bloom, ['#ffd9e1', '#f7b3c4'], 330);
    extras.forEach((el, i) => { const k = p.extra[i]; el.innerHTML = plant(k, clamp(k * 2 - 0.4), clamp(k * 2 - 0.8), clamp(k * 3 - 1.4), clamp(k * 2.2 - 1.2), EXTRAS[i].color, 300); });
    seed.style.opacity = p.seed ? '1' : '0';
    fly.style.opacity = p.bloom >= 1 ? '' : '0';
    say.textContent = p.extra[0] > 0 ? '꽃밭이 생겨요' : p.bloom >= 1 ? '꽃이 활짝 피었어요' : p.stem > 0 ? '조용하면 꽃이 자라요' : '조용하면 씨앗이 싹 터요';
  };
  draw();

  return {
    frame(dt, stage, now) {
      const t = now / 1000;
      g = grow(g, dt, stage);
      if (Math.floor(g * 4) !== drawn) { drawn = Math.floor(g * 4); draw(); } // 1초에 4번만 다시 그림
      sway = ease(sway, SWAY[stage], dt, 800, 3000);
      const fast = stage >= 2 ? 2.6 : 0.8;
      main.setAttribute('transform', `translate(800 700) scale(1.35) rotate(${(sway * Math.sin(t * fast)).toFixed(2)})`);
      extras.forEach((el, i) => el.setAttribute('transform', `translate(${EXTRAS[i].x} ${EXTRAS[i].y}) scale(${EXTRAS[i].k}) rotate(${(sway * 1.2 * Math.sin(t * fast + i)).toFixed(2)})`));
      const fx = 800 + 260 * Math.sin(t * 0.45), fy = 250 + 60 * Math.sin(t * 0.9);
      fly.setAttribute('transform', `translate(${fx.toFixed(1)} ${fy.toFixed(1)}) scale(1.6)`);
      wings.setAttribute('transform', `scale(${(0.35 + 0.65 * Math.abs(Math.sin(t * 7))).toFixed(3)} 1)`);
    },
  };
});
