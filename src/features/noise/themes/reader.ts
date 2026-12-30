import type { Stage } from '../../../core/types';
import { liveTheme, captions, ease, noiseAsset } from './types';

// 햇살 다락방: 조용하면 아이가 책을 읽고 이야기 종이 조각 7개가 책에서 떠오른다.
// 조금 시끄러우면 고개를 들고, 시끄러우면 얼굴을 찌푸리고 커튼이 날리며, 아주 시끄러우면 책을 덮고 귀를 막는다.
// 전등·커튼은 소리가 커질수록 크게 흔들린다. 조각들은 3단계에 떨어지지 않고 책 속으로 되돌아간다.
const SPAWN_MS = 5000;
const RISE_MS = 2200;
const RETURN_MS = 1100;

// 배경 위에 따로 얹는 부품. 자리는 1920×1080 그림 기준 px, 회전 중심은 부품 상자 안의 %.
// show: 그 단계에서만 보임. 없으면 늘 보임. 아이 부품은 모두 같은 크기의 판에 그려져 자리가 같다.
const W = 1920, H = 1080;
const CHILD = { x: 584, y: 166, w: 752 };
const CURTAIN = { x: 120, y: 214, w: 300, ox: 50, oy: 6.5 }; // 배경에 그려진 커튼 봉의 오른쪽 끝
const HEAD = { ...CHILD, ox: 55, oy: 37 };
const PARTS: { file: string; x: number; y: number; w: number; ox?: number; oy?: number; show?: string; move?: 'lamp' | 'curtain' | 'head' }[] = [
  { file: 'reader-curtain.webp', ...CURTAIN, show: '0 1', move: 'curtain' },
  { file: 'reader-curtain-blow.webp', ...CURTAIN, show: '2 3', move: 'curtain' },
  { file: 'reader-lamp.webp', x: 360, y: 131, w: 560, ox: 49.9, oy: 0, move: 'lamp' },
  { file: 'reader-plant.webp', x: 1480, y: 533, w: 240 },
  { file: 'reader-body.webp', ...CHILD, show: '0 1 2' },
  { file: 'reader-head-0.webp', ...HEAD, show: '0', move: 'head' },
  { file: 'reader-head-1.webp', ...HEAD, show: '1', move: 'head' },
  { file: 'reader-head-2.webp', ...HEAD, show: '2', move: 'head' },
  { file: 'reader-ears.webp', ...CHILD, show: '3' },
];
const pct = (n: number, total: number) => `${((n / total) * 100).toFixed(3)}%`;

// 단계별 움직임 크기(도). 소리가 커질수록 크게 흔들리고, 한 번 오가는 시간은 늘 2초가 넘는다(깜빡임·떨림 없음).
const SWING = { lamp: [0.8, 3.5, 8, 11], curtain: [0.5, 1, 1.6, 2.4], nod: [1.4, 0.8, 1.6, 0] };
const HEAD_AT = [0, 3, 4, 0]; // 단계별 고개 각도
export const swing = (stage: Stage) => ({ lamp: SWING.lamp[stage], curtain: SWING.curtain[stage], nod: SWING.nod[stage], head: HEAD_AT[stage] });

// 책 위치(16:9 스테이지 기준 % 좌표)
const BOOK_X = 43;
const BOOK_Y = 50;

