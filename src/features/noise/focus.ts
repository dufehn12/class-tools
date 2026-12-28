// 집중 시간(정한 시간 동안 조용히)과 숨 고르기의 셈. DOM 없음
export const FOCUS_MINUTES = [3, 5, 10, 15, 20] as const;

export interface Focus { totalMs: number; endAt: number; quietMs: number }
export const startFocus = (min: number, now: number): Focus => ({ totalMs: min * 60e3, endAt: now + min * 60e3, quietMs: 0 });
export const focusLeft = (f: Focus, now: number) => Math.max(0, f.endAt - now);
// 조용했던 만큼만 쌓는다. 시끄러워도 줄지 않는다(벌이 아니게)
export function tickFocus(f: Focus, dtMs: number, quiet: boolean): void {
  if (quiet) f.quietMs = Math.min(f.totalMs, f.quietMs + dtMs);
}

// 숨 고르기: 4초 들이쉬고 4초 내쉬기를 다섯 번
export const BREATH_MS = 4000;
export const BREATHS = 5;
export function breathAt(ms: number): { round: number; phase: 'in' | 'out' } | null {
  const step = Math.floor(Math.max(0, ms) / BREATH_MS);
  return step >= BREATHS * 2 ? null : { round: Math.floor(step / 2) + 1, phase: step % 2 ? 'out' : 'in' };
}
