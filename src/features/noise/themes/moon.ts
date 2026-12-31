import type { Stage } from '../../../core/types';
import { Collector } from './collect';
import { STARS, findName } from './finds';
import { liveTheme, captions, ease, noiseAsset } from './types';
import { fallback, isReduced, movers, partHtml, setCss, type Part } from './parts';

// 달 기지: 조용하면 탐사 로봇이 전지판을 활짝 펴고, 별자리 50가지 가운데 하나가 90초 동안 무작위로 하늘에 그려진다.
// 하늘에는 최근에 찾은 여섯 개가 남고, 도감을 채울수록 은하수가 밝아진다. 시끄러우면 그리던 별자리가 일부 지워진다.
// 시끄러워질수록 전지판을 V자로 세우고, 접고, 땅에 앉아 기다린다. 다른 테마와 달리 조용할 때 가장 많이 움직인다.
export const STAR_MS = 90000;

// 별자리 자리(% 는 한가운데). 목소리 표지, 시간판, 로봇을 피한다
const SPOTS = [
  { x: 28, y: 21 }, { x: 41, y: 20 }, { x: 54, y: 20 }, { x: 67, y: 21 }, { x: 43, y: 41 }, { x: 55, y: 41 },
];

const ROBOT = { x: 550, y: 356, w: 820, ox: 50, oy: 94, move: 'robot' };
const PARTS: Part[] = [
  { file: 'moon-dish.webp', x: 215, y: 590, w: 165, ox: 50, oy: 96, move: 'dish' },
  ...[0, 1, 2, 3].map(n => ({ file: `moon-robot-${n}.webp`, ...ROBOT, show: String(n) })),
];

// 단계별 움직임의 크기. 조용할 때가 1이고 시끄러울수록 멎는다
const LIVELY = [1, 0.25, 0.1, 0];
export const lively = (stage: Stage) => LIVELY[stage];

export const moon = liveTheme(
  'moon',
  { ko: '별을 모으는 달 기지', tr: { ru: 'Лунная база', vi: 'Căn cứ Mặt Trăng' } },
  (wrap, keep) => {
    const find = new Collector(STARS.length, STAR_MS, keep);
    wrap.innerHTML =
      `<div class="scene-stage" aria-hidden="true">` +
        `<img class="tp-bg" src="${noiseAsset('moon-bg.webp')}" alt="" decoding="async"/>` +
        `<img class="tp-part mn-way" src="${noiseAsset('moon-way.webp')}" alt="" decoding="async"/>` +
        SPOTS.map(s => `<img class="mn-star" alt="" decoding="async" hidden style="left:${s.x}%;top:${s.y}%"/>`).join('') +
        PARTS.map(partHtml).join('') +
      `</div>` +
      captions(['고요한 우주를 살펴봐요', '작은 소리가 들려와요', '별자리가 흐려지고 있어요', '별자리가 지워져요! 쉿…']);
    fallback(wrap, 'moon-bg.webp');

    const robot = movers(wrap, 'robot'), dish = movers(wrap, 'dish');
    const spots = [...wrap.querySelectorAll<HTMLImageElement>('.mn-star')];
    const way = wrap.querySelector<HTMLElement>('.mn-way')!;
    const said = wrap.querySelector<HTMLElement>('.theme-caption-text[data-show="0"]')!;
    const reduced = isReduced();
    let at = 0, cut = '', wayOn = 0, move = 1, t = 0;

    const put = (el: HTMLImageElement, n: number, dug: string) => {
      el.src = noiseAsset(`moon-star-${n}.webp`);
      el.style.setProperty('--dug', dug);
      el.hidden = false;
    };
    // 지난번에 찾은 별자리 다섯 개가 먼저 떠 있고, 남은 자리에 새것이 그려진다
    for (const n of find.bag.got.filter(n => n !== find.bag.now).slice(-(SPOTS.length - 1))) put(spots[at++], n, '100%');
    put(spots[at], find.bag.now, '0%');

    return {
      frame(dt, stage) {
        const found = find.tick(dt, stage);
        const next = `${(find.progress * 100).toFixed(1)}%`;
        if (next !== cut) spots[at].style.setProperty('--dug', (cut = next));
        if (found !== null) {
          said.textContent = `${findName('moon', found)}를 찾았어요`;
          spots[at].style.setProperty('--dug', '100%');
          at = (at + 1) % SPOTS.length; // 가장 오래된 자리에 다음 별자리
          put(spots[at], find.next(), (cut = '0%'));
        }
        wayOn = ease(wayOn, find.bag.got.length / STARS.length, dt, 1200);
        way.style.opacity = wayOn.toFixed(3);

        move = ease(move, LIVELY[stage], dt, 1500, 600);
        if (!reduced) t += (dt / 1000) * move;
        setCss(robot, reduced ? 'none' : `rotate(${(0.9 * move * Math.sin(t * 0.9)).toFixed(2)}deg)`);
        setCss(dish, reduced ? 'none' : `rotate(${(5 * Math.sin(t * 0.5)).toFixed(2)}deg)`);
        spots.forEach((el, i) => { el.style.opacity = (reduced ? 1 : 0.88 + 0.12 * Math.sin(t * 1.1 + i * 1.7)).toFixed(3); });
      },
      destroy() { find.save(); },
    };
  },
);
