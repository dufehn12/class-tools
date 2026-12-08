import { test, expect } from 'vitest';
import { parseDays } from '../src/dashboard/parseDays';

const T = '2026-12-08'; // 화요일
const one = (line: string, today = T) => parseDays(line, today)[0];

test('one line formats', () => {
  expect(one('12월 13일 현장체험학습')).toMatchObject({ date: '2026-12-13', name: '현장체험학습' });
  expect(one('12.13 학예회')).toMatchObject({ date: '2026-12-13', name: '학예회' });
  expect(one('12/24 방학식')).toMatchObject({ date: '2026-12-24', name: '방학식' });
  expect(one('13일(금) 체험')).toMatchObject({ date: '2026-12-13', name: '체험' });
  expect(one('내일 학부모 상담')).toMatchObject({ date: '2026-12-09', name: '학부모 상담' });
  expect(one('현장체험학습 - 12월 13일')).toMatchObject({ date: '2026-12-13', name: '현장체험학습' });
});

test('table rows with tabs', () => {
  expect(one('13\t금\t현장체험학습')).toMatchObject({ date: '2026-12-13', name: '현장체험학습' });
  expect(one('14(월) 학부모 공개수업')).toMatchObject({ date: '2026-12-14', name: '학부모 공개수업' });
});

test('month context and year rollover', () => {
  const r = parseDays('2027년 1월 월중계획\n5 월 개학\n\n3.2 입학식\n10.1 개교기념일', T);
  expect(r).toHaveLength(3); // 제목 줄·빈 줄은 결과에 없음
  expect(r[0]).toMatchObject({ date: '2027-01-05', name: '개학' });
  expect(r[1]).toMatchObject({ date: '2027-03-02', name: '입학식' });
  expect(r[2]).toMatchObject({ date: '2027-10-01', name: '개교기념일' }); // 오늘보다 60일 넘게 지난 날 → 내년
  expect(one('12.1 지난 행사')).toMatchObject({ date: '2026-12-01' }); // 조금 지난 날은 올해
  const h = parseDays('1월 월중계획\n7 목 방학식', T); // 연도 없는 제목 줄은 날짜로 읽지 않는다
  expect(h).toEqual([{ line: '7 목 방학식', name: '방학식', date: '2027-01-07' }]);
});

test('unreadable lines', () => {
  expect(one('그냥 메모')).toMatchObject({ date: null });
  expect(one('12.13')).toMatchObject({ date: '2026-12-13', name: '' });
  expect(one('2.30 없는 날')).toMatchObject({ date: null });
});
