import { liveTheme, captions, noiseAsset } from './types';

// 잠자는 용: 단계마다 그림 한 장(0 쿨쿨, 1 한쪽 눈, 2 고개 들고 노려봄, 3 콧김). 0번은 바닥에 깔아 전환 중 빈 화면이 없게 한다.
export const dragon = liveTheme(
  'dragon',
  { ko: '잠자는 용', tr: { ru: 'Спящий дракон', vi: 'Chú rồng ngủ' } },
  wrap => {
    wrap.innerHTML =
      `<div class="scene-stage" aria-hidden="true">` +
        `<img class="scene-layer" src="${noiseAsset('dragon-0.webp')}" alt="" decoding="async"/>` +
        [1, 2, 3].map(n => `<img class="scene-layer" data-show="${n}" src="${noiseAsset(`dragon-${n}.webp`)}" alt="" decoding="async"/>`).join('') +
      `</div>` +
      captions(['쉿, 용이 쿨쿨 자고 있어요', '어? 용이 한쪽 눈을 떴어요', '용이 고개를 들고 쳐다봐요', '용이 화났어요! 쉿…']);
    return {};
  },
);
