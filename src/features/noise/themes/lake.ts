import type { Stage } from '../../../core/types';
import { liveTheme, captions, ease, noiseAsset } from './types';
import { fallback, isReduced, movers, partHtml, setCss, skyHtml, type Part } from './parts';

// 거울 호수: 조용하면 잔잔한 물 위에서 아기 오리가 자고, 35초마다 연꽃이 하나씩 핀다(최대 6송이, 시끄러워도 지지 않음).
// 시끄러워질수록 하늘이 흐려지고 물결 줄이 하나씩 늘며, 오리가 고개를 들고, 날개를 반쯤 들고, 활짝 펴고 버틴다. 배도 함께 흔들린다.
export const LOTUS_MS = 35000;

// 아래 가운데 안내 글, 오리, 배를 피한 자리(% 는 연꽃 한가운데)
const LOTUSES = [
  { x: 13, y: 63, scale: 0.72 }, { x: 89, y: 69, scale: 0.8 }, { x: 24, y: 73, scale: 0.86 },
  { x: 77, y: 76, scale: 0.9 }, { x: 9, y: 83, scale: 1 }, { x: 91, y: 86, scale: 1.04 },
];

const DUCK = { x: 540, y: 366, w: 760, ox: 48, oy: 85, move: 'duck' };
const PARTS: Part[] = [
  { file: 'lake2-boat.webp', x: 1340, y: 520, w: 330, ox: 50, oy: 85, move: 'boat' },
  ...[0, 1, 2, 3].map(n => ({ file: `lake2-duck-${n}.webp`, ...DUCK, show: String(n) })),
];

// 물결 줄: 먼 줄(위)일수록 작고 느리다. from 단계부터 보인다. 앞의 두 줄은 오리보다 앞에 온다
const WAVES = [
  { y: 53.5, w: 46, from: 2, speed: 1.1, front: false },
  { y: 60, w: 58, from: 1, speed: 1.5, front: false },
  { y: 71, w: 74, from: 1, speed: 2, front: true },
  { y: 83, w: 92, from: 2, speed: 2.6, front: true },
];

const WAVE_RATIO = (224 / 2172) * (16 / 9); // 물결 그림의 세로÷가로를 16:9 화면의 높이 %로 바꾼 값

// 단계별 움직임: bob 오르내림(화면 높이 %), tilt 기울기(도), drift 물결이 흐르는 빠르기
const MOVE = { bob: [0.25, 0.5, 1, 1.7], tilt: [0.8, 2, 5, 9], drift: [0, 0.6, 1.2, 1.8] };
export const waves = (stage: Stage) => ({
  bob: MOVE.bob[stage], tilt: MOVE.tilt[stage], drift: MOVE.drift[stage], rows: WAVES.filter(w => stage >= w.from).length,
});

export const lake = liveTheme(
  'lake',
  { ko: '거울 호수', tr: { ru: 'Зеркальное озеро', vi: 'Hồ gương' } },
  wrap => {
    const waveHtml = (front: boolean) => WAVES.filter(w => w.front === front).map(w =>
      `<div class="lk-wave" data-row="${WAVES.indexOf(w)}" data-show="${[1, 2, 3].filter(s => s >= w.from).join(' ')}" ` +
      `style="top:${w.y}%;height:${(w.w * WAVE_RATIO).toFixed(2)}%;background-image:url('${noiseAsset('lake2-wave.webp')}');background-size:${w.w}% auto"></div>`).join('');

    wrap.innerHTML =
      `<div class="scene-stage" aria-hidden="true">` +
        skyHtml('lake2-bg.webp', 'lake2-bg-dusk.webp') +
        waveHtml(false) +
        PARTS.map(partHtml).join('') +
        waveHtml(true) +
        LOTUSES.map((l, i) => `<img class="tp-part lk-lotus" src="${noiseAsset(`lake2-lotus-${i % 3}.webp`)}" alt="" decoding="async" style="left:${l.x}%;top:${l.y}%"/>`).join('') +
      `</div>` +
      captions(['호수가 거울처럼 잔잔해요', '살랑살랑 물결이 일어요', '물결이 출렁여요', '파도가 쳐요! 쉿…']);
    fallback(wrap, 'lake-bg.webp');

    const duck = movers(wrap, 'duck'), boat = movers(wrap, 'boat');
    const rows = [...wrap.querySelectorAll<HTMLElement>('.lk-wave')].map(el => ({ el, ...WAVES[Number(el.dataset.row)] }));
    const lotusEls = [...wrap.querySelectorAll<HTMLElement>('.lk-lotus')];
    const reduced = isReduced();

    const now = { bob: 0, tilt: 0, drift: 0 };
    let t = 0;
    let flow = 0;
    let bloomed = 0;
    let quietAcc = 0;

    return {
      frame(dt, stage) {
        // 조용한 시간 35초마다 연꽃이 하나씩 핌(시끄러워도 절대 지지 않음)
        if (stage === 0 && bloomed < LOTUSES.length && (quietAcc += dt) >= LOTUS_MS) {
          quietAcc -= LOTUS_MS;
          lotusEls[bloomed++].classList.add('bloom');
        }

        const to = waves(stage);
        for (const k of ['bob', 'tilt', 'drift'] as const) now[k] = ease(now[k], to[k], dt, 600, 1500);
        if (!reduced) { t += dt / 1000; flow += (dt / 1000) * now.drift; }

        // 오르내림은 화면 높이에 맞춘 %라 화면이 커져도 비율이 같다. 한 번 오가는 시간은 늘 2초가 넘는다
        const float = (phase: number, size: number) => reduced ? 'none'
          : `translateY(${(now.bob * size * Math.sin(t * 2 + phase)).toFixed(2)}%) rotate(${(now.tilt * Math.sin(t * 1.6 + phase)).toFixed(2)}deg)`;
        setCss(duck, float(0, 2));
        setCss(boat, float(1.4, 5));
        rows.forEach(({ el, speed }, i) => {
          el.style.backgroundPositionX = `${(flow * speed * 4 * (i % 2 ? -1 : 1)).toFixed(2)}cqw`;
          el.style.transform = reduced ? 'none' : `translateY(${(now.bob * 6 * Math.sin(t * 1.8 + i * 1.3)).toFixed(2)}%)`;
        });
        lotusEls.forEach((el, i) => {
          if (i >= bloomed) return;
          const wave = reduced ? 0 : Math.sin(t * 1.5 + i * 1.5);
          el.style.transform = `translate(-50%, ${(-50 + wave * now.bob * 4).toFixed(2)}%) scale(${LOTUSES[i].scale}) rotate(${(wave * now.tilt * 0.4).toFixed(2)}deg)`;
        });
      },
    };
  },
);
