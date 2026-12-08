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
