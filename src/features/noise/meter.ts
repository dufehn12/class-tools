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

// '조용 5초 맞추기': 조용할 때의 소리(가운뎃값이라 기침 몇 번은 무시)보다 20dB 위를 "시끄러움" 기준으로 삼는다.
export const CALIB_MARGIN_DB = 20;
export const THRESHOLD_RANGE = { min: -60, max: -10 }; // 설정 슬라이더 범위와 같다
export type Calibration = { ok: true; thresholdDb: number } | { ok: false; reason: 'silent' | 'loud' | 'few' };

export function calibrateThreshold(samples: number[]): Calibration {
  if (samples.length < 20) return { ok: false, reason: 'few' };
  const sorted = [...samples].sort((a, b) => a - b);
  const floor = sorted[Math.floor(sorted.length / 2)];
  if (floor <= -90) return { ok: false, reason: 'silent' }; // 마이크가 꺼졌거나 소리가 안 들어옴
  if (floor >= -25) return { ok: false, reason: 'loud' };   // 이미 시끄러운 때 눌렀음
  const thresholdDb = Math.min(THRESHOLD_RANGE.max, Math.max(THRESHOLD_RANGE.min, Math.round(floor + CALIB_MARGIN_DB)));
  return { ok: true, thresholdDb };
}
