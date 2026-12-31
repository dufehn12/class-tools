import type { Stage } from '../../../core/types';
import { Collector } from './collect';
import { DINOS, findName } from './finds';
import { liveTheme, captions, ease, noiseAsset } from './types';
import { fallback, isReduced, movers, partHtml, setCss, type Part } from './parts';

// 공룡 박물관: 조용하면 꼬마 탐험가가 붓으로 흙을 털고, 공룡 50가지 가운데 하나가 무작위로 골라져 꼬리부터 머리까지 2분 반 동안 드러난다.
// 다 드러나면 이름을 알려 주고 잠시 뒤 새 화석으로 넘어간다. 시끄러우면 파던 화석이 일부 다시 모래에 덮인다.
// 시끄러워질수록 허리를 펴고 돋보기를 들었다가, 일어서고, 상자에 앉아 기다린다. 조용할 때 가장 많이 움직인다.
export const FOSSIL_MS = 150000;
const SHOW_MS = 15000; // 다 찾은 화석을 보여 주는 조용한 시간

// 드러난 만큼 바뀌는 조용할 때 안내 글
export const fossilText = (p: number) =>
  p >= 0.8 ? '이제 누구인지 알겠나요?' : p >= 0.45 ? '몸통뼈가 보여요' : p >= 0.12 ? '꼬리뼈가 보여요' : '살금살금 화석을 찾아요';

const KID = { x: 650, y: 300, w: 620, ox: 50, oy: 92, move: 'kid' };
const PARTS: Part[] = [0, 1, 2, 3].map(n => ({ file: `dino-kid-${n}.webp`, ...KID, show: String(n) }));

// 단계별 움직임의 크기. 조용할 때가 1이고 시끄러울수록 멎는다
const DIG = [1, 0.2, 0.1, 0];
export const dig = (stage: Stage) => DIG[stage];
const PUFF_S = 2.6; // 흙먼지가 한 번 피었다 가라앉는 시간(초)

export const dino = liveTheme(
  'dino',
  { ko: '모래 속 공룡 박물관', tr: { ru: 'Раскопки динозавра', vi: 'Khai quật khủng long' } },
  (wrap, keep) => {
    const find = new Collector(DINOS.length, FOSSIL_MS, keep);
    wrap.innerHTML =
      `<div class="scene-stage" aria-hidden="true">` +
        `<img class="tp-bg" src="${noiseAsset('dino-bg.webp')}" alt="" decoding="async"/>` +
        `<div class="dn-wall"><img class="dn-fossil" alt="" decoding="async"/></div>` +
        PARTS.map(partHtml).join('') +
        `<img class="tp-part dn-dust" src="${noiseAsset('dino-dust.webp')}" alt="" decoding="async"/>` +
      `</div>` +
      captions([fossilText(0), '작은 소리가 들려왔어요', '모래가 다시 덮이고 있어요', '화석이 묻혀요! 쉿…']);
    fallback(wrap, 'dino-bg.webp');

    const kid = movers(wrap, 'kid');
    const fossil = wrap.querySelector<HTMLImageElement>('.dn-fossil')!, dust = wrap.querySelector<HTMLElement>('.dn-dust')!;
    const said = wrap.querySelector<HTMLElement>('.theme-caption-text[data-show="0"]')!;
    const reduced = isReduced();
    let cut = '', showing = 0, move = 1, t = 0;
    const put = (n: number) => { fossil.src = noiseAsset(`dino-fossil-${n}.webp`); };
    if (find.progress >= 1) find.next(); // 다 찾은 채로 꺼졌으면 새 화석부터
    put(find.bag.now);

    return {
      frame(dt, stage) {
        if (find.progress >= 1) {
          if (stage === 0 && (showing += dt) >= SHOW_MS) { showing = 0; put(find.next()); }
        } else find.tick(dt, stage);
        const p = find.progress;
        const next = `${(p * 100).toFixed(1)}%`; // 0.1%씩만 바꿔 화면을 덜 다시 그린다
        if (next !== cut) fossil.style.setProperty('--dug', (cut = next));
        const text = p >= 1 ? `${findName('dino', find.bag.now)} 화석이에요` : fossilText(p);
        if (said.textContent !== text) said.textContent = text;

        move = ease(move, DIG[stage], dt, 1500, 500);
        if (!reduced) t += (dt / 1000) * move;
        setCss(kid, reduced ? 'none' : `rotate(${(1.1 * move * Math.sin(t * 2.4)).toFixed(2)}deg)`);
        const puff = (t % PUFF_S) / PUFF_S;
        dust.style.opacity = (stage === 0 ? move * (reduced ? 0.4 : 0.85 * Math.sin(Math.PI * puff)) : 0).toFixed(3);
        dust.style.transform = reduced ? 'none' : `translateY(${(-14 * puff).toFixed(1)}%) scale(${(0.7 + 0.45 * puff).toFixed(3)})`;
      },
      destroy() { find.save(); },
    };
  },
);
