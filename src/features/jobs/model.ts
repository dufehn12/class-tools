// 1인 1역 규칙: 역할·배정·돌리기 (화면 없는 순수 함수)
import type { Student, Translatable } from '../../core/types';
import { shuffle, type Rnd } from '../../core/roster';
import { isObj } from '../../core/tools';

export interface Job { id: string; name: string; need: number; locked: boolean; who: string[] } // who: 학생 id, ''는 빈 자리
export interface JobsData { jobs: Job[]; rest: string[]; pinned: string[]; since: string;
  every: number; // 며칠마다 바꿀까 (0 = 알리지 않기). 저절로 돌리지는 않고 알려만 준다
  today: { day: string; done: string[]; cover: Record<string, string> }; // 그날 하루만: 다 한 학생, 결석한 학생 → 대신할 학생
} // pinned: 돌려도 그대로인 학생, since: 마지막으로 나누거나 돌린 날
export type Spot = { job: string; i: number } | { job: null; i: number }; // job null = 쉬는 사람

export const EVERY = [[0, '알리지 않기'], [7, '1주'], [14, '2주'], [28, '4주']] as const;
export const MAX_JOBS = 16;
export const MAX_NEED = 10;
const t = (ko: string, ru: string, vi: string): Translatable => ({ ko, tr: { ru, vi } });
export const JOB_NAMES: Translatable[] = [
  t('칠판 정리', 'Вытирать доску', 'Lau bảng'),
  t('우유 나르기', 'Приносить молоко', 'Lấy sữa'),
  t('불 끄기', 'Выключать свет', 'Tắt đèn'),
  t('창문 열기', 'Открывать окна', 'Mở cửa sổ'),
  t('바닥 쓸기', 'Подметать пол', 'Quét lớp'),
  t('책상 줄 맞추기', 'Выравнивать парты', 'Xếp thẳng bàn'),
  t('책 정리', 'Расставлять книги', 'Xếp sách'),
  t('분리수거', 'Сортировать мусор', 'Phân loại rác'),
  t('나눠 주기', 'Раздавать листы', 'Phát giấy'),
  t('화분 물 주기', 'Поливать цветы', 'Tưới cây'),
  t('신발장 정리', 'Складывать обувь', 'Xếp tủ giày'),
  t('급식 정리', 'Убирать после обеда', 'Dọn sau bữa trưa'),
];
export const REST = t('이번에는 쉬어요', 'Сейчас отдыхаем', 'Lượt này nghỉ');
export const DUE = t('역할을 바꿀 때예요', 'Пора меняться', 'Đến lúc đổi việc');
export const ALL_DONE = t('맡은 일을 모두 했어요!', 'Все дела сделаны!', 'Đã làm xong hết!');
export const jobText = (name: string): Translatable => JOB_NAMES.find(x => x.ko === name) ?? { ko: name, tr: {} };

export const cleanName = (s: string) => s.replace(/\s+/g, ' ').trim().slice(0, 14);
const cleanNeed = (n: unknown) => Math.min(MAX_NEED, Math.max(1, Math.floor(Number(n)) || 1));
export const newJob = (name: string, need = 1): Job => ({ id: crypto.randomUUID(), name: cleanName(name), need: cleanNeed(need), locked: false, who: [] });

// 우리 반 인원에 맞게 역할마다 고르게 나눈다
export function evenNeeds(jobs: Job[], count: number): void {
  jobs.forEach((j, i) => { j.need = cleanNeed(Math.floor(count / jobs.length) + (i < count % jobs.length ? 1 : 0)); });
}

export function parseJobs(raw: unknown, count = 0): JobsData {
  const r = isObj(raw) ? raw : {};
  const strs = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  const seen = new Set<string>();
  let jobs: Job[];
  if (Array.isArray(r.jobs)) {
    jobs = r.jobs.filter((j): j is Record<string, unknown> & { id: string; name: string } =>
      isObj(j) && typeof j.id === 'string' && !!j.id && typeof j.name === 'string' && !!cleanName(j.name) && !seen.has(j.id) && !!seen.add(j.id))
      .slice(0, MAX_JOBS).map(j => ({ id: j.id, name: cleanName(j.name), need: cleanNeed(j.need), locked: j.locked === true, who: strs(j.who) }));
  } else {
    jobs = JOB_NAMES.map((x, i) => ({ id: `basic-${i}`, name: x.ko, need: 1, locked: false, who: [] }));
    if (count) evenNeeds(jobs, count);
  }
  const day = isObj(r.today) ? r.today : {};
  return { jobs, rest: strs(r.rest), pinned: strs(r.pinned), since: typeof r.since === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.since) ? r.since : '',
    every: EVERY.find(([n]) => n === r.every)?.[0] ?? 0,
    today: {
      day: typeof day.day === 'string' ? day.day : '', done: strs(day.done),
      cover: isObj(day.cover) ? Object.fromEntries(Object.entries(day.cover).filter((e): e is [string, string] => typeof e[1] === 'string')) : {},
    } };
}

// 명단·인원이 바뀐 뒤 앞뒤를 맞춘다: 지워진 학생은 빼고, 넘치거나 새로 온 학생은 쉬는 자리로
export function tidy(d: JobsData, roster: Student[]): void {
  const left = new Set(roster.map(s => s.id));
  const take = (id: string) => left.delete(id);
  const over: string[] = [];
  for (const j of d.jobs) {
    const who = j.who.map(id => (id && take(id) ? id : ''));
    // 자리가 줄면 빈 자리부터 없앤다
    while (who.length > j.need) {
      const gap = who.lastIndexOf('');
      if (gap >= 0) who.splice(gap, 1); else over.push(who.pop()!);
    }
    while (who.length < j.need) who.push('');
    j.who = who;
  }
  d.rest = [...d.rest.filter(take), ...over, ...left];
  d.pinned = d.pinned.filter(id => roster.some(s => s.id === id));
}

