import type { Stage } from '../../../core/types';
import { isObj } from '../../../core/tools';

// 조용한 시간에 무작위로 하나씩 찾아 모으기(달 기지의 별자리, 공룡 박물관의 화석).
// 아직 없는 것이 먼저 나오고, 다 모으면 아무거나 다시 나온다. 조금 소리 나면(1단계) 멈추고,
// 시끄러우면(2·3단계) 지금 드러나던 것이 일부 되돌아간다. 이미 찾아 도감에 든 것은 잃지 않는다.
export interface Bag {
  got: number[]; // 찾은 차례대로의 번호
  now: number; // 지금 드러나는 중인 것(-1이면 아직 안 정함)
  ms: number; // 지금 것에 쌓인 조용한 시간
}
export interface Keeper { load(): Bag; save(bag: Bag): void }

const SAVE_MS = 15000;
// 시끄러울 때 1초마다 되돌아가는 몫(전체에 대한 비율). 한 번 시끄러워질 때마다 많아도 절반까지만 되돌아간다
const LOSE = [0, 0, 0.04, 0.08];
const KEEP = 0.5;

export const emptyBag = (): Bag => ({ got: [], now: -1, ms: 0 });

// 저장값은 믿을 수 없으니 없는 번호와 겹친 번호를 버린다
export function parseBag(raw: unknown, total: number): Bag {
  if (!isObj(raw)) return emptyBag();
  const ok = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < total;
  const got = Array.isArray(raw.got) ? [...new Set(raw.got.filter(ok))] : [];
  const now = ok(raw.now) ? raw.now : -1;
  const ms = typeof raw.ms === 'number' && Number.isFinite(raw.ms) && raw.ms > 0 && now >= 0 ? raw.ms : 0;
  return { got, now, ms };
}

export function pickNext(got: number[], total: number, avoid: number, rnd = Math.random): number {
  const all = Array.from({ length: total }, (_, i) => i);
  const fresh = all.filter(i => !got.includes(i));
  const pool = fresh.length ? fresh : all.filter(i => i !== avoid || total === 1);
  return pool[Math.min(pool.length - 1, Math.floor(rnd() * pool.length))];
}

export class Collector {
  readonly bag: Bag;
  private unsaved = 0;
  private floor = -1; // 이번에 시끄러운 동안 더 내려가지 않을 자리(-1이면 시끄럽지 않음)
  constructor(private total: number, private needMs: number, private keep?: Keeper, private rnd = Math.random) {
    this.bag = keep?.load() ?? emptyBag();
    if (this.bag.now < 0) this.bag.now = pickNext(this.bag.got, total, -1, rnd);
  }
  get progress() { return Math.min(1, this.bag.ms / this.needMs); }

  // 다 드러나면 그 번호를, 아니면 null을 돌려준다. 다음 것은 next()를 부를 때 시작한다
  tick(dt: number, stage: Stage): number | null {
    if (this.progress >= 1) return null;
    if (stage >= 2) { this.lose(dt, stage); return null; }
    if (stage !== 0) return null; // 1단계는 멈추기만. 1단계와 2단계를 오가도 절반 넘게 잃지 않는다
    this.floor = -1;
    this.bag.ms += dt;
    this.unsaved += dt;
    if (this.progress < 1) {
      if (this.unsaved >= SAVE_MS) this.save();
      return null;
    }
    const n = this.bag.now;
    if (!this.bag.got.includes(n)) this.bag.got.push(n);
    this.save();
    return n;
  }
  private lose(dt: number, stage: Stage) {
    if (this.floor < 0) this.floor = this.bag.ms * KEEP;
    const to = Math.max(this.floor, this.bag.ms - (dt / 1000) * LOSE[stage] * this.needMs);
    if (to === this.bag.ms) return;
    this.bag.ms = to;
    this.unsaved += dt;
    if (this.unsaved >= SAVE_MS || to === this.floor) this.save();
  }
  next(): number {
    this.bag.now = pickNext(this.bag.got, this.total, this.bag.now, this.rnd);
    this.bag.ms = 0;
    this.save();
    return this.bag.now;
  }
  save() { this.unsaved = 0; this.keep?.save(this.bag); }
}
