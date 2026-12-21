import type { Stage } from '../../core/types';

export function rmsToDbfs(buf: Float32Array): number {
  let sum = 0;
  for (const v of buf) sum += v * v;
  const rms = Math.sqrt(sum / buf.length);
  return rms > 0 ? Math.max(-100, 20 * Math.log10(rms)) : -100;
}

export const NOISE_SMOOTHING = { attackMs: 1500, releaseMs: 3000 };

// 올라갈 땐 attack, 내려갈 땐 더 느린 release로 따라가는 지수 이동 평균
export class Smoother {
  value: number;
  constructor(private o: { attackMs: number; releaseMs: number; initial: number }) { this.value = o.initial; }
  update(value: number, dtMs: number): number {
    const tau = value > this.value ? this.o.attackMs : this.o.releaseMs;
    this.value += (value - this.value) * (1 - Math.exp(-dtMs / tau));
    return this.value;
  }
}

export function stageFor(db: number, thresholdDb: number): Stage {
  if (db < thresholdDb - 10) return 0;
  if (db < thresholdDb) return 1;
  if (db < thresholdDb + 8) return 2;
  return 3;
}

export const displayNumber = (dbfs: number) => Math.min(120, Math.max(0, Math.round(dbfs + 100)));

// '교실 소리 맞추기': 조용할 때의 소리(가운뎃값이라 기침 몇 번은 무시)를 잰다.
// 평소 목소리도 쟀고 충분히 크면 둘의 가운데를, 아니면 조용할 때보다 20dB 위를 "시끄러움" 기준으로 삼는다.
export const CALIB_MARGIN_DB = 20;
export const VOICE_MIN_GAP_DB = 10; // 평소 목소리가 이만큼도 안 크면 말을 안 한 것으로 본다
export const THRESHOLD_RANGE = { min: -60, max: -10 }; // 설정 슬라이더 범위와 같다
export type Calibration = { ok: true; thresholdDb: number } | { ok: false; reason: 'silent' | 'loud' | 'few' };

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

export function calibrateThreshold(samples: number[], voice: number[] = []): Calibration {
  if (samples.length < 20) return { ok: false, reason: 'few' };
  const floor = median(samples);
  if (floor <= -90) return { ok: false, reason: 'silent' }; // 마이크가 꺼졌거나 소리가 안 들어옴
  if (floor >= -25) return { ok: false, reason: 'loud' };   // 이미 시끄러운 때 눌렀음
  const v = voice.length >= 20 ? median(voice) : -Infinity;
  const raw = v - floor >= VOICE_MIN_GAP_DB ? (floor + v) / 2 : floor + CALIB_MARGIN_DB;
  const thresholdDb = Math.min(THRESHOLD_RANGE.max, Math.max(THRESHOLD_RANGE.min, Math.round(raw)));
  return { ok: true, thresholdDb };
}

// 목소리 단계: 활동에 맞게 고르면 0단계 기준에 이만큼 더한 곳이 "시끄러움" 기준이 된다
export const VOICE_LEVELS = [
  { name: '조용히', offsetDb: 0 },
  { name: '속삭임', offsetDb: 6 },
  { name: '모둠 이야기', offsetDb: 12 },
  { name: '발표', offsetDb: 18 },
] as const;
export const clampLevel = (n: number) => (n >= 0 && n <= 3 ? Math.round(n) : 0);
export const levelThreshold = (baseDb: number, level: number) => baseDb + VOICE_LEVELS[clampLevel(level)].offsetDb;
