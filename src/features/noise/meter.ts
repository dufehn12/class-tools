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
