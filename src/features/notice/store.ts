// 알림장 기록: 날짜(YYYY-MM-DD)별로 localStorage에 둔다. 학부모 분쟁에 대비한 기록이라
// 지우는 코드가 없고, 오늘보다 이전 날짜는 고칠 수 없으며, 복사 기록은 쌓기만 한다.
import { ymd } from '../../dashboard/day';

export interface Copy { at: string; text: string } // at = ISO 시각
export interface Version { updatedAt: string; lines: string[] }
// history: 백업·가져오기로 합칠 때 밀려난 글 (버리지 않고 남김)
export interface Notice { lines: string[]; updatedAt: string; copies: Copy[]; history?: Version[] }
export type Notices = Record<string, Notice>;

export const NOTICES_KEY = 'class-tools:notices';
export const NOTICES_EVENT = 'class-tools:notices'; // 선생님이 고칠 때만 (자동 백업이 듣는다)
const DAYS = ['일', '월', '화', '수', '목', '금', '토'];
const isDay = (k: string) => /^\d{4}-\d{2}-\d{2}$/.test(k);
const isObj = (v: unknown): v is Record<string, any> => typeof v === 'object' && v !== null && !Array.isArray(v);

// 저장값·백업 파일은 믿을 수 없으므로 모양이 맞는 것만 받는다
export function cleanNotices(raw: unknown): Notices {
  const out: Notices = {};
  if (!isObj(raw)) return out;
  for (const [day, n] of Object.entries(raw)) {
    if (!isDay(day) || !isObj(n)) continue;
    out[day] = {
      lines: Array.isArray(n.lines) ? n.lines.filter((l: unknown) => typeof l === 'string') : [],
      updatedAt: typeof n.updatedAt === 'string' ? n.updatedAt : '',
      copies: Array.isArray(n.copies) ? n.copies.filter((c: unknown) => isObj(c) && typeof c.at === 'string' && typeof c.text === 'string')
        .map((c: Copy) => ({ at: c.at, text: c.text })) : [],
    };
    const history = Array.isArray(n.history) ? n.history.filter((v: unknown) => isObj(v) && typeof v.updatedAt === 'string' && Array.isArray(v.lines))
      .map((v: Version) => ({ updatedAt: v.updatedAt, lines: v.lines.filter(l => typeof l === 'string') })) : [];
    if (history.length) out[day].history = history;
  }
  return out;
}

export function loadNotices(): Notices {
  const raw = localStorage.getItem(NOTICES_KEY);
  try { return cleanNotices(JSON.parse(raw ?? 'null')); } catch {
    // 깨진 기록은 다음 저장에 덮이지 않게 다른 이름으로 옮겨 둔다
    localStorage.setItem(`${NOTICES_KEY}-corrupt-${Date.now()}`, raw!);
    localStorage.removeItem(NOTICES_KEY);
    return {};
  }
}

export function writeNotices(n: Notices): void {
  localStorage.setItem(NOTICES_KEY, JSON.stringify(n));
}

const changed = () => window.dispatchEvent(new Event(NOTICES_EVENT));

// now = 글을 고친 시각. base = 화면이 마지막으로 본 글의 updatedAt:
// 그사이 다른 창이나 백업이 새 글을 넣었으면 덮지 않고 history에 남긴다
export function saveDay(day: string, lines: string[], now: Date, base?: string): boolean {
  if (day < ymd(now)) return false; // 지난 날짜는 잠금
  const all = loadNotices();
  const old = all[day];
  const missed = old && base !== undefined && old.updatedAt !== base && old.lines.some(l => l.trim())
    && JSON.stringify(old.lines) !== JSON.stringify(lines);
  all[day] = { ...old, lines: [...lines], updatedAt: now.toISOString(), copies: old?.copies ?? [] };
  if (missed) all[day].history = [...(old.history ?? []), { updatedAt: old.updatedAt, lines: old.lines }];
  writeNotices(all);
  changed();
  return true;
}

export function addCopy(day: string, text: string, now: Date): void {
  const all = loadNotices();
  const n = all[day] ?? { lines: [], updatedAt: now.toISOString(), copies: [] };
  n.copies.push({ at: now.toISOString(), text });
  all[day] = n;
  writeNotices(all);
  changed();
}

export function noticeText(day: string, lines: string[]): string {
  const d = new Date(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)));
  const items = lines.map(l => l.trim()).filter(Boolean).map((l, i) => `${i + 1}. ${l}`);
  return [`${d.getMonth() + 1}월 ${d.getDate()}일(${DAYS[d.getDay()]}) 알림장`, ...items].join('\n');
}

// 한국어 아래에 언어마다 한 벌씩. lines는 번역(없는 줄은 한국어 그대로)
export function noticeTextMulti(day: string, lines: string[], others: { name: string; lines: string[] }[]): string {
  const [head] = noticeText(day, []).split('\n');
  return [noticeText(day, lines), ...others.map(o => [`[${o.name}] ${head}`, ...o.lines.map((l, i) => `${i + 1}. ${l}`)].join('\n'))].join('\n\n');
}

export const schoolYear = (day: string) => Number(day.slice(0, 4)) - (Number(day.slice(5, 7)) < 3 ? 1 : 0);

const hm = (iso: string) => { const d = new Date(iso); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

export function exportYear(n: Notices, year: number): string {
  return Object.keys(n).filter(day => schoolYear(day) === year).sort()
    .map(day => [noticeText(day, n[day].lines), ...n[day].copies.map(c => `--- ${hm(c.at)} 복사 ---\n${c.text}`),
      ...(n[day].history ?? []).map(v => `--- 합치면서 바뀌기 전 글 ---\n${noticeText(day, v.lines)}`)].join('\n'))
    .join('\n\n\n');
}

// 날짜 합집합. 같은 날은 나중에 고친 글(지난 날은 더 못 고치니 그날의 마지막 글), 복사 기록은 둘 다
export function mergeNotices(a: Notices, b: Notices): Notices {
  const out: Notices = structuredClone(a);
  for (const [day, nb] of Object.entries(b)) {
    const na = out[day];
    if (!na) { out[day] = structuredClone(nb); continue; }
    const seen = new Set(na.copies.map(c => c.at + '\0' + c.text));
    const copies = [...na.copies, ...nb.copies.filter(c => !seen.has(c.at + '\0' + c.text))].sort((x, y) => x.at.localeCompare(y.at));
    const [win, lose] = nb.updatedAt > na.updatedAt ? [nb, na] : [na, nb];
    // 밀려난 글도 버리지 않는다 (PC 시계가 틀린 경우 대비)
    const key = (v: Version) => v.updatedAt + '\0' + JSON.stringify(v.lines);
    const history: Version[] = [];
    for (const v of [...(na.history ?? []), ...(nb.history ?? []), { updatedAt: lose.updatedAt, lines: lose.lines }])
      if (JSON.stringify(v.lines) !== JSON.stringify(win.lines) && !history.some(x => key(x) === key(v))) history.push(structuredClone(v));
    out[day] = { lines: [...win.lines], updatedAt: win.updatedAt, copies, ...(history.length ? { history } : {}) };
  }
  return out;
}

// 설정·백업 파일 안의 알림장을 로컬 기록에 합친다 (로컬 기록은 줄지 않는다)
export function importNotices(json: string): void {
  let raw: any;
  try { raw = JSON.parse(json); } catch { return; }
  if (!isObj(raw) || raw.app !== 'class-tools' || !isObj(raw.notices)) return;
  writeNotices(mergeNotices(loadNotices(), cleanNotices(raw.notices)));
}
