import { test, expect, beforeEach } from 'vitest';
import { loadNotices, saveDay, addCopy, noticeText, schoolYear, mergeNotices, exportYear, importNotices, writeNotices, type Notices } from '../src/features/notice/store';

const at = (hm: string, day = 8) => new Date(2026, 11, day, Number(hm.slice(0, 2)), Number(hm.slice(3)));

beforeEach(() => localStorage.clear());

test('saveDay rejects past day', () => {
  expect(saveDay('2026-12-07', ['x'], at('09:00'))).toBe(false);
  expect(loadNotices()['2026-12-07']).toBeUndefined();
  expect(saveDay('2026-12-08', ['수학 익힘 30쪽'], at('09:00'))).toBe(true);
  expect(loadNotices()['2026-12-08'].lines).toEqual(['수학 익힘 30쪽']);
  expect(saveDay('2026-12-09', ['내일'], at('09:00'))).toBe(true); // 미래 날짜는 됨
});

test('noticeText numbers non-empty lines', () => {
  expect(noticeText('2026-12-08', ['수학 익힘 30~31쪽 풀어 오기', '', '준비물: 색종이, 풀']))
    .toBe('12월 8일(화) 알림장\n1. 수학 익힘 30~31쪽 풀어 오기\n2. 준비물: 색종이, 풀');
});

test('copies are append-only and survive later edits', () => {
  saveDay('2026-12-08', ['첫 글'], at('09:00'));
  addCopy('2026-12-08', '첫 글 복사본', at('10:02'));
  saveDay('2026-12-08', ['고친 글'], at('14:00'));
  addCopy('2026-12-08', '고친 글 복사본', at('14:15'));
  saveDay('2026-12-08', [], at('14:20')); // 다 지워도 복사 기록은 남는다
  const n = loadNotices()['2026-12-08'];
  expect(n.lines).toEqual([]);
  expect(n.copies.map(c => c.text)).toEqual(['첫 글 복사본', '고친 글 복사본']);
});

test('school year boundary', () => {
  expect(schoolYear('2027-02-28')).toBe(2026);
  expect(schoolYear('2027-03-01')).toBe(2027);
  expect(schoolYear('2026-12-08')).toBe(2026);
});

test('mergeNotices keeps union, newer lines, all copies', () => {
  const c1 = { at: '2026-12-08T01:02:00.000Z', text: 'A' }, c2 = { at: '2026-12-08T05:15:00.000Z', text: 'B' };
  const a: Notices = { '2026-12-07': { lines: ['a만'], updatedAt: '1', copies: [] }, '2026-12-08': { lines: ['옛 글'], updatedAt: '2026-12-08T01:00:00.000Z', copies: [c1] } };
  const b: Notices = { '2026-12-06': { lines: ['b만'], updatedAt: '1', copies: [] }, '2026-12-08': { lines: ['새 글'], updatedAt: '2026-12-08T05:00:00.000Z', copies: [c1, c2] } };
  const m = mergeNotices(a, b);
  expect(Object.keys(m).sort()).toEqual(['2026-12-06', '2026-12-07', '2026-12-08']);
  expect(m['2026-12-08'].lines).toEqual(['새 글']);
  expect(m['2026-12-08'].copies).toEqual([c1, c2]);
  expect(mergeNotices(b, a)['2026-12-08'].lines).toEqual(['새 글']); // 순서와 무관
});

test('exportYear includes only that school year with copy log', () => {
  saveDay('2026-12-08', ['체육복'], at('09:00'));
  addCopy('2026-12-08', '복사한 글', at('10:02'));
  writeNotices({ ...loadNotices(), '2027-03-02': { lines: ['다음 학년도'], updatedAt: '1', copies: [] } });
  const txt = exportYear(loadNotices(), 2026);
  expect(txt).toContain('12월 8일(화) 알림장\n1. 체육복');
  expect(txt).toContain('--- 10:02 복사 ---\n복사한 글');
  expect(txt).not.toContain('다음 학년도');
});

test('loadNotices drops malformed entries', () => {
  localStorage.setItem('class-tools:notices', JSON.stringify({ '2026-12-08': { lines: ['ok', 3], updatedAt: 'x', copies: [{ at: 'x', text: 'y' }, 'bad'] }, junk: {}, '2026-12-09': 'no' }));
  expect(loadNotices()).toEqual({ '2026-12-08': { lines: ['ok'], updatedAt: 'x', copies: [{ at: 'x', text: 'y' }] } });
});

test('importNotices merges file notices into local without losing local days', () => {
  saveDay('2026-12-08', ['로컬'], at('09:00'));
  importNotices(JSON.stringify({ app: 'class-tools', notices: { '2026-12-01': { lines: ['파일'], updatedAt: '1', copies: [] } } }));
  expect(Object.keys(loadNotices()).sort()).toEqual(['2026-12-01', '2026-12-08']);
  importNotices(JSON.stringify({ app: 'class-tools', version: 1 })); // 알림장 없는 예전 설정 파일
  expect(Object.keys(loadNotices())).toHaveLength(2);
});

