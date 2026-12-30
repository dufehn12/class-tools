import type { Stage } from '../../../core/types';
import { liveTheme, captions, ease, seeded } from './types';
import { fallback, isReduced, movers, partHtml, setCss, skyHtml, type Part } from './parts';

// 반딧불 밤: 조용하면 2.5초마다 반딧불이 한 마리씩 모여들고(최대 40마리), 모일수록 풀숲 위 큰 빛무리가 밝아진다.
// 조금 시끄러우면 그대로 멈추고, 시끄러우면 1/4만 남고 풀숲으로 숨으며, 아주 시끄러우면 모두 숨는다.
// 시끄러워질수록 구름이 달을 가리고 풀숲이 크게 흔들리며, 반딧불을 보던 고슴도치가 돌아보고, 귀를 막고, 몸을 만다.
export const MAX = 40;
const ARRIVE_MS = 2500;
const LEAVE_MS = [140, 140, 140, 60]; // 단계별로 한 마리가 숨는 간격. 아주 시끄러우면 2~3초 안에 모두 숨는다

export function fireflyTarget(stage: Stage, shown: number): number {
  return stage === 0 ? MAX : stage === 1 ? shown : stage === 2 ? Math.min(shown, Math.floor(MAX / 4)) : 0;
}

const HOG = { x: 740, y: 462, w: 420, ox: 50, oy: 97, move: 'hog' };
const PARTS: Part[] = [
  ...[0, 1, 2, 3].map(n => ({ file: `fireflies2-hog-${n}.webp`, ...HOG, show: String(n) })),
  { file: 'fireflies2-reeds.webp', x: -110, y: 470, w: 640, ox: 50, oy: 98, move: 'reedL' },
  { file: 'fireflies2-reeds.webp', x: 1440, y: 572, w: 540, ox: 50, oy: 98, move: 'reedR' },
];

// 단계별 풀숲 흔들림(도)
const SWAY = [0.8, 1.8, 4, 6.5];
export const sway = (stage: Stage) => SWAY[stage];

export const fireflies = liveTheme(
  'fireflies',
  { ko: '반딧불 밤', tr: { ru: 'Ночь светлячков', vi: 'Đêm đom đóm' } },
  wrap => {
    const r = seeded(11);
    const flies = Array.from({ length: MAX }, () => ({
      x: 170 + r() * 1580,
      y: 350 + r() * 480,
      p: r() * Math.PI * 2,
      sp: 0.35 + r() * 0.48,
      rx: 34 + r() * 68,
      ry: 22 + r() * 44,
      r: 22 + r() * 14,
      a: 0,
    }));

    // 가우시안 블러 없이 radialGradient 글로우 + 작은 빛 점으로 가볍게 표현
    wrap.innerHTML =
      `<div class="scene-stage" aria-hidden="true">` +
        skyHtml('fireflies2-bg.webp', 'fireflies2-bg-dusk.webp') +
        `<div class="ff-meadow-glow"></div>` +
        `<svg class="ff-svg" viewBox="0 0 1920 1080" preserveAspectRatio="none">` +
          `<defs>` +
            `<radialGradient id="ff-halo" cx="50%" cy="50%" r="50%">` +
              `<stop offset="0%" stop-color="#fffce0" stop-opacity="0.95"/>` +
              `<stop offset="28%" stop-color="#ffe57a" stop-opacity="0.62"/>` +
              `<stop offset="65%" stop-color="#ffd25a" stop-opacity="0.16"/>` +
              `<stop offset="100%" stop-color="#ffd25a" stop-opacity="0"/>` +
            `</radialGradient>` +
          `</defs>` +
          `<g class="ff-flies">` +
            flies.map(f => `<g class="ff" opacity="0"><circle r="${f.r.toFixed(1)}" fill="url(#ff-halo)"/><circle r="4.6" fill="#fffdf0"/></g>`).join('') +
          `</g>` +
        `</svg>` +
        PARTS.map(partHtml).join('') +
      `</div>` +
      captions(['조용히 하면 반딧불이 와요', '쉿, 반딧불이 귀 기울여요', '반딧불이 풀숲으로 숨어요', '반딧불이 모두 숨었어요']);

    fallback(wrap, 'fireflies-bg.webp');

    const hog = movers(wrap, 'hog'), reedL = movers(wrap, 'reedL'), reedR = movers(wrap, 'reedR');
    const els = [...wrap.querySelectorAll<SVGGElement>('.ff')];
    const meadowGlow = wrap.querySelector<HTMLElement>('.ff-meadow-glow')!;
    const countText = wrap.querySelector<HTMLElement>('.theme-caption-text[data-show="0"]')!;
    const reduced = isReduced();

    let shown = 0;
    let acc = 0;
    let said = -1;
    let glowRatio = 0;
    let motionT = 0;
    let wind = 0;
    let windT = 0;

    // 모여드는 순서를 미리 섞어 자연스럽게 퍼지도록 함
    const order = flies.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }

    return {
      frame(dt, stage) {
        const target = fireflyTarget(stage, shown);
        acc += dt;
        if (shown < target && acc >= ARRIVE_MS) {
          shown++;
          acc = 0;
        } else if (shown > target && acc >= LEAVE_MS[stage]) {
          shown--;
          acc = 0;
        } else if (shown === target) {
          acc = Math.min(acc, ARRIVE_MS);
        }

        if (said !== shown) {
          said = shown;
          countText.textContent = shown ? `반딧불 ${shown}마리가 모였어요` : '조용히 하면 반딧불이 와요';
        }

        // 모일수록 풀숲 위 큰 빛무리가 밝아짐(멀리서 보이는 누적 보상)
        glowRatio = ease(glowRatio, shown / MAX, dt, 900, 1800);
        meadowGlow.style.opacity = (glowRatio * 0.95).toFixed(3);

        wind = ease(wind, SWAY[stage], dt, 600, 1500);
        if (!reduced) windT += dt / 1000;
        const lean = (phase: number) => (reduced ? 0 : wind * Math.sin(windT * 1.7 + phase)).toFixed(2);
        setCss(reedL, `rotate(${lean(0)}deg)`);
        setCss(reedR, `scaleX(-1) rotate(${lean(1.2)}deg)`);
        setCss(hog, reduced ? 'none' : `scaleY(${(1 + 0.012 * Math.sin(windT * 1.9)).toFixed(4)})`); // 숨쉬기

        // 1단계는 귀 기울이며 멈칫, 0단계는 부드럽게 유영
        if (!reduced) {
          const speedScale = stage === 1 ? 0.12 : 1;
          motionT += (dt / 1000) * speedScale;
        }

        order.forEach((idx, rank) => {
          const f = flies[idx];
          const on = rank < shown;
          f.a += ((on ? 1 : 0) - f.a) * (1 - Math.exp(-dt / (on ? 900 : 380)));
          const el = els[idx];
          if (f.a < 0.01 && !on) {
            el.setAttribute('opacity', '0');
            return;
          }
          const hide = 1 - f.a; // 숨을수록 아래 풀숲 쪽으로 내려감
          const dx = reduced ? 0 : f.rx * Math.sin(motionT * f.sp + f.p);
          const dy = reduced ? 0 : f.ry * Math.sin(motionT * f.sp * 1.3 + f.p * 2);
          const x = f.x + dx;
          const y = f.y + dy + hide * (980 - f.y);
          const pulse = reduced ? 0.85 : 0.6 + 0.4 * Math.sin(motionT * (1.35 + f.sp) + f.p);
          el.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
          el.setAttribute('opacity', (f.a * pulse).toFixed(3));
        });
      },
    };
  },
);