// 날이 바뀌면 오늘 확인과 대신할 친구를 비운다
export function freshDay(d: JobsData, day: string): void {
  if (d.today.day !== day) d.today = { day, done: [], cover: {} };
}

// 바꾸기로 한 날이 지났나
export function isDue(d: JobsData, day: string): boolean {
  if (!d.every || !d.since) return false;
  return Math.round((Date.parse(day) - Date.parse(d.since)) / 86400000) >= d.every;
}

// 역할이 있는 학생들 (빈 자리는 빼고)
const workers = (d: JobsData) => d.jobs.flatMap(j => j.who).filter(Boolean);
// 오늘 해야 할 일: 온 학생의 자리와, 대신할 친구가 정해진 결석 자리
export const duties = (d: JobsData, away: string[]) => workers(d).filter(id => !away.includes(id) || d.today.cover[id]);
export const uncovered = (d: JobsData, away: string[]) => workers(d).filter(id => away.includes(id) && (!d.today.cover[id] || away.includes(d.today.cover[id])));
export const allDone = (d: JobsData, away: string[]) => { const l = duties(d, away); return l.length > 0 && l.every(id => d.today.done.includes(id)); };

// 결석한 자리를 오늘 하루 대신할 친구: 쉬는 친구부터, 모자라면 맡은 일이 있는 친구 가운데서
export function coverAway(d: JobsData, away: string[], rnd: Rnd = Math.random): void {
  const need = uncovered(d, away);
  const busy = new Set(Object.entries(d.today.cover).filter(([id]) => !need.includes(id)).map(([, id]) => id));
  const free = (list: string[]) => shuffle(list.filter(id => id && !away.includes(id) && !busy.has(id)), rnd);
  const pool = [...free(d.rest), ...free(workers(d))];
  need.forEach((id, i) => { if (pool[i]) d.today.cover[id] = pool[i]; else delete d.today.cover[id]; });
}

export const isAssigned = (d: JobsData) => d.jobs.some(j => j.who.some(Boolean));

// 움직일 수 있는 자리: 고정한 역할과 고정한 학생은 빼고, 역할 순서대로 + 쉬는 자리
function freeSpots(d: JobsData): { spots: Spot[]; sizes: number[] } {
  const spots: Spot[] = [], sizes: number[] = [];
  for (const j of d.jobs) {
    if (j.locked) continue;
    const mine = j.who.flatMap((id, i): Spot[] => (d.pinned.includes(id) ? [] : [{ job: j.id, i }]));
    if (mine.length) sizes.push(mine.length);
    spots.push(...mine);
  }
  d.rest.forEach((id, i) => { if (!d.pinned.includes(id)) spots.push({ job: null, i }); });
  return { spots, sizes };
}
const listOf = (d: JobsData, s: Spot) => (s.job === null ? d.rest : d.jobs.find(j => j.id === s.job)?.who ?? []);
export const at = (d: JobsData, s: Spot): string => listOf(d, s)[s.i] ?? '';
const put = (d: JobsData, s: Spot, id: string) => { listOf(d, s)[s.i] = id; };

// 사람을 앞자리부터 채운다. 자리가 남으면 뒤가 빈다
function fill(d: JobsData, spots: Spot[], people: string[]): void {
  spots.forEach((s, i) => put(d, s, people[i] ?? ''));
  d.rest = d.rest.filter(Boolean);
}

export function assignAll(d: JobsData, rnd: Rnd = Math.random): void {
  const { spots } = freeSpots(d);
  fill(d, spots, shuffle(spots.map(s => at(d, s)).filter(Boolean), rnd));
}

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

// 몇 칸씩 밀까: 아무도 같은 역할에 남지 않고, 계속 돌리면 누구나 모든 역할을 한 번은 하게 되는 가장 작은 수.
// 둘 다 안 되는 드문 인원이면(예: 1·3·2명) 모든 역할을 해 보는 쪽을 지킨다
export function rotateStep(sizes: number[], total: number): number {
  if (total < 2 || !sizes.length) return 0;
  const max = Math.max(...sizes), min = Math.min(...sizes);
  for (let k = max; k <= total - max; k++) if (gcd(k, total) <= min) return k;
  let k = Math.min(max, total) - 1;
  while (k > 1 && gcd(k, total) > min) k--;
  return Math.max(k, 1);
}

export function rotate(d: JobsData): void {
  // 쉬는 사람이 있는데 빈 자리가 있으면 먼저 채운다
  for (const s of freeSpots(d).spots) {
    if (s.job === null || at(d, s)) continue;
    const i = d.rest.findIndex(id => !d.pinned.includes(id));
    if (i < 0) break;
    put(d, s, d.rest.splice(i, 1)[0]);
  }
  const { spots, sizes } = freeSpots(d);
  const people = spots.map(s => at(d, s));
  const n = people.length, k = rotateStep(sizes, n);
  if (k) fill(d, spots, people.map((_, i) => people[(i - k + n) % n]));
}

// 두 자리를 맞바꾼다 (빈 자리면 옮긴다)
export function swap(d: JobsData, a: Spot, b: Spot): void {
  const x = at(d, a), y = at(d, b);
  put(d, a, y); put(d, b, x);
  d.rest = d.rest.filter(Boolean);
}
