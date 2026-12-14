import { liveTheme, captions, noiseAsset } from './types';

// 햇살 다락방: 조용하면 책장이 넘어가고 이야기 종이 조각 7개가 빛줄기 안 호 모양 자리에 떠오른다.
// 조금 시끄러우면 아이가 고개를 들고 조각이 멈추며, 시끄러우면 빛줄기가 거의 꺼지고 조각이 흐려진다.
// 아주 시끄러우면 책을 덮고 조각들이 떨어지지 않고 책 속으로 부드럽게 되돌아간다.
const SPAWN_MS = 5000;
const FLIP_MS = 7000;
const RISE_MS = 2200;
const RETURN_MS = 1100;

// 책 위치(16:9 스테이지 기준 % 좌표)
const BOOK_X = 53.5;
const BOOK_Y = 61.0;

// 빛줄기 안쪽 호 모양 고정 자리(가로 6~94%, 세로 8~92% 안전 영역 내)
const STORY_SLOTS: { file: string; x: number; y: number }[] = [
  { file: 'reader-story-0.webp', x: 46, y: 31 }, // 별
  { file: 'reader-story-1.webp', x: 35, y: 33 }, // 배
  { file: 'reader-story-2.webp', x: 56, y: 32 }, // 고래
  { file: 'reader-story-3.webp', x: 26, y: 40 }, // 달
  { file: 'reader-story-4.webp', x: 65, y: 33 }, // 열기구
  { file: 'reader-story-5.webp', x: 42, y: 45 }, // 성
  { file: 'reader-story-6.webp', x: 52, y: 46 }, // 새
];

interface CutoutState {
  active: boolean;
  returning: boolean;
  progress: number; // 0 = 책 속, 1 = 호 모양 자리
  alpha: number;
  floatT: number;
}

export const reader = liveTheme(
  'reader',
  { ko: '햇살 다락방', tr: { ru: 'Солнечный чердак', vi: 'Gác mái nắng ấm' } },
  wrap => {
    wrap.innerHTML =
      `<div class="scene-stage" aria-hidden="true">` +
        `<img class="rd-bg rd-bg-base" src="${noiseAsset('reader-0.webp')}" alt="" decoding="async"/>` +
        `<img class="rd-bg" data-show="1" src="${noiseAsset('reader-1.webp')}" alt="" decoding="async"/>` +
        `<img class="rd-bg" data-show="2" src="${noiseAsset('reader-2.webp')}" alt="" decoding="async"/>` +
        `<img class="rd-bg" data-show="3" src="${noiseAsset('reader-3.webp')}" alt="" decoding="async"/>` +
        `<div class="rd-beam"></div>` +
        `<div class="rd-page-turn"></div>` +
        `<div class="rd-story-layer">` +
          STORY_SLOTS.map(s => `<img class="rd-item" src="${noiseAsset(s.file)}" alt="" decoding="async"/>`).join('') +
        `</div>` +
      `</div>` +
      captions(['쉿, 책 읽는 중이에요', '어? 무슨 소리지?', '시끄러워서 집중이 안 돼요', '책을 읽을 수 없어요']);

    const items = [...wrap.querySelectorAll<HTMLImageElement>('.rd-item')];
    const pageTurn = wrap.querySelector<HTMLElement>('.rd-page-turn')!;
    const say0 = wrap.querySelector<HTMLElement>('.theme-caption-text[data-show="0"]')!;
    const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const states: CutoutState[] = STORY_SLOTS.map(() => ({
      active: false, returning: false, progress: 0, alpha: 0, floatT: 0,
    }));

    let shown = 0;
    let spawnAcc = 0;
    let flipAcc = 0;
    let said = -1;

    return {
      stage(s) {
        if (s === 3) {
          // 아주 시끄러우면 조각을 떨어뜨리지 않고 책 속으로 되돌린다
          for (const st of states) {
            if (st.active || st.progress > 0.02) {
              st.active = false;
              st.returning = true;
            }
          }
          shown = 0;
          spawnAcc = 0;
        }
      },
      frame(dt, stage) {
        if (stage === 0) {
          spawnAcc += dt;
          flipAcc += dt;
          if (shown < STORY_SLOTS.length && spawnAcc >= SPAWN_MS) {
            const st = states[shown++];
            st.active = true;
            st.returning = false;
            spawnAcc = 0;
          }
          if (flipAcc >= FLIP_MS) {
            flipAcc = 0;
            if (!reduced) {
              pageTurn.classList.remove('flip');
              void pageTurn.getBoundingClientRect();
              pageTurn.classList.add('flip');
            }
          }
        }

        if (said !== shown) {
          said = shown;
          say0.textContent = shown > 0 ? '책 속 이야기가 펼쳐져요' : '쉿, 책 읽는 중이에요';
        }

        const stageWidth = wrap.clientWidth || 1920;
        const stageHeight = wrap.clientHeight || 1080;
        // 16:9 cover 스테이지 크기 계산
        const cw = Math.max(stageWidth, (stageHeight * 16) / 9);
        const ch = Math.max(stageHeight, (stageWidth * 9) / 16);

        states.forEach((st, i) => {
          const el = items[i];
          if (st.active) {
            if (stage === 0) {
              st.progress = Math.min(1, st.progress + dt / RISE_MS);
              st.floatT += dt / 1000;
            }
            // 단계 1은 제자리 멈춤, 단계 2는 흐려짐
            const targetAlpha = stage === 2 ? 0.28 : 1;
            const speed = stage === 2 ? 500 : 700;
            st.alpha += (targetAlpha - st.alpha) * (1 - Math.exp(-dt / speed));
          } else if (st.returning) {
            st.progress = Math.max(0, st.progress - dt / RETURN_MS);
            st.alpha = Math.max(0, st.progress * 0.95);
            if (st.progress <= 0.005) {
              st.returning = false;
              st.progress = 0;
              st.alpha = 0;
            }
          } else {
            st.alpha = 0;
          }

          if (st.alpha < 0.01) {
            el.style.opacity = '0';
            return;
          }

          const e = 1 - (1 - st.progress) ** 3;
          const slot = STORY_SLOTS[i];
          const bob = reduced ? 0 : Math.sin(st.floatT * 1.1 + i * 1.3) * 0.9 * e;
          const rot = reduced ? 0 : Math.sin(st.floatT * 0.75 + i) * 4.5 * e;
          const xPct = BOOK_X + (slot.x - BOOK_X) * e;
          const yPct = BOOK_Y + (slot.y - BOOK_Y) * e + bob;
          const px = (xPct / 100) * cw;
          const py = (yPct / 100) * ch;
          const scale = 0.28 + 0.72 * e;

          el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) scale(${scale.toFixed(3)}) rotate(${rot.toFixed(2)}deg)`;
          el.style.opacity = st.alpha.toFixed(3);
        });
      },
    };
  },
);
