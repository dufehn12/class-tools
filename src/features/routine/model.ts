// 하루 습관 안내의 묶음과 저장값
import { isObj } from '../../core/tools';
import type { DayState } from '../../dashboard/day';
import type { Translatable } from '../../core/types';

export type SetId = 'morning' | 'lunch' | 'clean' | 'home';
export interface Habits { sets: Record<SetId, string[]>; done: { date: string; keys: string[] } }
export const MAX_ITEMS = 6;

export const SETS: readonly { id: SetId; title: Translatable; icon: string }[] = [
  { id: 'morning', icon: 'sun', title: { ko: '아침에 할 일', tr: { ru: 'Утренние дела', vi: 'Việc buổi sáng' } } },
  { id: 'lunch', icon: 'bowl', title: { ko: '점심에 할 일', tr: { ru: 'Дела в обед', vi: 'Việc giờ ăn trưa' } } },
  { id: 'clean', icon: 'broom', title: { ko: '청소 시간', tr: { ru: 'Время уборки', vi: 'Giờ dọn vệ sinh' } } },
  { id: 'home', icon: 'home', title: { ko: '집에 갈 때', tr: { ru: 'Перед уходом домой', vi: 'Trước khi về nhà' } } },
];
// 이 문장들의 번역은 src/i18n/phrasebook.ts에 있다
export const DEFAULTS: Record<SetId, string[]> = {
  morning: ['친구와 선생님께 인사하기', '겉옷 걸기', '숙제와 알림장 내기', '가방 정리하기', '조용히 책 읽기'],
  lunch: ['손 씻기', '한 줄로 서기', '먹을 만큼 받기', '먹은 자리 정리하기', '이 닦기'],
  clean: ['책상 위 치우기', '내 자리 쓰레기 줍기', '책상 줄 맞추기', '맡은 일 하기'],
  home: ['알림장 쓰기', '서랍 확인하기', '가방 챙기기', '의자 넣기', '인사하고 집에 가기'],
};

export const cleanItems = (list: unknown[]) => list.filter((x): x is string => typeof x === 'string').map(x => x.trim().slice(0, 40)).filter(Boolean).slice(0, MAX_ITEMS);

export function parseHabits(raw: unknown): Habits {
  const o = isObj(raw) ? raw : {}, sets = isObj(o.sets) ? o.sets : {}, done = isObj(o.done) ? o.done : {};
  const of = (id: SetId) => (Array.isArray(sets[id]) ? cleanItems(sets[id] as unknown[]) : [...DEFAULTS[id]]);
  return { sets: { morning: of('morning'), lunch: of('lunch'), clean: of('clean'), home: of('home') },
    done: { date: typeof done.date === 'string' ? done.date : '', keys: Array.isArray(done.keys) ? done.keys.filter((x): x is string => typeof x === 'string') : [] } };
}

// 지금 때에 맞는 묶음
export const setFor = (kind: DayState['kind']): SetId => (kind === 'lunch' || kind === 'last-lunch' ? 'lunch' : kind === 'after' ? 'home' : 'morning');
