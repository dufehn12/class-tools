import type { Settings } from './types';
import { DEFAULT_BELL } from '../data/bell';
import { DEFAULT_SUBJECTS, SUBJECTS_REV } from '../data/subjects';
import { DEFAULT_PHRASES } from '../data/phrases';
import { DEFAULT_FONT } from '../data/fonts';
import { DEFAULT_LOOK } from '../data/looks';
import { DEFAULT_MESSAGES } from '../data/messages';

export const STORAGE_KEY = 'class-tools:settings';

export class ImportError extends Error {}

export function defaultSettings(): Settings {
  const empty = () => DEFAULT_BELL.map(() => null);
  return structuredClone({
    version: 1,
    languages: [],
    bellSchedule: DEFAULT_BELL,
    timetable: { 1: empty(), 2: empty(), 3: empty(), 4: empty(), 5: empty() },
    subjects: DEFAULT_SUBJECTS,
    phrases: DEFAULT_PHRASES,
    lastExtras: [],
    noise: { theme: 'reader', thresholdDb: -35, showNumber: true, bandFilter: true, level: 0, goalMin: 10, loud: 'full', alertBorder: false,
      today: { date: '', quietSec: 0, bestSec: 0, done: false } },
    break: { chime: false },
    font: DEFAULT_FONT,
    look: DEFAULT_LOOK,
    classroom: { name: '우리 반', grade: 0 },
    events: [],
    hiddenEvents: [],
    weekly: [],
    notice: { size: 3 },
    school: { name: '', office: '', code: '', city: '', lat: 0, lon: 0 },
    message: { text: '', date: '', defaults: DEFAULT_MESSAGES },
    mascot: 'friends',
    roster: [],
    favorites: ['noise', 'timer', 'pick', 'notice'],
    sound: true,
    tools: {},
    subjectsRev: SUBJECTS_REV,
  });
}

const isObj = (v: unknown): v is Record<string, any> => typeof v === 'object' && v !== null && !Array.isArray(v);

// 저장값·가져온 파일은 믿을 수 없으므로, 기본값과 모양(배열/객체/원시형)이 같은 필드만 받아들인다.
// 목록 항목 검사: 기본 항목의 원시 필드는 같은 타입, 객체 필드는 객체여야 한다
function sameShape(def: Record<string, any>, el: unknown): boolean {
  return isObj(el) && Object.keys(def).every(k => (isObj(def[k]) ? isObj(el[k]) : typeof el[k] === typeof def[k]));
}

function merge(def: any, raw: any): any {
  if (Array.isArray(def)) {
    if (!Array.isArray(raw)) return def;
    return isObj(def[0]) ? raw.filter(el => sameShape(def[0], el)) : raw;
  }
  if (isObj(def)) {
    if (!isObj(raw)) return def;
    const out: any = {};
    for (const k of Object.keys(def)) out[k] = merge(def[k], raw[k]);
    return out;
  }
  return typeof raw === typeof def ? raw : def;
}

// 기본 과목이 늘어나면, 전에 저장한 설정에도 빠진 과목을 한 번 넣어 준다 (교사가 고친 이름·번역은 그대로)
function addNewSubjects(s: Settings, rev: number): Settings {
  if (rev >= SUBJECTS_REV) return s;
  const have = new Set(s.subjects.map(x => x.id));
  for (const sub of DEFAULT_SUBJECTS) if (!have.has(sub.id)) s.subjects.push(structuredClone(sub));
  const order = new Map(DEFAULT_SUBJECTS.map((x, i) => [x.id, i]));
  s.subjects.sort((a, b) => (order.get(a.id) ?? 999) - (order.get(b.id) ?? 999));
  s.subjectsRev = SUBJECTS_REV;
  return s;
}

function fromRaw(raw: unknown): Settings {
  if (!isObj(raw) || raw.version !== 1) return defaultSettings();
  const rev = typeof raw.subjectsRev === 'number' ? raw.subjectsRev : 0;
  const s = merge(defaultSettings(), raw) as Settings;
  // 기본값이 빈 배열이면 merge()가 원소를 검사하지 못한다
  s.languages = [...new Set(s.languages.filter(code => typeof code === 'string'))];
  s.events = s.events.filter(e => isObj(e) && typeof e.name === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.date));
  s.hiddenEvents = s.hiddenEvents.filter(x => typeof x === 'string');
  s.weekly = s.weekly.filter(w => isObj(w) && [1, 2, 3, 4, 5].includes(w.day as number) && typeof w.text === 'string');
  s.roster = s.roster.filter(x => isObj(x) && typeof x.id === 'string' && typeof x.no === 'number' && typeof x.name === 'string')
    .map(x => ({ id: x.id, no: x.no, name: x.name, away: typeof x.away === 'string' ? x.away : '' }));
  s.favorites = s.favorites.filter(x => typeof x === 'string');
  s.tools = isObj(raw.tools) ? structuredClone(raw.tools) : {}; // 안쪽 모양은 도구마다 직접 검사한다
  return addNewSubjects(s, rev);
}

export function loadSettings(store: Storage = localStorage): Settings {
  try {
    const raw = JSON.parse(store.getItem(STORAGE_KEY) ?? 'null');
    const settings = fromRaw(raw);
    // 이전 기본 조합만 한국어로 시작. 직접 고른 단일 언어와 백업 가져오기는 유지한다.
    if (!raw?.languagePreference && settings.languages.join(',') === 'ru,vi') settings.languages = [];
    return settings;
  } catch {
    return defaultSettings();
  }
}

export function saveSettings(s: Settings, store: Storage = localStorage): void {
  store.setItem(STORAGE_KEY, JSON.stringify({ ...s, languagePreference: true }));
}

export function exportSettings(s: Settings): string {
  return JSON.stringify({ app: 'class-tools', ...s }, null, 2);
}

export function importSettings(json: string): Settings {
  let raw: any;
  try { raw = JSON.parse(json); } catch { raw = null; }
  if (!isObj(raw) || raw.app !== 'class-tools') throw new ImportError('수업 도구 설정 파일이 아니에요.');
  // 버전이 다르면 기본값으로 덮어쓰지 말고 거절한다 (지금 설정을 지키기 위해)
  if (raw.version !== 1) throw new ImportError('이 프로그램과 버전이 다른 설정 파일이에요.');
  return fromRaw(raw);
}

export interface SettingsStore {
  get(): Settings;
  update(fn: (s: Settings) => void): void;
  replace(s: Settings): void;
  subscribe(cb: (s: Settings) => void): () => void;
}

export function createSettingsStore(store: Storage = localStorage): SettingsStore {
  let current = loadSettings(store);
  const subs = new Set<(s: Settings) => void>();
  const commit = () => { saveSettings(current, store); subs.forEach(cb => cb(current)); };
  return {
    get: () => current,
    update(fn) { fn(current); commit(); },
    replace(s) { current = s; commit(); },
    subscribe(cb) { subs.add(cb); return () => subs.delete(cb); },
  };
}
