// 시계 공부의 셈: 화면 없이 도는 순수 함수만. 시각은 12시부터 잰 분(0~719)으로 다룬다
import { isObj } from '../../core/tools';
import type { Rnd } from '../../core/roster';
import type { Translatable } from '../../core/types';
import { clampInt } from '../score/model';

export const DAY = 720;
export type Mode = 'free' | 'read' | 'set';
export type Step = 60 | 30 | 5 | 1;
export interface ClockState { mode: Mode; step: Step; at: number; minutes: boolean }

const oneOf = <T>(v: unknown, list: readonly T[], or: T): T => (list.includes(v as T) ? v as T : or);

export function parseClock(raw: unknown): ClockState {
  const r = isObj(raw) ? raw : {};
  return {
    mode: oneOf(r.mode, ['free', 'read', 'set'] as const, 'free'),
    step: oneOf(r.step, [60, 30, 5, 1] as const, 30),
    at: clampInt(r.at, 0, DAY - 1, 180),
    minutes: r.minutes !== false,
  };
}

export const wrap = (t: number) => ((t % DAY) + DAY) % DAY;
export const hourOf = (t: number) => Math.floor(t / 60) || 12;
export const minuteOf = (t: number) => t % 60;
export const angles = (t: number) => ({ hour: t / 2, minute: (t % 60) * 6 });

// 다음·이전 눈금으로: 3시 10분에서 30분 단위로 더하면 3시 30분
export const stepBy = (t: number, step: number, dir: 1 | -1) => wrap(dir > 0 ? (Math.floor(t / step) + 1) * step : (Math.ceil(t / step) - 1) * step);

// 긴바늘을 각도로 돌린다. 12를 지나가면 시도 함께 바뀐다
export function turnMinute(t: number, deg: number, step: number): number {
  const snap = Math.min(step, 60);
  const m = Math.round((((deg % 360) + 360) % 360) / 6 / snap) * snap;
  let d = m - (t % 60);
  if (d > 30) d -= 60;
  if (d <= -30) d += 60;
  return wrap(t + d);
}

// 짧은바늘을 각도로 돌린다. 단위에 맞는 가장 가까운 시각이 된다
export const turnHour = (deg: number, step: number) => wrap(Math.round((((deg % 360) + 360) % 360) * 2 / step) * step);

// 앞 문제와 다른 시각 하나
export function nextQuiz(step: number, before: number, rnd: Rnd): number {
  const list = Array.from({ length: DAY / step }, (_, i) => i * step).filter(t => t !== before);
  return list[Math.floor(rnd() * list.length)];
}

export function timeText(t: number): Translatable {
  const h = hourOf(t), m = minuteOf(t);
  return { ko: m ? `${h}시 ${m}분` : `${h}시`, tr: { ru: m ? `${h} ч ${m} мин` : `${h} ч`, vi: m ? `${h} giờ ${m} phút` : `${h} giờ` } };
}

const HOURS = ['열두', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열', '열한'];
const DIGITS = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];
const TENS = ['', '십', '이십', '삼십', '사십', '오십'];
export function readKo(t: number): string {
  const m = minuteOf(t);
  return `${HOURS[Math.floor(t / 60)]} 시${m ? ` ${TENS[Math.floor(m / 10)]}${DIGITS[m % 10]} 분` : ''}`;
}
