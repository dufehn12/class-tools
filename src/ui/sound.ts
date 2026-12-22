// 파일 없이 만드는 짧고 부드러운 효과음. 설정에서 끄면 아무 소리도 나지 않는다.
import type { AppContext } from '../core/registry';

type Note = [freq: number, at: number, len: number];
const SOUNDS = {
  tick: [[880, 0, 0.05]],
  pop: [[520, 0, 0.09], [780, 0.06, 0.12]],
  done: [[660, 0, 0.5], [880, 0.35, 0.5], [990, 0.7, 0.9]],
} satisfies Record<string, Note[]>;

let ac: AudioContext | null = null;

export function playSound(ctx: AppContext, name: keyof typeof SOUNDS): void {
  if (!ctx.store.get().sound || typeof AudioContext === 'undefined') return;
  try {
    ac ??= new AudioContext();
    void ac.resume();
    for (const [freq, at, len] of SOUNDS[name] as Note[]) {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      const t = ac.currentTime + at;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(name === 'tick' ? 0.05 : 0.15, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + len);
      osc.connect(gain).connect(ac.destination);
      osc.start(t);
      osc.stop(t + len + 0.05);
    }
  } catch { /* 소리가 안 나도 도구는 계속 쓴다 */ }
}
