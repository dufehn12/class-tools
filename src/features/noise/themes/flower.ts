import type { Stage } from '../../../core/types';
import { liveTheme, captions, ease, seeded, noiseAsset } from './types';

// 조용히 피는 꽃: 조용한 시간이 쌓일수록 씨앗 → 싹 → 잎 → 봉오리 → 활짝(약 2분),
// 그 뒤 50초마다 둘레에 들꽃(노랑·연보라·하늘, 최대 6송이)이 피고 나비가 찾아온다.
// 시끄러우면 자라기만 멈추고 절대 줄어들지 않는다. 2단계는 바람에 흔들리고, 3단계는 비가 내리며 꽃잎을 오므린다.
const RATE = [1, 0.5, 0, 0];
const SWAY = [1.0, 2.2, 6.5, 9.0]; // 단계별 흔들림(도)
const clamp = (v: number) => Math.min(1, Math.max(0, v));

export const grow = (g: number, dtMs: number, stage: Stage) => g + (dtMs / 1000) * RATE[stage];

// 쌓인 조용한 시간(초) → 자란 정도. 2분쯤 큰 꽃이 활짝, 그 뒤 50초마다 들꽃 하나씩(최대 6송이)
export function growth(g: number) {
  return {
    seed: g < 6,
    stem: clamp((g - 4) / 70),
    leafL: clamp((g - 18) / 12),
    leafR: clamp((g - 38) / 12),
    bud: clamp((g - 70) / 12),
    bloom: clamp((g - 84) / 30),
    extra: [0, 1, 2, 3, 4, 5].map(i => clamp((g - 150 - i * 50) / 25)),
  };
}

// 둘레 들꽃 6송이 배치(노랑 #F2C96B, 연보라 #9D8EC7, 하늘 #74A9CF — 아래 가운데 캡슐 영역 회피)
const WILDS: { x: number; y: number; w: number; file: string; flip: number }[] = [
  { x: 31, y: 78, w: 10.5, file: 'flower-wild-0.webp', flip: 1 },
  { x: 69, y: 77, w: 11.0, file: 'flower-wild-2.webp', flip: 1 },
  { x: 18, y: 81, w: 11.2, file: 'flower-wild-1.webp', flip: 1 },
  { x: 82, y: 80, w: 10.8, file: 'flower-wild-0.webp', flip: -1 },
  { x: 9.5, y: 76, w: 9.2, file: 'flower-wild-2.webp', flip: -1 },
  { x: 90.5, y: 75, w: 9.6, file: 'flower-wild-1.webp', flip: -1 },
];

// 본꽃 성장 단계 스프라이트(0 씨앗, 1 싹, 2 잎, 3 봉오리, 4 활짝, 5 빗속 오므림)
const STAGE_SPRITES = [
  { file: 'flower-stage-0.webp', w: 22 },
  { file: 'flower-stage-1.webp', w: 34 },
  { file: 'flower-stage-2.webp', w: 66 },
  { file: 'flower-stage-3.webp', w: 84 },
  { file: 'flower-stage-4.webp', w: 100 },
  { file: 'flower-stage-closed.webp', w: 100 },
];

