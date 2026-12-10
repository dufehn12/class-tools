import { test, expect } from 'vitest';
import { advanceLessons, lessonAt } from '../src/data/lessons';
import { defaultSettings } from '../src/core/storage';
import type { Settings } from '../src/core/types';

const at = (hm: string, day = '2026-12-08') => new Date(`${day}T${hm}:00`); // 화요일
// 3-1차시 10쪽, 3·4차시 묶음 12쪽, 5차시 16쪽
const TABLE = { '3-2/math': [10, 12, 12, 16] };

function setup(page?: number): Settings {
  const s = defaultSettings();
  s.classroom.grade = 3;
  s.timetable[2] = ['math', 'korean', 'math', null, null, null]; // 화: 1·3교시 수학
  const m = s.subjects.find(x => x.id === 'math')!;
  if (page !== undefined) m.page = page;
  return s;
}
const page = (s: Settings) => s.subjects.find(x => x.id === 'math')!.page;

test("lessonAt: 시작 쪽이면 그 차시(묶음은 첫 차시), 중간 쪽이면 마지막 해당 차시", () => {
  const list = [10, 12, 12, 16];
  expect(lessonAt(list, 10)).toBe(0);
  expect(lessonAt(list, 13)).toBe(2); // 묶음 중간 쪽이면 묶음 둘째 차시로 본다
  expect(lessonAt(list, 12)).toBe(1);
  expect(lessonAt(list, 99)).toBe(3);
  expect(lessonAt(list, 5)).toBe(0);
});

test('수업이 끝나기 전엔 그대로, 끝나면 다음 차시 쪽', () => {
  const s = setup(10);
  expect(advanceLessons(s, at('09:30'), TABLE)).toBe(false);
  expect(page(s)).toBe(10);
  expect(advanceLessons(s, at('09:40'), TABLE)).toBe(true);
  expect(page(s)).toBe(12);
});

test('같은 교시는 한 번만 센다 (새로고침해도)', () => {
  const s = setup(10);
  advanceLessons(s, at('09:45'), TABLE);
  expect(advanceLessons(s, at('09:46'), TABLE)).toBe(false);
  expect(page(s)).toBe(12);
});

test('묶음 차시는 두 시간 머문 뒤 넘어간다', () => {
  const s = setup(12);
  advanceLessons(s, at('09:45'), TABLE); // 1교시 끝: 3차시 → 4차시 (같은 12쪽)
  expect(page(s)).toBe(12);
  advanceLessons(s, at('11:25'), TABLE); // 3교시 끝: 4차시 → 5차시
  expect(page(s)).toBe(16);
});

test('앱을 늦게 켜면 오늘 이미 끝난 수업만큼 넘어간다', () => {
  const s = setup(10);
  advanceLessons(s, at('12:00'), TABLE); // 1·3교시 둘 다 끝남
  expect(page(s)).toBe(12);
  expect(s.subjects.find(x => x.id === 'math')!.lesson).toBe(2);
});

test('다음 날은 다시 센다', () => {
  const s = setup(10);
  advanceLessons(s, at('09:45'), TABLE);
  advanceLessons(s, at('09:45', '2026-12-15'), TABLE); // 다음 주 화요일
  expect(page(s)).toBe(12); // 묶음 둘째 차시
});

test('선생님이 쪽을 고치면 그 쪽부터 다시 센다', () => {
  const s = setup(10);
  advanceLessons(s, at('09:45'), TABLE);
  s.subjects.find(x => x.id === 'math')!.page = 14; // 손으로 고침
  advanceLessons(s, at('11:25'), TABLE);
  expect(page(s)).toBe(16); // 14쪽은 3·4차시 묶음 중간 → 다음은 5차시
});

test('마지막 차시에서 멈추고, 쪽 없음·표 없음·학년 미선택은 건드리지 않는다', () => {
  const last = setup(16);
  advanceLessons(last, at('09:45'), TABLE);
  expect(page(last)).toBe(16);
  const none = setup();
  advanceLessons(none, at('09:45'), TABLE);
  expect(page(none)).toBeUndefined();
  const noGrade = setup(10); noGrade.classroom.grade = 0;
  advanceLessons(noGrade, at('09:45'), TABLE);
  expect(page(noGrade)).toBe(10);
  expect(advanceLessons(setup(10), at('09:45'), {})).toBe(true); // 교시는 세지만 쪽은 그대로
});

test('1학기(3~8월)는 -1 표를 쓴다', () => {
  const s = setup(10);
  advanceLessons(s, at('09:45', '2026-03-10'), { '3-1/math': [10, 20] });
  expect(page(s)).toBe(20);
});

test('통합교과는 저장된 쪽이 있어도 쪽수 없음', async () => {
  const { pageOf } = await import('../src/data/subjects');
  expect(pageOf({ id: 'nature', ko: '자연', tr: {}, page: 30 })).toBeNull();
  expect(pageOf({ id: 'math', ko: '수학', tr: {}, page: 30 })).toBe(30);
});
