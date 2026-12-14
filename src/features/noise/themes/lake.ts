import { liveTheme, captions, ease, seeded, noiseAsset } from './types';

// 거울 호수: 조용하면 산과 오두막이 호수에 거울처럼 비치고 윤슬이 반짝이며, 35초마다 연꽃이 하나씩 핀다(최대 6송이, 시끄러워도 지지 않음).
// 시끄러워질수록 물결선이 늘고 반사가 흐려지며(0.55 → 0.45 → 0.25 → 0.05), 3단계에서는 오두막 불빛이 꺼진다.
const STRIPS = 10;
const LOTUS_MS = 35000;
const AMP = [0.16, 0.55, 1.35, 2.2]; // 단계별 반사 흔들림(% 폭) — 과한 파도 구경거리 금지

// 연꽃 6송이 자리(수면 위, 아래 가운데 안내 캡슐 영역 회피)
const LOTUSES: { x: number; y: number; scale: number; variant: number }[] = [
  { x: 15, y: 67, scale: 0.84, variant: 0 },
  { x: 84, y: 68, scale: 0.88, variant: 1 },
  { x: 22, y: 76, scale: 0.94, variant: 2 },
  { x: 78, y: 76, scale: 0.96, variant: 0 },
  { x: 10, y: 84, scale: 1.04, variant: 1 },
  { x: 89, y: 84, scale: 1.02, variant: 2 },
];

export const lake = liveTheme(
  'lake',
  { ko: '거울 호수', tr: { ru: 'Зеркальное озеро', vi: 'Hồ gương' } },
  wrap => {
    const r = seeded(29);
    const reflectUrl = noiseAsset('lake-reflect.webp');

    const stripsHtml = Array.from({ length: STRIPS }, (_, i) => {
      const top = (i * 100) / STRIPS;
      const height = 100 / STRIPS + 0.4;
      const posY = (i / (STRIPS - 1)) * 100;
      return `<div class="lk-strip" style="top:${top.toFixed(2)}%;height:${height.toFixed(2)}%;background-image:url('${reflectUrl}');background-position:50% ${posY.toFixed(3)}%"></div>`;
    }).join('');

    // 조용할 때 반짝이는 윤슬(수면 빛 반짝임)
    const glints = Array.from({ length: 14 }, () => ({
      x: 14 + r() * 72,
      y: 6 + r() * 58,
      w: 2.2 + r() * 4.5,
      ph: r() * Math.PI * 2,
      sp: 0.9 + r() * 1.1,
    }));
    const glintsHtml = glints
      .map(g => `<span class="lk-glint" style="left:${g.x.toFixed(1)}%;top:${g.y.toFixed(1)}%;width:${g.w.toFixed(1)}%"></span>`)
      .join('');

    // 단계가 올라갈수록 선명해지는 잔잔한 물결선
    const ripples = Array.from({ length: 12 }, (_, i) => ({
      x: 4 + r() * 74,
      y: 8 + i * 7.4 + (r() - 0.5) * 3,
      w: 12 + r() * 16,
      ph: r() * Math.PI * 2,
      sp: 0.45 + r() * 0.45,
    }));
    const ripplesHtml = ripples
      .map(w => `<span class="lk-ripple-line" style="left:${w.x.toFixed(1)}%;top:${w.y.toFixed(1)}%;width:${w.w.toFixed(1)}%"></span>`)
      .join('');

    const lotusesHtml = LOTUSES.map(
      l => `<img class="lk-lotus" src="${noiseAsset(`lake-lotus-${l.variant}.webp`)}" alt="" decoding="async" style="left:${l.x}%;top:${l.y}%"/>`,
    ).join('');

    wrap.innerHTML =
      `<div class="scene-stage" aria-hidden="true">` +
        `<img class="scene-layer" src="${noiseAsset('lake-bg.webp')}" alt="" decoding="async"/>` +
        `<img class="scene-layer" data-show="3" src="${noiseAsset('lake-bg-dark.webp')}" alt="" decoding="async"/>` +
        `<div class="lk-water-box">` +
          `<div class="lk-reflect-wrap">${stripsHtml}</div>` +
          `<div class="lk-shimmer">${glintsHtml}</div>` +
          `<div class="lk-ripples">${ripplesHtml}</div>` +
        `</div>` +
        lotusesHtml +
      `</div>` +
      captions(['호수가 거울처럼 잔잔해요', '살랑살랑 물결이 일어요', '물결이 출렁여요', '파도가 쳐요! 쉿…']);

    const stripEls = [...wrap.querySelectorAll<HTMLElement>('.lk-strip')];
    const glintEls = [...wrap.querySelectorAll<HTMLElement>('.lk-glint')];
    const rippleEls = [...wrap.querySelectorAll<HTMLElement>('.lk-ripple-line')];
    const lotusEls = [...wrap.querySelectorAll<HTMLImageElement>('.lk-lotus')];
    const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let amp = AMP[0];
    let bloomed = 0;
    let quietAcc = 0;

    return {
      frame(dt, stage, now) {
        const t = now / 1000;
        amp = ease(amp, AMP[stage], dt, 600, 2500);

        // 조용한 시간 35초마다 연꽃이 하나씩 핌(시끄러워도 절대 지지 않음)
        if (stage === 0 && bloomed < LOTUSES.length) {
          quietAcc += dt;
          if (quietAcc >= LOTUS_MS) {
            quietAcc -= LOTUS_MS;
            lotusEls[bloomed].classList.add('bloom');
            bloomed++;
          }
        }

        if (reduced) {
          lotusEls.forEach((el, i) => {
            if (i < bloomed) el.style.transform = `translate(-50%, -50%) scale(${LOTUSES[i].scale})`;
          });
          return;
        }

        // 호수 반사 띠: 가까운 물일수록 조금 더 흔들림
        stripEls.forEach((el, i) => {
          const depth = 0.35 + i / STRIPS;
          const dx = amp * depth * Math.sin(t * 1.45 + i * 0.85) + amp * 0.32 * Math.sin(t * 0.55 + i * 0.4);
          el.style.transform = `translate3d(${dx.toFixed(2)}%, 0, 0)`;
        });

        // 수면 윤슬 반짝임
        glintEls.forEach((el, i) => {
          const g = glints[i];
          const op = 0.18 + 0.82 * Math.pow(0.5 + 0.5 * Math.sin(t * g.sp + g.ph), 2);
          el.style.opacity = op.toFixed(3);
        });

        // 물결선 좌우 잔잔한 흐름
        rippleEls.forEach((el, i) => {
          const rp = ripples[i];
          const dx = Math.sin(t * rp.sp + rp.ph) * (1.2 + amp * 1.6);
          el.style.transform = `translate3d(${dx.toFixed(2)}%, 0, 0)`;
        });

        // 핀 연꽃 잔잔한 흔들림
        lotusEls.forEach((el, i) => {
          if (i >= bloomed) return;
          const l = LOTUSES[i];
          const bobY = Math.sin(t * 1.15 + i * 1.5) * (1.5 + amp * 2.4);
          const tilt = Math.sin(t * 0.9 + i * 1.8) * (0.8 + amp * 1.1);
          el.style.transform = `translate3d(-50%, calc(-50% + ${bobY.toFixed(1)}px), 0) scale(${l.scale}) rotate(${tilt.toFixed(2)}deg)`;
        });
      },
    };
  },
);
