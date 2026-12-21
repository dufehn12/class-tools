// 오늘의 목표: 조용했던 시간을 하루 단위로 쌓는다. 시끄러워도 쌓인 시간은 줄지 않고 멈추기만 한다(벌이 아니게).
export interface QuietDay { date: string; quietSec: number; bestSec: number; done: boolean }

export const localDay = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// 날짜가 다르면 새 하루로 시작한다
export const freshDay = (saved: QuietDay, today: string): QuietDay =>
  saved.date === today ? { ...saved } : { date: today, quietSec: 0, bestSec: 0, done: false };

export class QuietClock {
  streakSec = 0;
  constructor(public day: QuietDay) {}
  // 조용하면 시간을 쌓는다. 목표를 처음 넘은 순간에만 true
  tick(dtSec: number, quiet: boolean, goalMin: number): boolean {
    if (!quiet) { this.streakSec = 0; return false; }
    this.day.quietSec += dtSec;
    this.streakSec += dtSec;
    this.day.bestSec = Math.max(this.day.bestSec, this.streakSec);
    if (!this.day.done && goalMin > 0 && this.day.quietSec >= goalMin * 60) return (this.day.done = true);
    return false;
  }
}

export const fmtDuration = (sec: number) => (sec < 60 ? `${Math.floor(sec)}초` : `${Math.floor(sec / 60)}분`);
