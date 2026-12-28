// 날씨·미세먼지(Open-Meteo)와 급식(나이스) — 둘 다 인증키 없이 브라우저에서 바로 부른다.
// 결과는 localStorage에 잠깐 저장해 두고, 인터넷이 끊기면 저장한 것을 보여 준다.
import type { School } from '../core/types';
import type { WeatherKind } from '../ui/icons';

export interface Weather { temp: number; max: number; min: number; code: number; pm10: number | null; pm25: number | null; hours?: Hour[]; day?: string } // hours는 day(YYYY-MM-DD) 하루의 시간별
export interface Hour { h: number; temp: number; code: number; pop: number } // pop: 비·눈 올 확률(%)
export interface Meal { dishes: string[]; kcal: string; codes?: number[][] } // codes: 음식마다 알레르기 번호 (1~19)
export interface SchoolHit { name: string; office: string; code: string; address: string }

type Fetch = (url: string) => Promise<{ ok: boolean; json(): Promise<any> }>;

const WEATHER_KEY = 'class-tools:weather';
const MEAL_KEY = 'class-tools:meal';
const MEAL_WEEK_KEY = 'class-tools:meal-week';
const WEATHER_TTL = 30 * 60e3;

function readCache<T>(key: string, id: string, maxAge: number, now: number): T | null {
  try {
    const c = JSON.parse(localStorage.getItem(key) ?? 'null');
    return c && c.id === id && now - c.at < maxAge ? (c.data as T) : null;
  } catch { return null; }
}
const writeCache = (key: string, id: string, data: unknown, now: number) => {
  try { localStorage.setItem(key, JSON.stringify({ id, at: now, data })); } catch { /* 저장 공간 없음: 무시 */ }
};

const weatherId = (school: School) => `v2:${school.lat.toFixed(2)},${school.lon.toFixed(2)}`;
// 이미 받아 둔 날씨 (새로 부르지 않는다). 세 시간이 지난 것은 쓰지 않는다
export const cachedWeather = (school: School, now = Date.now()) => (school.code ? readCache<Weather>(WEATHER_KEY, weatherId(school), 3 * 3600e3, now) : null);

export async function getWeather(school: School, fetchFn: Fetch = fetch, now = Date.now()): Promise<Weather | null> {
  const id = weatherId(school);
  const fresh = readCache<Weather>(WEATHER_KEY, id, WEATHER_TTL, now);
  if (fresh) return fresh;
  const q = `latitude=${school.lat}&longitude=${school.lon}&timezone=Asia%2FSeoul`;
  try {
    const [w, a] = await Promise.all([
      fetchFn(`https://api.open-meteo.com/v1/forecast?${q}&current=temperature_2m,weather_code&hourly=temperature_2m,weather_code,precipitation_probability&daily=temperature_2m_max,temperature_2m_min&forecast_days=1`).then(r => r.json()),
      fetchFn(`https://air-quality-api.open-meteo.com/v1/air-quality?${q}&current=pm10,pm2_5`).then(r => r.json()).catch(() => null),
    ]);
    const data: Weather = {
      temp: Math.round(w.current.temperature_2m), code: w.current.weather_code,
      max: Math.round(w.daily.temperature_2m_max[0]), min: Math.round(w.daily.temperature_2m_min[0]),
      pm10: a?.current?.pm10 ?? null, pm25: a?.current?.pm2_5 ?? null,
      hours: parseHours(w.hourly), day: String(w.hourly?.time?.[0] ?? '').slice(0, 10),
    };
    writeCache(WEATHER_KEY, id, data, now);
    return data;
  } catch {
    return readCache<Weather>(WEATHER_KEY, id, Infinity, now);
  }
}

function parseHours(raw: any): Hour[] {
  if (!Array.isArray(raw?.time)) return [];
  return raw.time.map((t: string, i: number) => ({ h: Number(String(t).slice(11, 13)), temp: Math.round(raw.temperature_2m?.[i]), code: raw.weather_code?.[i], pop: raw.precipitation_probability?.[i] ?? 0 }))
    .filter((x: Hour) => Number.isFinite(x.h) && Number.isFinite(x.temp) && Number.isFinite(x.code));
}