export const flower = liveTheme(
  'flower',
  { ko: '조용히 피는 꽃', tr: { ru: 'Цветок тишины', vi: 'Bông hoa yên lặng' } },
  wrap => {
    const r = seeded(43);
    const rainDrops = Array.from({ length: 38 }, (_, i) => {
      const left = ((i + 0.5) / 38) * 112 - 4;
      const dur = (0.82 + r() * 0.46).toFixed(2);
      const delay = (-r() * 1.3).toFixed(2);
      const bold = i % 3 === 0 ? ' fl-drop-bold' : '';
      return `<span class="fl-drop${bold}" style="left:${left.toFixed(1)}%;--dur:${dur}s;--delay:${delay}s"></span>`;
    }).join('');

    const stageImgsHtml = STAGE_SPRITES.map(
      (s, i) => `<img class="fl-stage-img" data-fl-stage="${i}" src="${noiseAsset(s.file)}" alt="" decoding="async" style="width:${s.w}%"/>`,
    ).join('');

    const wildsHtml = WILDS.map(
      w => `<img class="fl-wild" src="${noiseAsset(w.file)}" alt="" decoding="async" style="left:${w.x}%;top:${w.y}%;width:${w.w}%"/>`,
    ).join('');

    wrap.innerHTML =
      `<div class="scene-stage" aria-hidden="true">` +
        `<img class="scene-layer" src="${noiseAsset('flower-bg.webp')}" alt="" decoding="async"/>` +
        wildsHtml +
        `<div class="fl-main-wrap">${stageImgsHtml}</div>` +
        `<img class="fl-butterfly" src="${noiseAsset('flower-butterfly.webp')}" alt="" decoding="async"/>` +
        `<div class="fl-rain-layer">${rainDrops}</div>` +
      `</div>` +
      captions(['조용하면 씨앗이 싹 터요', '쉿, 꽃이 천천히 자라요', '바람이 불어서 자라기를 멈췄어요', '비바람이 불어요! 쉿…']);

    const mainWrap = wrap.querySelector<HTMLElement>('.fl-main-wrap')!;
    const stageImgs = [...wrap.querySelectorAll<HTMLImageElement>('.fl-stage-img')];
    const wildEls = [...wrap.querySelectorAll<HTMLImageElement>('.fl-wild')];
    const butterfly = wrap.querySelector<HTMLImageElement>('.fl-butterfly')!;
    const say0 = wrap.querySelector<HTMLElement>('.theme-caption-text[data-show="0"]')!;
    const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let g = 0;
    let sway = SWAY[0];
    let lastCaption = '';
    let lastStageKey = '';

    const syncVisual = (stage: Stage) => {
      const p = growth(g);

      // 현재 성장 단계 인덱스(0 씨앗, 1 싹, 2 잎, 3 봉오리, 4 활짝, 5 빗속 오므림)
      let idx = 0;
      let scale = 1;
      if (p.bloom > 0.15) {
        // 3단계 비가 내리면 꽃잎을 오므림(시들지 않음)
        idx = stage === 3 ? 5 : 4;
        scale = 0.86 + 0.14 * p.bloom;
      } else if (p.bud > 0.05) {
        idx = 3;
        scale = 0.86 + 0.14 * p.bud;
      } else if (p.leafL > 0.05) {
        idx = 2;
        scale = 0.78 + 0.22 * Math.max(p.leafL, p.leafR);
      } else if (!p.seed) {
        idx = 1;
        scale = 0.72 + 0.28 * clamp((g - 6) / 14);
      } else {
        idx = 0;
        scale = 0.92 + 0.08 * clamp(g / 6);
      }

      const stageKey = `${idx}:${scale.toFixed(2)}`;
      if (stageKey !== lastStageKey) {
        lastStageKey = stageKey;
        stageImgs.forEach((img, i) => {
          img.classList.toggle('on', i === idx);
          if (i === idx) {
            img.style.transform = `translate3d(-50%, 0, 0) scale(${scale.toFixed(3)})`;
          }
        });
      }

      butterfly.style.opacity = p.bloom >= 1 ? '1' : '0';

      const cap =
        p.extra[0] > 0
          ? '꽃밭이 생겨요'
          : p.bloom >= 1
            ? '꽃이 활짝 피었어요'
            : p.stem > 0
              ? '조용하면 꽃이 자라요'
              : '조용하면 씨앗이 싹 터요';
      if (cap !== lastCaption) {
        lastCaption = cap;
        say0.textContent = cap;
      }
    };

    syncVisual(0);

    return {
      stage(s) {
        syncVisual(s);
      },
      frame(dt, stage, now) {
        const t = now / 1000;
        g = grow(g, dt, stage);
        const p = growth(g);
        syncVisual(stage);

        sway = ease(sway, SWAY[stage], dt, 600, 2500);
        const fast = stage >= 2 ? 2.4 : 0.85;
        const angle = reduced ? 0 : sway * Math.sin(t * fast);
        mainWrap.style.transform = `translate(-50%, -100%) rotate(${angle.toFixed(2)}deg)`;

        wildEls.forEach((el, i) => {
          const k = p.extra[i];
          el.classList.toggle('on', k > 0.01);
          if (k <= 0.01) return;
          const w = WILDS[i];
          const wRot = reduced ? 0 : sway * 1.15 * Math.sin(t * fast + i * 1.1);
          const sc = 0.35 + 0.65 * k;
          el.style.transform = `translate3d(-50%, -100%, 0) scale(${(w.flip * sc).toFixed(3)}, ${sc.toFixed(3)}) rotate(${wRot.toFixed(2)}deg)`;
        });

        if (p.bloom >= 1 && stage < 2) {
          const stageWidth = wrap.clientWidth || 1920;
          const stageHeight = wrap.clientHeight || 1080;
          const cw = Math.max(stageWidth, (stageHeight * 16) / 9);
          const ch = Math.max(stageHeight, (stageWidth * 9) / 16);
          const bx = reduced ? 58 : 50 + 18 * Math.sin(t * 0.42);
          const by = reduced ? 28 : 27 + 6.5 * Math.sin(t * 0.84);
          const wing = reduced ? 1 : 0.72 + 0.28 * Math.abs(Math.sin(t * 6.5));
          const dir = Math.cos(t * 0.42) >= 0 ? 1 : -1;
          butterfly.style.transform = `translate3d(${((bx / 100) * cw).toFixed(1)}px, ${((by / 100) * ch).toFixed(1)}px, 0) scale(${(dir * wing).toFixed(3)}, 1) rotate(${(dir * 8).toFixed(1)}deg)`;
        }
      },
    };
  },
);
