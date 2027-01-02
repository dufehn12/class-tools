import { publicImage } from '../../../core/assets';
import type { Stage, Translatable } from '../../../core/types';
import type { Keeper } from './collect';

export interface ThemeInstance { setStage(stage: Stage): void; destroy(): void }
export interface NoiseTheme { id: string; title: Translatable; create(host: HTMLElement, keep?: Keeper): ThemeInstance } // keep: 모은 것을 저장하는 테마만 쓴다

export interface LiveScene {
  frame?(dtMs: number, stage: Stage, nowMs: number): void; // 매 프레임: 자라기·모이기·물결 같은 시간 연출
  stage?(stage: Stage): void;
  destroy?(): void;
}

// 단계가 바뀐 뒤 최소 유지 시간(경계에서 깜빡임 방지)
export const STAGE_HOLD_MS = 1500;

// 정적 일러스트 경로(배포 base 경로 대응)
export const noiseAsset = (file: string) => publicImage('noise/' + file);

// 화면 한 장 + 프레임 루프 + 최소 단계 유지(1.5초) + 공통 어둡기 오버레이
export function liveTheme(id: string, title: Translatable, mount: (wrap: HTMLElement, keep?: Keeper) => LiveScene): NoiseTheme {
  return {
    id, title,
    create(host, keep) {
      const wrap = document.createElement('div');
      wrap.className = `theme theme-${id}`;
      wrap.dataset.stage = '0';
      wrap.dataset.dir = 'down';
      host.append(wrap);

      const scene = mount(wrap, keep);

      // 모든 테마 공통 어둡기 오버레이(일러스트 위, 안내 캡슐 아래)
      const dim = document.createElement('div');
      dim.className = 'theme-dim';
      dim.setAttribute('aria-hidden', 'true');
      wrap.append(dim);

      let stage: Stage = 0;
      let initialized = false;
      let lastChange = 0;
      let pending: Stage | null = null;
      let holdTimer: ReturnType<typeof setTimeout> | null = null;
      let raf = 0;
      let last = 0;

      const applyStage = (next: Stage) => {
        const prev = stage;
        stage = next;
        wrap.dataset.dir = next > prev ? 'up' : 'down';
        wrap.dataset.stage = String(next);
        scene.stage?.(next);
      };

      const clearHold = () => {
        if (holdTimer !== null) {
          clearTimeout(holdTimer);
          holdTimer = null;
        }
      };

      const tick = (now: number) => {
        scene.frame!(last ? Math.min(now - last, 100) : 16, stage, now); // 탭이 숨었다 돌아와도 한꺼번에 건너뛰지 않게
        last = now;
        raf = requestAnimationFrame(tick);
      };
      if (scene.frame && typeof requestAnimationFrame === 'function') raf = requestAnimationFrame(tick);

      return {
        setStage(s) {
          const now = performance.now();
          if (!initialized) {
            // 처음 호출은 즉시 적용(초기 동기화 및 테스트 대응)
            initialized = true;
            lastChange = now;
            applyStage(s);
            return;
          }
          if (s === stage) {
            pending = null;
            clearHold();
            return;
          }
          const elapsed = now - lastChange;
          if (elapsed >= STAGE_HOLD_MS) {
            pending = null;
            clearHold();
            lastChange = now;
            applyStage(s);
          } else {
            pending = s;
            if (holdTimer === null) {
              holdTimer = setTimeout(() => {
                holdTimer = null;
                if (pending !== null && pending !== stage) {
                  const target = pending;
                  pending = null;
                  lastChange = performance.now();
                  applyStage(target);
                }
              }, STAGE_HOLD_MS - elapsed);
            }
          }
        },
        destroy() {
          clearHold();
          cancelAnimationFrame(raf);
          scene.destroy?.();
          wrap.remove();
        },
      };
    },
  };
}

// 아래 가운데 어두운 반투명 안내 캡슐 + 왼쪽 4단계 점
export const captions = (texts: [string, string, string, string]) =>
  `<div class="theme-caption" role="status" aria-live="polite">` +
  `<span class="theme-dots" aria-hidden="true">${[0, 1, 2, 3].map(i => `<i class="theme-dot" data-dot="${i}"></i>`).join('')}</span>` +
  `<span class="theme-caption-stack">${texts.map((t, s) => `<span class="theme-caption-text" data-show="${s}">${t}</span>`).join('')}</span>` +
  `</div>`;

// 단계가 바뀔 때 숫자를 부드럽게 따라가게: 올라갈 땐 빨리(0.6초), 내려갈 땐 천천히(2.5초)
export function ease(cur: number, target: number, dtMs: number, upMs = 600, downMs = 2500): number {
  return cur + (target - cur) * (1 - Math.exp(-dtMs / (target > cur ? upMs : downMs)));
}

// 늘 같은 자리에 그리도록 씨앗 있는 난수
export function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
