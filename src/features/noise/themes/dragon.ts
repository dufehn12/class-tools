import { liveTheme, captions, noiseAsset } from './types';

// 잠자는 용: 단계마다 그림 한 장(0 쿨쿨, 1 한쪽 눈, 2 고개 들고 노려봄, 3 콧김). 0번은 바닥에 깔아 전환 중 빈 화면이 없게 한다.
// 덧붙임: 0·1단계는 빈 배경 위에 부품(날개·몸통·꼬리·머리)을 얹어 CSS로 움직인다(숨쉬기, 1단계엔 고개를 듦).
// 부품 그림이 하나라도 못 불러와지면 부품 층은 숨고 옛 그림 4장 방식 그대로 동작한다.
// 부품 자리: 1920×1080 그림 기준 px, 회전 중심은 부품 상자 안의 % (회전 값은 themes.css의 --rot)
const W = 1920, H = 1080;
const PARTS = [
  { id: 'wing', file: 'dragon-wing.webp', x: 1000, y: 290, w: 438, ox: 12, oy: 88 },
  { id: 'body', file: 'dragon-body.webp', x: 738, y: 378, w: 690, ox: 50, oy: 100 },
  { id: 'tail', file: 'dragon-tail.webp', x: 619, y: 726, w: 700, ox: 90, oy: 40 },
  { id: 'head', file: 'dragon-head.webp', x: 500, y: 335, w: 413, ox: 62, oy: 91 },
] as const;
const pct = (n: number, total: number) => `${((n / total) * 100).toFixed(3)}%`;

const loadImage = (src: string) =>
  new Promise<void>((resolve, reject) => {
    const im = new Image();
    im.onload = () => resolve();
    im.onerror = () => reject(new Error(src));
    im.src = src;
  });

export const dragon = liveTheme(
  'dragon',
  { ko: '잠자는 용', tr: { ru: 'Спящий дракон', vi: 'Chú rồng ngủ' } },
  wrap => {
    wrap.innerHTML =
      `<div class="scene-stage" aria-hidden="true">` +
        `<img class="scene-layer" src="${noiseAsset('dragon-0.webp')}" alt="" decoding="async"/>` +
        `<img class="scene-layer dr-old1" data-show="1" src="${noiseAsset('dragon-1.webp')}" alt="" decoding="async"/>` +
        // 부품 층은 늘 켜 두고(꺼지면 아래 옛 0번 그림이 비쳐 용이 겹쳐 보임), 2·3단계 그림이 그 위에서 서서히 덮는다
        `<div class="dr-rig">` +
          `<img class="scene-layer" src="${noiseAsset('dragon-bg.webp')}" alt="" decoding="async"/>` +
          PARTS.map(p =>
            `<div class="dr-part dr-${p.id}" style="left:${pct(p.x, W)};top:${pct(p.y, H)};width:${pct(p.w, W)};--ox:${p.ox}%;--oy:${p.oy}%">` +
              `<img src="${noiseAsset(p.file)}" alt="" decoding="async"/></div>`).join('') +
        `</div>` +
        [2, 3].map(n => `<img class="scene-layer" data-show="${n}" src="${noiseAsset(`dragon-${n}.webp`)}" alt="" decoding="async"/>`).join('') +
      `</div>` +
      captions(['쉿, 용이 쿨쿨 자고 있어요', '어? 용이 한쪽 눈을 떴어요', '용이 고개를 들고 쳐다봐요', '용이 화났어요! 쉿…']);

    let alive = true;
    const say1 = wrap.querySelector<HTMLElement>('.theme-caption-text[data-show="1"]');
    Promise.all([noiseAsset('dragon-bg.webp'), ...PARTS.map(p => noiseAsset(p.file))].map(loadImage))
      .then(() => {
        if (!alive) return;
        wrap.classList.add('dr-on'); // 부품 층 켜기, 옛 1단계 그림(눈 뜬 용) 끄기
        if (say1) say1.textContent = '어? 용이 뒤척여요'; // 부품 용은 눈을 감은 채 고개만 든다
      })
      .catch(() => { /* 옛 그림 방식 그대로 */ });

    // 탭이 숨으면 반복 움직임을 멈춘다
    const onVis = () => wrap.classList.toggle('dr-paused', document.hidden);
    document.addEventListener('visibilitychange', onVis);
    onVis();

    return {
      destroy() {
        alive = false;
        document.removeEventListener('visibilitychange', onVis);
      },
    };
  },
);