// ── 리뷰 수정: I3, I4
test('I3: corrupt local notices are kept aside, not silently wiped', () => {
  localStorage.setItem('class-tools:notices', '{broken');
  expect(loadNotices()).toEqual({});
  const kept = Object.keys(localStorage).filter(k => k.startsWith('class-tools:notices-corrupt-'));
  expect(kept).toHaveLength(1);
  expect(localStorage.getItem(kept[0])).toBe('{broken');
  saveDay('2026-12-08', ['새 글'], at('09:00'));
  expect(localStorage.getItem(kept[0])).toBe('{broken');
});

test('I4: merge keeps the replaced lines in history and export shows them', () => {
  const a: Notices = { '2026-12-08': { lines: ['처음 글'], updatedAt: '2026-12-08T01:00:00.000Z', copies: [] } };
  const b: Notices = { '2026-12-08': { lines: ['나중 글'], updatedAt: '2026-12-08T05:00:00.000Z', copies: [] } };
  const m = mergeNotices(a, b);
  expect(m['2026-12-08'].lines).toEqual(['나중 글']);
  expect(m['2026-12-08'].history).toEqual([{ updatedAt: '2026-12-08T01:00:00.000Z', lines: ['처음 글'] }]);
  expect(mergeNotices(m, a)['2026-12-08'].history).toHaveLength(1); // 같은 글은 한 번만
  expect(exportYear(m, 2026)).toContain('처음 글');
});

// ── 두 창에서 같은 날을 고칠 때
test('다른 창에서 쓴 글을 모르고 덮으면 history에 남는다', () => {
  saveDay('2026-12-08', ['이 창 글'], at('09:00'), '');
  const base = loadNotices()['2026-12-08'].updatedAt;
  saveDay('2026-12-08', ['다른 창 글'], at('09:05'), base);
  saveDay('2026-12-08', ['이 창 글 2'], at('09:10'), base); // base가 옛것 = 09:05 글을 못 봤음
  const n = loadNotices()['2026-12-08'];
  expect(n.lines).toEqual(['이 창 글 2']);
  expect(n.history).toEqual([{ updatedAt: at('09:05').toISOString(), lines: ['다른 창 글'] }]);
  saveDay('2026-12-08', ['이 창 글 3'], at('09:11'), n.updatedAt); // 내가 쓴 것을 고칠 때는 안 쌓인다
  expect(loadNotices()['2026-12-08'].history).toHaveLength(1);
});

// ── 내일 준비, 찾기 (셈하는 부분)
import { prepLines, searchNotices, parseNoticeTool, PHRASES } from '../src/features/notice/prep';
import { defaultSettings } from '../src/core/storage';

test('prepLines: 금요일이면 월요일 것, 행사는 3일 안만, 숨긴 학교 행사는 뺀다', () => {
  const s = defaultSettings();
  s.bellSchedule = [{ label: '1', start: '09:00', end: '09:40' }, { label: '2', start: '09:50', end: '10:30' }];
  s.timetable[1] = [s.subjects[0].id, '지워진-과목'];
  s.weekly = [{ day: 1, text: '도서관 책 반납' }, { day: 2, text: '화요일 것' }];
  s.events = [{ name: '오늘 행사', date: '2026-12-11' }, { name: '3일 뒤', date: '2026-12-14' }, { name: '4일 뒤', date: '2026-12-15' }];
  s.hiddenEvents = ['숨긴 행사'];
  expect(prepLines('2026-12-11', s, [{ name: '숨긴 행사', date: '2026-12-14' }])).toEqual([
    `12월 14일(월) 시간표: ${s.subjects[0].ko}`, '월요일: 도서관 책 반납', '12월 14일(월) 3일 뒤']);
  expect(prepLines('2026-12-11', defaultSettings(), [])).toEqual([]);
});

test('searchNotices: 본문·보낸 글·밀린 글까지, 새 날짜부터', () => {
  const n: Notices = {
    '2026-12-01': { lines: ['Color 색종이'], updatedAt: '1', copies: [] },
    '2026-12-02': { lines: [], updatedAt: '1', copies: [{ at: 'x', text: '색종이 보냄' }] },
    '2026-12-03': { lines: ['새 글'], updatedAt: '1', copies: [], history: [{ updatedAt: '0', lines: ['색종이 옛 글'] }] },
    '2026-12-04': { lines: ['', ' '], updatedAt: '1', copies: [] },
  };
  expect(searchNotices(n, '색종이').map(x => x.day)).toEqual(['2026-12-03', '2026-12-02', '2026-12-01']);
  expect(searchNotices(n, ' color ').map(x => x.day)).toEqual(['2026-12-01']);
  expect(searchNotices(n, '').map(x => x.day)).toEqual(['2026-12-03', '2026-12-02', '2026-12-01']); // 빈 날은 안 보인다
});

test('parseNoticeTool은 이상한 값에도 던지지 않는다', () => {
  for (const raw of [undefined, null, 3, 'x', [], { phrases: 'no' }]) expect(parseNoticeTool(raw)).toEqual({ phrases: PHRASES, fit: true, tr: true, done: { day: '', ids: [] } });
  expect(parseNoticeTool({ phrases: [' 가 ', '', 1, '가'], fit: false })).toEqual({ phrases: ['가'], fit: false, tr: true, done: { day: '', ids: [] } });
  expect(parseNoticeTool({ phrases: [] }).phrases).toEqual([]); // 다 지운 것은 그대로
});