// 나이스 급식 문자열: "발아현미밥. <br/>설렁탕. (5.6.13.16)<br/>보쌈김치(완). (9)" → 알레르기 번호와 표시를 뺀 이름
// 학교마다 괄호 없이 "설렁탕5.6.13."이나 ①②로 적기도 한다. "우유200"처럼 점이 없는 숫자는 이름으로 본다
const dishName = (d: string) => d.replace(/[(（][\d.,\s*]*[)）]|[(（]완[)）]|[①-⑲*#]/g, '')
  .replace(/(?<![\d.,])(?:\d{1,2}[.,]\s*)+(?:\d{1,2})?\s*$/, '').replace(/[.,\s]+$/, '').trim();

// 이름에서 지운 번호들: 괄호 안, 끝에 붙은 "5.6.13.", ①②
export function allergyCodes(d: string): number[] {
  const inside = [...d.matchAll(/[(（]([\d.,\s*]*)[)）]/g)].map(m => m[1]);
  const tail = d.replace(/[(（][^)）]*[)）]/g, '').match(/(?<![\d.,])(?:\d{1,2}[.,]\s*)+(?:\d{1,2})?\s*$/)?.[0] ?? '';
  const circled = [...d.matchAll(/[①-⑲]/g)].map(m => m[0].charCodeAt(0) - 0x245f);
  const nums = [...inside, tail].join('.').split(/[^\d]+/).filter(Boolean).map(Number);
  return [...new Set([...nums, ...circled])].filter(n => n >= 1 && n <= 19).sort((a, b) => a - b);
}

function mealOf(row: any): Meal | null {
  if (!row) return null;
  const list = String(row.DDISH_NM ?? '').split(/<br\s*\/?>/i).map(d => ({ name: dishName(d), codes: allergyCodes(d) })).filter(x => x.name);
  return list.length ? { dishes: list.map(x => x.name), codes: list.map(x => x.codes), kcal: String(row.CAL_INFO ?? '').replace(/\s*Kcal/i, '').trim() } : null;
}

export function parseMeal(json: any): Meal | null {
  const rows: any[] = json?.mealServiceDietInfo?.[1]?.row ?? [];
  return mealOf(rows.find(r => r.MMEAL_SC_CODE === '2') ?? rows[0]);
}

const mealUrl = (school: School) => `https://open.neis.go.kr/hub/mealServiceDietInfo?Type=json&ATPT_OFCDC_SC_CODE=${school.office}&SD_SCHUL_CODE=${school.code}`;

// 한 주(월~금) 점심. 인증키 없이는 한 번에 5건이라 점심(2)만 부른다
export async function getMealWeek(school: School, monday: string, fetchFn: Fetch = fetch, now = Date.now()): Promise<Record<string, Meal> | 'error'> {
  const id = `${school.code}:${monday}`;
  const cached = readCache<Record<string, Meal>>(MEAL_WEEK_KEY, id, 6 * 3600e3, now);
  if (cached) return cached;
  try {
    const r = await fetchFn(`${mealUrl(school)}&MMEAL_SC_CODE=2&MLSV_FROM_YMD=${monday.replaceAll('-', '')}&MLSV_TO_YMD=${addDays(monday, 4).replaceAll('-', '')}`);
    const out: Record<string, Meal> = {};
    for (const row of (await r.json())?.mealServiceDietInfo?.[1]?.row ?? []) {
      const d = String(row.MLSV_YMD ?? ''), meal = mealOf(row);
      if (/^\d{8}$/.test(d) && meal) out[`${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}`] = meal;
    }
    writeCache(MEAL_WEEK_KEY, id, out, now);
    return out;
  } catch {
    return readCache<Record<string, Meal>>(MEAL_WEEK_KEY, id, Infinity, now) ?? 'error';
  }
}

export async function getMeal(school: School, day: string, fetchFn: Fetch = fetch, now = Date.now()): Promise<Meal | null | 'error'> {
  const id = `v2:${school.code}:${day}`;
  const cached = readCache<Meal | null>(MEAL_KEY, id, 6 * 3600e3, now);
  if (cached !== null) return cached;
  try {
    const r = await fetchFn(`${mealUrl(school)}&MLSV_YMD=${day.replaceAll('-', '')}`);
    const meal = parseMeal(await r.json());
    writeCache(MEAL_KEY, id, meal, now);
    return meal;
  } catch {
    return 'error';
  }
}

export async function searchSchools(name: string, fetchFn: Fetch = fetch): Promise<SchoolHit[]> {
  const r = await fetchFn(`https://open.neis.go.kr/hub/schoolInfo?Type=json&SCHUL_NM=${encodeURIComponent(name)}`);
  const j = await r.json();
  return (j?.schoolInfo?.[1]?.row ?? []).map((x: any) => ({
    name: x.SCHUL_NM, office: x.ATPT_OFCDC_SC_CODE, code: x.SD_SCHUL_CODE, address: String(x.ORG_RDNMA ?? '').trim(),
  }));
}

// 주소의 시·군(없으면 도) 이름으로 위치를 찾는다: "경기도 수원시 팔달구 …" → 수원시
export function cityFromAddress(address: string): string {
  const parts = address.split(/\s+/);
  return parts.find((p, i) => i > 0 && /[시군]$/.test(p)) ?? parts.find(p => /[시군구]$/.test(p)) ?? parts[0] ?? '';
}

export async function locate(city: string, fetchFn: Fetch = fetch): Promise<{ lat: number; lon: number } | null> {
  const r = await fetchFn(`https://geocoding-api.open-meteo.com/v1/search?count=1&language=ko&countryCode=KR&name=${encodeURIComponent(city)}`);
  const hit = (await r.json())?.results?.[0];
  return hit ? { lat: hit.latitude, lon: hit.longitude } : null;
}

// 환경부 기준. PM10·PM2.5 중 나쁜 쪽. 0 좋음 1 보통 2 나쁨 3 매우 나쁨
export function dustGrade(pm10: number | null, pm25: number | null): number | null {
  const g10 = pm10 == null ? -1 : pm10 <= 30 ? 0 : pm10 <= 80 ? 1 : pm10 <= 150 ? 2 : 3;
  const g25 = pm25 == null ? -1 : pm25 <= 15 ? 0 : pm25 <= 35 ? 1 : pm25 <= 75 ? 2 : 3;
  const g = Math.max(g10, g25);
  return g < 0 ? null : g;
}
export const DUST_LABEL = ['좋음', '보통', '나쁨', '매우 나쁨'];

// WMO 날씨 코드
export function weatherKind(code: number): WeatherKind {
  if (code === 0) return 'sun';
  if (code <= 2) return 'partly';
  if (code === 3) return 'cloud';
  if (code === 45 || code === 48) return 'fog';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if (code >= 95) return 'storm';
  return 'rain';
}
export const WEATHER_LABEL: Record<WeatherKind, string> = { sun: '맑음', partly: '구름 조금', cloud: '흐림', fog: '안개', rain: '비', snow: '눈', storm: '천둥 번개' };

// ── 다가오는 날: 나이스 학사일정
export interface DayEvent { name: string; date: string; off?: boolean } // date YYYY-MM-DD, off: 학교에 안 가는 날(공휴일·휴업일·방학)
const EVENTS_KEY = 'class-tools:events';
const GRADE_KEYS = ['ONE', 'TW', 'THREE', 'FR', 'FIV', 'SIX'].map(g => `${g}_GRADE_EVENT_YN`);
const SKIP_EVENTS = new Set(['토요휴업일']);

const toDate = (ymd: string) => new Date(Number(ymd.slice(0, 4)), Number(ymd.slice(5, 7)) - 1, Number(ymd.slice(8, 10)));
const fmt = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (ymd: string, n: number) => { const d = toDate(ymd); d.setDate(d.getDate() + n); return fmt(d); };
export const daysBetween = (from: string, to: string) => Math.round((toDate(to).getTime() - toDate(from).getTime()) / 864e5);

// grade 1~6이면 그 학년 칸이 N인 행사는 뺀다 (학년 칸이 모두 N이거나 없는 공휴일 등은 남김)
export function parseEvents(json: any, grade: number): DayEvent[] {
  const rows: any[] = json?.SchoolSchedule?.[1]?.row ?? [];
  return rows.filter(r => {
    const name = String(r.EVENT_NM ?? '').trim();
    if (!name || SKIP_EVENTS.has(name)) return false;
    const flags = GRADE_KEYS.map(k => r[k]);
    return !(grade >= 1 && grade <= 6 && flags.includes('Y') && flags[grade - 1] !== 'Y');
  }).map(r => { const d = String(r.AA_YMD); return { name: String(r.EVENT_NM).trim(), date: `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`,
    ...(/공휴일|휴업일/.test(r.SBTR_DD_SC_NM ?? '') ? { off: true } : {}) }; });
}

// from부터 days일 동안의 평일을 주(월~금) 단위 구간으로
export function weekdayWindows(from: string, days: number): [string, string][] {
  const out: [string, string][] = [];
  const start = toDate(from);
  for (let i = 0; i < days; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const wd = d.getDay();
    if (wd === 0 || wd === 6) continue;
    const key = fmt(d).replaceAll('-', '');
    const last = out[out.length - 1];
    if (last && wd !== 1 && i > 0) last[1] = key; else out.push([key, key]);
  }
  return out;
}

// shortcut: 인증키 없으면 요청당 5건만 옴(페이지 넘기기도 안 됨), 한 주 평일 행사가 5건 넘으면 빠짐 — 놓치는 일이 잦으면 설정에 나이스 키 칸 추가
// 지난주부터 읽는다: 방학은 날마다 한 줄씩 오므로, 어제도 있던 행사인지 알아야 "오늘 시작"과 "이미 시작"을 가린다
export async function getSchoolEvents(school: School, grade: number, today: string, fetchFn: Fetch = fetch, now = Date.now()): Promise<DayEvent[] | 'error'> {
  const id = `v2:${school.code}:${grade}:${today}`;
  const cached = readCache<DayEvent[]>(EVENTS_KEY, id, 24 * 3600e3, now);
  if (cached !== null) return cached;
  try {
    const all: DayEvent[] = [];
    for (const [from, to] of weekdayWindows(addDays(today, -7), 38)) {
      const r = await fetchFn(`https://open.neis.go.kr/hub/SchoolSchedule?Type=json&ATPT_OFCDC_SC_CODE=${school.office}&SD_SCHUL_CODE=${school.code}&AA_FROM_YMD=${from}&AA_TO_YMD=${to}`);
      all.push(...parseEvents(await r.json(), grade));
    }
    writeCache(EVENTS_KEY, id, all, now);
    return all;
  } catch {
    return 'error';
  }
}

// 오늘부터 30일 안, 숨긴 이름 빼고, 같은 이름(방학 등)은 첫날만, 가까운 순 limit개
// 학교 행사가 앞의 4일 안(주말·공휴일은 건너뛰니까)에도 있었으면 이미 시작한 것이라 뺀다
export function upcoming(list: (DayEvent & { school?: boolean })[], hidden: string[], today: string, limit = 3) {
  const seen = new Set<string>();
  const started = (e: { name: string; days: number; school: boolean }) => e.school
    && list.some(p => { const gap = e.days - daysBetween(today, p.date); return p.name === e.name && gap >= 1 && gap <= 4; });
  return list.map(e => ({ name: e.name, date: e.date, days: daysBetween(today, e.date), school: !!e.school }))
    .filter(e => e.days >= 0 && e.days <= 30 && !(e.school && hidden.includes(e.name)) && !started(e))
    .sort((a, b) => a.days - b.days)
    .filter(e => !seen.has(e.name) && !!seen.add(e.name))
    .slice(0, limit);
}
