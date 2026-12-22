// 활동 안내의 고정 문구(병기)와 저장값 검사
import type { Phrase, Translatable } from '../../core/types';
import { isObj } from '../../core/tools';

const t = (ko: string, ru: string, vi: string): Translatable => ({ ko, tr: { ru, vi } });
export type Mode = 'solo' | 'pair' | 'group' | 'all' | 'teacher';
export type Light = 'stop' | 'ready' | 'go';

export const MODES: { id: Mode; icon: string; short: string; text: Translatable }[] = [
  { id: 'solo', icon: 'pencil', short: '혼자', text: t('혼자 해요', 'Самостоятельно', 'Làm một mình') },
  { id: 'pair', icon: 'chat', short: '짝과', text: t('짝과 해요', 'В паре', 'Làm theo cặp') },
  { id: 'group', icon: 'group', short: '모둠과', text: t('모둠과 해요', 'В группе', 'Làm theo nhóm') },
  { id: 'all', icon: 'school', short: '다 같이', text: t('다 같이 해요', 'Все вместе', 'Cả lớp cùng làm') },
  { id: 'teacher', icon: 'board', short: '선생님', text: t('선생님을 봐요', 'Смотрим на учителя', 'Nhìn thầy cô') },
];
// 소음 화면의 목소리 단계(meter.ts VOICE_LEVELS)와 같은 순서·같은 말
export const VOICES: { short: string; text: Translatable }[] = [
  { short: '조용히', text: t('조용히', 'Тишина', 'Im lặng') },
  { short: '속삭임', text: t('속삭임', 'Шёпотом', 'Nói thầm') },
  { short: '모둠', text: t('모둠 이야기', 'Говорим в группе', 'Nói trong nhóm') },
  { short: '발표', text: t('발표 목소리', 'Громко, для всех', 'Nói to, rõ ràng') },
];
export const LIGHTS: { id: Light; icon: string; text: Translatable }[] = [
  { id: 'stop', icon: 'hand', text: t('멈춤', 'Стоп', 'Dừng lại') },
  { id: 'ready', icon: 'timer', text: t('준비', 'Приготовься', 'Chuẩn bị') },
  { id: 'go', icon: 'play', text: t('시작', 'Начинай', 'Bắt đầu') },
];
export const TASK_TITLE = t('할 일', 'Задания', 'Việc cần làm');
export const ALL_DONE = t('모두 다 했어요!', 'Всё готово!', 'Xong hết rồi!');
export const QUICK_TASKS: Translatable[] = [
  t('책 읽기', 'Читай книгу', 'Đọc sách'),
  t('공책에 쓰기', 'Пиши в тетради', 'Viết vào vở'),
  t('문제 풀기', 'Реши задачи', 'Giải bài tập'),
  t('활동지 하기', 'Заполни рабочий лист', 'Làm phiếu bài tập'),
  t('그림 그리기', 'Нарисуй рисунок', 'Vẽ tranh'),
  t('짝과 이야기하기', 'Поговори с соседом по парте', 'Nói chuyện với bạn cùng bàn'),
  t('모둠과 의논하기', 'Обсудите в группе', 'Thảo luận nhóm'),
  t('선생님께 보여 주기', 'Покажи учителю', 'Cho thầy cô xem'),
  t('정리하기', 'Убери за собой', 'Dọn dẹp gọn gàng'),
];

export const MAX_TASKS = 5;
export interface Task { text: string; done: boolean }
export interface Combo { mode: Mode; voice: number; light: Light; tasks: string[] }
export interface Preset extends Combo { name: string }
export interface SignalData { mode: Mode; voice: number; light: Light; tasks: Task[]; presets: Preset[] }

const DEFAULT_PRESETS: Preset[] = [
  { name: '혼자 조용히', mode: 'solo', voice: 0, light: 'go', tasks: ['책 읽기'] },
  { name: '짝과 이야기', mode: 'pair', voice: 1, light: 'go', tasks: ['짝과 이야기하기'] },
  { name: '모둠 활동', mode: 'group', voice: 2, light: 'go', tasks: ['모둠과 의논하기', '활동지 하기', '정리하기'] },
  { name: '선생님 설명', mode: 'teacher', voice: 0, light: 'stop', tasks: [] },
];

const cut = (s: string) => s.replace(/\s+/g, ' ').trim().slice(0, 40);
export const parseLines = (text: string) => text.split(/\r?\n/).map(cut).filter(Boolean).slice(0, MAX_TASKS);

function parseCombo(r: Record<string, unknown>): Omit<Combo, 'tasks'> {
  return {
    mode: MODES.find(m => m.id === r.mode)?.id ?? 'solo',
    voice: [0, 1, 2, 3].includes(r.voice as number) ? r.voice as number : 0,
    light: LIGHTS.find(l => l.id === r.light)?.id ?? 'ready',
  };
}

export function parseSignal(raw: unknown): SignalData {
  const r = isObj(raw) ? raw : {};
  const tasks = (Array.isArray(r.tasks) ? r.tasks : [])
    .filter((x): x is Record<string, unknown> & { text: string } => isObj(x) && typeof x.text === 'string' && !!cut(x.text))
    .slice(0, MAX_TASKS).map(x => ({ text: cut(x.text), done: x.done === true }));
  const presets = Array.isArray(r.presets)
    ? r.presets.filter((p): p is Record<string, unknown> & { name: string } => isObj(p) && typeof p.name === 'string' && !!cut(p.name))
      .map(p => ({ name: cut(p.name), ...parseCombo(p), tasks: parseLines((Array.isArray(p.tasks) ? p.tasks : []).filter(x => typeof x === 'string').join('\n')) }))
    : structuredClone(DEFAULT_PRESETS);
  return { ...parseCombo(r), tasks, presets };
}

// 고친 뒤에도 그대로 남은 줄은 '다 했어요' 표시를 지킨다
export function editTasks(old: Task[], text: string): Task[] {
  const left = [...old];
  return parseLines(text).map(line => {
    const i = left.findIndex(x => x.text === line);
    return i < 0 ? { text: line, done: false } : left.splice(i, 1)[0];
  });
}

// 아는 문장이면 번역을 붙인다 (설정의 할 일 문구도 알아본다)
export function withTranslation(text: string, phrases: Phrase[]): Translatable {
  return [...QUICK_TASKS, ...phrases].find(p => p.ko === text) ?? { ko: text, tr: {} };
}

export const nextLight = (l: Light): Light => LIGHTS[(LIGHTS.findIndex(x => x.id === l) + 1) % LIGHTS.length].id;
