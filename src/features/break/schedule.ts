import type { Period, Settings, Weekday } from '../../core/types';

export const sortedBell = (bell: Period[]): Period[] => [...bell].sort((a, b) => a.start.localeCompare(b.start));

const atTime = (now: Date, hm: string) => {
  const [h, m] = hm.split(':').map(Number);
  const d = new Date(now);
  d.setHours(h, m, 0, 0);
  return d;
};

export function findNextPeriod(now: Date, bell: Period[]): { index: number; period: Period; start: Date } | null {
  const sorted = sortedBell(bell);
  const index = sorted.findIndex(p => atTime(now, p.start) > now);
  return index < 0 ? null : { index, period: sorted[index], start: atTime(now, sorted[index].start) };
}

export function subjectIdFor(now: Date, index: number, timetable: Settings['timetable']): string | null {
  const day = now.getDay();
  if (day === 0 || day === 6) return null;
  return timetable[day as Weekday]?.[index] ?? null;
}

export const manualEnd = (now: Date, minutes: number) => new Date(now.getTime() + minutes * 60e3);

export function formatRemaining(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), s = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}
