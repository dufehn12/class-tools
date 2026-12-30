import type { Stage } from '../../../core/types';
import { liveTheme, captions, ease, seeded, noiseAsset } from './types';
import { fallback, isReduced, skyHtml } from './parts';

// 조용히 피는 꽃: 조용한 시간이 쌓일수록 씨앗 → 싹 → 잎 → 봉오리 → 활짝(약 2분),
// 그 뒤 50초마다 둘레에 들꽃(노랑·연보라·하늘, 최대 6송이)이 피고 나비가 찾아온다.
// 시끄러우면 자라기만 멈추고 절대 줄어들지 않는다. 하늘이 흐려지며 1단계는 산들바람에 꽃이 기울고, 2단계는 센 바람에 휘고, 3단계는 비가 내리며 꽃잎을 오므린다.
const RATE = [1, 0.5, 0, 0];
const SWAY = [1.0, 2.2, 6.5, 9.0]; // 단계별 흔들림(도)
const LEAN = [0, 3, 11, 7]; // 들꽃이 바람 방향(오른쪽)으로 눕는 각도. 큰 꽃은 그림이 이미 휘어 있다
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

// 둘레 들꽃 6송이 배치(x·y는 밑동 자리 %, 아래 가운데 안내 글과 큰 꽃을 피함)
const WILDS: { x: number; y: number; w: number; file: string; flip: number }[] = [
  { x: 30, y: 84, w: 13, file: 'flower2-wild-0.webp', flip: 1 },
  { x: 70, y: 84, w: 13, file: 'flower2-wild-2.webp', flip: 1 },
  { x: 18, y: 90, w: 14.5, file: 'flower2-wild-1.webp', flip: 1 },
  { x: 82, y: 90, w: 14, file: 'flower2-wild-0.webp', flip: -1 },
  { x: 7.5, y: 84, w: 12.5, file: 'flower2-wild-2.webp', flip: -1 },
  { x: 92.5, y: 85, w: 13, file: 'flower2-wild-1.webp', flip: -1 },
];

// 큰 꽃 그림. 씨앗을 뺀 나머지는 같은 크기의 판에 밑동을 맞춰 그려져 자리가 같다
const LOOKS = ['seed', 'sprout', 'young', 'bud', 'half', 'bloom', 'breeze', 'wind', 'closed'] as const;
export type Look = (typeof LOOKS)[number];