// 이야기 조각이 머무는 자리: 전등·아이·시간판·안내 글을 피한 양옆 벽
const STORY_SLOTS: { file: string; x: number; y: number }[] = [
  { file: 'reader-story-0.webp', x: 40, y: 20 }, // 별
  { file: 'reader-story-1.webp', x: 60.5, y: 41 }, // 배
  { file: 'reader-story-2.webp', x: 33, y: 47 }, // 고래
  { file: 'reader-story-3.webp', x: 60, y: 21 }, // 달
  { file: 'reader-story-4.webp', x: 68, y: 53 }, // 열기구
  { file: 'reader-story-5.webp', x: 30, y: 60 }, // 성
  { file: 'reader-story-6.webp', x: 68.5, y: 30 }, // 새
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
        `<img class="rd-bg" src="${noiseAsset('reader-bg.webp')}" alt="" decoding="async"/>` +
        `<img class="rd-bg rd-dusk" data-show="1 2 3" src="${noiseAsset('reader-bg-dusk.webp')}" alt="" decoding="async"/>` +
        PARTS.map(p =>
          `<img class="rd-part"${p.show ? ` data-show="${p.show}"` : ''}${p.move ? ` data-move="${p.move}"` : ''} src="${noiseAsset(p.file)}" alt="" decoding="async" ` +
          `style="left:${pct(p.x, W)};top:${pct(p.y, H)};width:${pct(p.w, W)};transform-origin:${p.ox ?? 50}% ${p.oy ?? 100}%"/>`).join('') +
        `<div class="rd-story-layer">` +
          STORY_SLOTS.map(s => `<img class="rd-item" src="${noiseAsset(s.file)}" alt="" decoding="async"/>`).join('') +
        `</div>` +
      `</div>` +
      captions(['쉿, 책 읽는 중이에요', '어? 무슨 소리지?', '시끄러워서 집중이 안 돼요', '책을 읽을 수 없어요']);

    const items = [...wrap.querySelectorAll<HTMLImageElement>('.rd-item')];
    const movers = (name: string) => [...wrap.querySelectorAll<HTMLElement>(`[data-move="${name}"]`)];
    const lamp = movers('lamp'), curtain = movers('curtain'), head = movers('head');

    // 배경이나 부품을 하나라도 못 불러오면 옛 그림 4장(단계마다 한 장)으로 돌아간다
    const useOld = () => {
      if (wrap.classList.contains('rd-old')) return;
      wrap.classList.add('rd-old');
      wrap.querySelector('.rd-story-layer')!.insertAdjacentHTML('beforebegin', [0, 1, 2, 3].map(n =>
        `<img class="rd-bg rd-old-bg"${n ? ` data-show="${n}"` : ''} src="${noiseAsset(`reader-${n}.webp`)}" alt="" decoding="async"/>`).join(''));
    };
    wrap.querySelectorAll('.rd-bg, .rd-part').forEach(el => el.addEventListener('error', useOld));
    const say0 = wrap.querySelector<HTMLElement>('.theme-caption-text[data-show="0"]')!;
    const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const states: CutoutState[] = STORY_SLOTS.map(() => ({
      active: false, returning: false, progress: 0, alpha: 0, floatT: 0,
    }));

    let shown = 0;
    let spawnAcc = 0;
    const now = { lamp: 0, curtain: 0, nod: 0, head: 0 };
    let t = 0;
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
        // 흔들림 크기를 천천히 바꿔 단계가 넘어갈 때 튀지 않게
        const to = swing(stage);
        for (const k of ['lamp', 'curtain', 'nod', 'head'] as const) now[k] = ease(now[k], to[k], dt, 600, 1500);
        t += reduced ? 0 : dt / 1000;
        const turn = (els: HTMLElement[], css: string) => els.forEach(el => { el.style.transform = css; });
        turn(lamp, `rotate(${(reduced ? 0 : now.lamp * Math.sin(t * 2.6)).toFixed(2)}deg)`);
        turn(curtain, `skewX(${(reduced ? 0 : now.curtain * Math.sin(t * 1.7)).toFixed(2)}deg)`);
        turn(head, `rotate(${(now.head + (reduced ? 0 : now.nod * Math.sin(t * 1.3))).toFixed(2)}deg)`);

        if (stage === 0) {
          spawnAcc += dt;
          if (shown < STORY_SLOTS.length && spawnAcc >= SPAWN_MS) {
            const st = states[shown++];
            st.active = true;
            st.returning = false;
            spawnAcc = 0;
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
