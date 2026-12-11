import type { Stage, Translatable } from '../../../core/types';

export interface ThemeInstance { setStage(stage: Stage): void; destroy(): void }
export interface NoiseTheme { id: string; title: Translatable; create(host: HTMLElement): ThemeInstance }

export interface LiveScene {
  frame?(dtMs: number, stage: Stage, nowMs: number): void; // 매 프레임: 자라기·모이기·물결 같은 시간 연출
  stage?(stage: Stage): void;
  destroy?(): void;
}

// 화면 한 장 + 프레임 루프. 요소의 data-show="0 1" 은 그 단계에서만 보인다(themes.css).
export function liveTheme(id: string, title: Translatable, mount: (wrap: HTMLElement) => LiveScene): NoiseTheme {
  return {
    id, title,
    create(host) {
      const wrap = document.createElement('div');
      wrap.className = `theme theme-${id}`;
      wrap.dataset.stage = '0';
      host.append(wrap);
      const scene = mount(wrap);
      let stage: Stage = 0, raf = 0, last = 0;
      const tick = (now: number) => {
        scene.frame!(last ? Math.min(now - last, 100) : 16, stage, now); // 탭이 숨었다 돌아와도 한꺼번에 건너뛰지 않게
        last = now;
        raf = requestAnimationFrame(tick);
      };
      if (scene.frame && typeof requestAnimationFrame === 'function') raf = requestAnimationFrame(tick);
      return {
        setStage(s) { stage = s; wrap.dataset.stage = String(s); scene.stage?.(s); },
        destroy() { cancelAnimationFrame(raf); scene.destroy?.(); wrap.remove(); },
      };
    },
  };
}

// 단계마다 하나씩 보이는 아래쪽 안내 글
export const captions = (texts: [string, string, string, string]) =>
  texts.map((t, s) => `<p class="theme-caption" data-show="${s}">${t}</p>`).join('');

// 단계가 바뀔 때 숫자를 부드럽게 따라가게: 올라갈 땐 빨리, 내려갈 땐 천천히
export function ease(cur: number, target: number, dtMs: number, upMs = 600, downMs = 2500): number {
  return cur + (target - cur) * (1 - Math.exp(-dtMs / (target > cur ? upMs : downMs)));
}

// 늘 같은 자리에 그리도록 씨앗 있는 난수
export function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

export const INK = '#4a3b36';