// 자란 정도와 소리 단계 → 보여 줄 그림과 크기. 활짝 핀 뒤에만 바람에 휘거나 꽃잎을 오므린다
export function look(g: number, stage: Stage): { name: Look; scale: number } {
  const p = growth(g);
  if (p.bloom > 0.15) {
    const calm = p.bloom < 0.6 ? 'half' : stage === 1 ? 'breeze' : 'bloom';
    return { name: stage === 3 ? 'closed' : stage === 2 ? 'wind' : calm, scale: 0.9 + 0.1 * p.bloom };
  }
  if (p.bud > 0.05) return { name: 'bud', scale: 0.9 + 0.1 * p.bud };
  if (p.leafR > 0.3) return { name: 'young', scale: 0.8 + 0.2 * p.leafR };
  if (!p.seed) return { name: 'sprout', scale: 0.55 + 0.45 * clamp((g - 6) / 14) + 0.25 * p.leafL };
  return { name: 'seed', scale: 0.92 + 0.08 * clamp(g / 6) };
}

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
      return `<span class="fl-drop${bold}" style="left:${left.toFixed(1)}%;background-image:url('${noiseAsset('flower2-drop.webp')}');--dur:${dur}s;--delay:${delay}s"></span>`;
    }).join('');

    const stageImgsHtml = LOOKS.map(
      n => `<img class="fl-stage-img" data-look="${n}" src="${noiseAsset(`flower2-${n}.webp`)}" alt="" decoding="async"/>`,
    ).join('');

    const wildsHtml = WILDS.map(
      w => `<img class="fl-wild" src="${noiseAsset(w.file)}" alt="" decoding="async" style="left:${w.x}%;top:${w.y}%;width:${w.w}%"/>`,
    ).join('');

    wrap.innerHTML =
      `<div class="scene-stage" aria-hidden="true">` +
        skyHtml('flower2-bg.webp', 'flower2-bg-dusk.webp') +
        wildsHtml +
        WILDS.map(w => `<img class="fl-tuft" src="${noiseAsset('flower2-tuft.webp')}" alt="" decoding="async" style="left:${w.x}%;top:${w.y}%;transform:translate(-50%, -62%) scaleX(${w.flip})"/>`).join('') +
        `<div class="fl-main-wrap">${stageImgsHtml}</div>` +
        `<img class="fl-butterfly" src="${noiseAsset('flower2-butterfly.webp')}" alt="" decoding="async"/>` +
        `<div class="fl-rain-layer">${rainDrops}</div>` +
      `</div>` +
      captions(['조용하면 씨앗이 싹 터요', '쉿, 꽃이 천천히 자라요', '바람이 불어서 자라기를 멈췄어요', '비바람이 불어요! 쉿…']);

    fallback(wrap, 'flower-bg.webp');

    const mainWrap = wrap.querySelector<HTMLElement>('.fl-main-wrap')!;
    const stageImgs = [...wrap.querySelectorAll<HTMLImageElement>('.fl-stage-img')];
    const wildEls = [...wrap.querySelectorAll<HTMLImageElement>('.fl-wild')];
    const tufts = [...wrap.querySelectorAll<HTMLImageElement>('.fl-tuft')];
    const butterfly = wrap.querySelector<HTMLImageElement>('.fl-butterfly')!;
    const say0 = wrap.querySelector<HTMLElement>('.theme-caption-text[data-show="0"]')!;
    const reduced = isReduced();

    let g = 0;
    let sway = SWAY[0];
    let lean = LEAN[0];
    let lastCaption = '';
    let lastStageKey = '';

    const syncVisual = (stage: Stage) => {
      const p = growth(g);

      const { name, scale } = look(g, stage);
      const stageKey = `${name}:${scale.toFixed(2)}`;
      if (stageKey !== lastStageKey) {
        lastStageKey = stageKey;
        stageImgs.forEach(img => {
          const on = img.dataset.look === name;
          img.classList.toggle('on', on);
          if (on) img.style.transform = `translate3d(-50%, 0, 0) scale(${scale.toFixed(3)})`;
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
        lean = ease(lean, LEAN[stage], dt, 600, 2500);
        const fast = stage >= 2 ? 2.4 : 0.85;
        const angle = reduced ? 0 : sway * Math.sin(t * fast);
        mainWrap.style.transform = `translate(-50%, -100%) rotate(${angle.toFixed(2)}deg)`;

        wildEls.forEach((el, i) => {
          const k = p.extra[i];
          el.classList.toggle('on', k > 0.01);
          tufts[i].classList.toggle('on', k > 0.01);
          if (k <= 0.01) return;
          const w = WILDS[i];
          const wRot = w.flip * lean + (reduced ? 0 : sway * 0.8 * Math.sin(t * fast + i * 1.1));
          const sc = 0.35 + 0.65 * k;
          el.style.transform = `translate3d(-50%, -100%, 0) scale(${(w.flip * sc).toFixed(3)}, ${sc.toFixed(3)}) rotate(${wRot.toFixed(2)}deg)`;
        });

        if (p.bloom >= 1 && stage < 2) {
          const stageWidth = wrap.clientWidth || 1920;
          const stageHeight = wrap.clientHeight || 1080;
          const cw = Math.max(stageWidth, (stageHeight * 16) / 9);
          const ch = Math.max(stageHeight, (stageWidth * 9) / 16);
          const bx = reduced ? 32 : 30 + 8 * Math.sin(t * 0.42);
          const by = reduced ? 38 : 38 + 6 * Math.sin(t * 0.84);
          const wing = reduced ? 1 : 0.72 + 0.28 * Math.abs(Math.sin(t * 6.5));
          const dir = Math.cos(t * 0.42) >= 0 ? 1 : -1;
          butterfly.style.transform = `translate3d(${((bx / 100) * cw).toFixed(1)}px, ${((by / 100) * ch).toFixed(1)}px, 0) scale(${(dir * wing).toFixed(3)}, 1) rotate(${(dir * 24).toFixed(1)}deg)`;
        }
      },
    };
  },
);
