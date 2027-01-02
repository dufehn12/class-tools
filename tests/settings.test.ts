import { test, expect, beforeEach, vi } from 'vitest';
import settings from '../src/settings';
import { makeCtx } from './helpers';
import { saveDay, loadNotices } from '../src/features/notice/store';

let ctx: ReturnType<typeof makeCtx>;
let el: HTMLElement;
const $ = <T extends HTMLElement = HTMLButtonElement>(sel: string) => el.querySelector(sel) as T;
const change = (input: HTMLInputElement | HTMLSelectElement, value: string) => {
  input.value = value; input.dispatchEvent(new Event('change', { bubbles: true }));
};

beforeEach(() => {
  document.body.innerHTML = '';
  ctx = makeCtx();
  el = document.createElement('div');
  document.body.append(el);
  settings.mount(el, ctx);
});

test('adding a period extends every weekday row', () => {
  $('[data-action="add-period"]').click();
  const s = ctx.store.get();
  expect(s.bellSchedule).toHaveLength(7);
  for (const d of [1, 2, 3, 4, 5] as const) expect(s.timetable[d]).toHaveLength(7);
});

test('deleting a period removes its timetable column', () => {
  ctx.store.update(s => { s.timetable[2][2] = 'math'; s.timetable[2][3] = 'korean'; });
  $('[data-period-row="2"] [data-action="delete"]').click();
  expect(ctx.store.get().timetable[2].slice(2, 3)).toEqual(['korean']);
  expect(ctx.store.get().bellSchedule).toHaveLength(5);
});

test('invalid period (start >= end) is not saved', () => {
  change($<HTMLInputElement>('[data-period-row="2"] [data-field="start"]'), '11:30');
  expect(ctx.store.get().bellSchedule[2].start).toBe('10:40');
  expect($('[data-period-row="2"]').classList).toContain('invalid');
});

test('timetable select stores subject id', () => {
  change($<HTMLSelectElement>('select[data-day="3"][data-period="0"]'), 'math');
  expect(ctx.store.get().timetable[3][0]).toBe('math');
});

test('deleting a subject clears it from timetable', () => {
  ctx.store.update(s => { s.timetable[2][2] = 'math'; });
  $('[data-subject-row="math"] [data-action="delete"]').click();
  expect(ctx.store.get().subjects.some(s => s.id === 'math')).toBe(false);
  expect(ctx.store.get().timetable[2][2]).toBeNull();
});

test('deleting a phrase removes it from last extras', () => {
  ctx.store.update(s => { s.lastExtras = ['water']; });
  $('[data-phrase-row="water"] [data-action="delete"]').click();
  expect(ctx.store.get().lastExtras).toEqual([]);
});

test('toilet phrase cannot be deleted', () => {
  expect($('[data-phrase-row="toilet"]')).not.toBeNull();
  expect($('[data-phrase-row="toilet"] [data-action="delete"]')).toBeNull();
});

test('editing a translation saves it', () => {
  change($<HTMLInputElement>('[data-phrase-row="water"] [data-field="tr-vi"]'), 'Uống nước nhé');
  expect(ctx.store.get().phrases.find(p => p.id === 'water')!.tr.vi).toBe('Uống nước nhé');
});

test('language checkbox toggles', () => {
  const box = $<HTMLInputElement>('input[data-lang="ru"]');
  box.checked = false; box.dispatchEvent(new Event('change', { bubbles: true }));
  expect(ctx.store.get().languages).toEqual(['vi']);
});

test('bad import shows message and keeps settings', async () => {
  const input = $<HTMLInputElement>('input[type="file"]');
  Object.defineProperty(input, 'files', { value: [new File(['{"hello":1}'], 'x.json')] });
  input.dispatchEvent(new Event('change'));
  await vi.waitFor(() => expect(el.textContent).toContain('수업 도구 설정 파일이 아니에요.'));
  expect(ctx.store.get().languages).toEqual(['ru', 'vi']);
});

test('font picker offers at least 5 fonts and saves the choice', () => {
  const options = el.querySelectorAll('[data-font]');
  expect(options.length).toBeGreaterThanOrEqual(5);
  expect(ctx.store.get().font).toBe('nanum-round');
  $('[data-font="jua"]').click();
  expect(ctx.store.get().font).toBe('jua');
  expect($('[data-font="jua"]').getAttribute('aria-pressed')).toBe('true');
  expect($('[data-font="nanum-round"]').getAttribute('aria-pressed')).toBe('false');
});

test('school search: pick a result to save school and weather location', async () => {
  const { mountSettings } = await import('../src/settings');
  const fetchFn = vi.fn(async (url: string) => ({ ok: true, json: async () => url.includes('schoolInfo')
    ? { schoolInfo: [{}, { row: [{ SCHUL_NM: '한빛초등학교', ATPT_OFCDC_SC_CODE: 'J10', SD_SCHUL_CODE: '1234567', ORG_RDNMA: '경기도 수원시 팔달구 예시로 1' }] }] }
    : { results: [{ latitude: 37.27, longitude: 127.01 }] } }));
  const box = document.createElement('div');
  document.body.append(box);
  mountSettings(box, ctx, fetchFn);
  const q = box.querySelector('[data-field="school-query"]') as HTMLInputElement;
  q.value = '한빛초';
  (box.querySelector('[data-action="search-school"]') as HTMLButtonElement).click();
  await vi.waitFor(() => expect(box.querySelector('[data-school="1234567"]')).not.toBeNull());
  (box.querySelector('[data-school="1234567"]') as HTMLButtonElement).click();
  await vi.waitFor(() => expect(ctx.store.get().school).toMatchObject({ name: '한빛초등학교', office: 'J10', code: '1234567', city: '수원시', lat: 37.27 }));
  box.remove();
});

test('mascot picker saves a fixed character', () => {
  $('button[data-mascot="usamaru"]').click();
  expect(ctx.store.get().mascot).toBe('usamaru');
  $('button[data-mascot="daily"]').click();
  expect(ctx.store.get().mascot).toBe('daily');
});

const pasteDays = (text: string) => {
  $<HTMLTextAreaElement>('[data-field="days-text"]').value = text;
  $('[data-action="parse-days"]').click();
};

test('settings adds and removes my days, grade select saves', () => {
  change($<HTMLSelectElement>('[data-field="grade"]'), '2');
  expect(ctx.store.get().classroom.grade).toBe(2);
  vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(2026, 11, 8, 9));
  pasteDays('12.13 현장체험');
  $('[data-action="add-days"]').click();
  expect(ctx.store.get().events).toEqual([{ name: '현장체험', date: '2026-12-13' }]);
  vi.useRealTimers();
  $('[data-action="remove-event"]').click();
  expect(ctx.store.get().events).toEqual([]);
  ctx.store.update(s => { s.hiddenEvents = ['학예회']; });
  $('[data-action="unhide-event"]').click();
  expect(ctx.store.get().hiddenEvents).toEqual([]);
});

test('import keeps local notices', async () => {
  saveDay('2026-12-08', ['로컬 알림장'], new Date(2026, 11, 8, 9));
  const input = $<HTMLInputElement>('input[type="file"]');
  const old = JSON.stringify({ app: 'class-tools', version: 1, classroom: { name: '5학년 1반' } }); // 알림장 없는 예전 파일
  Object.defineProperty(input, 'files', { value: [new File([old], 'x.json')] });
  input.dispatchEvent(new Event('change'));
  await vi.waitFor(() => expect(ctx.store.get().classroom.name).toBe('5학년 1반'));
  expect(loadNotices()['2026-12-08'].lines).toEqual(['로컬 알림장']);
});

test('export button includes notices', async () => {
  saveDay('2026-12-08', ['내보낼 글'], new Date(2026, 11, 8, 9));
  let blob: Blob | null = null;
  Object.assign(URL, { createObjectURL: (b: Blob) => { blob = b; return 'blob:x'; }, revokeObjectURL: () => {} });
  $('[data-action="export-settings"]').click();
  const out = JSON.parse(await blob!.text());
  expect(out.notices['2026-12-08'].lines).toEqual(['내보낼 글']);
});

test('paste adds checked days only, once', () => {
  vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(2026, 11, 8, 9));
  pasteDays('12월 월중계획\n13 금 현장체험학습\n24 목 방학식\n그냥 메모');
  const rows = el.querySelectorAll<HTMLInputElement>('[data-day-pick]');
  expect(rows).toHaveLength(2);
  expect(el.textContent).toContain('못 알아들음');
  expect(el.textContent).toContain('그냥 메모');
  rows[1].checked = false; rows[1].dispatchEvent(new Event('change', { bubbles: true }));
  $('[data-action="add-days"]').click();
  expect(ctx.store.get().events).toEqual([{ name: '현장체험학습', date: '2026-12-13' }]);
  pasteDays('12.13 현장체험학습');
  $('[data-action="add-days"]').click();
  expect(ctx.store.get().events).toHaveLength(1); // 같은 날·같은 이름은 한 번만
  expect(el.querySelector('[data-day-pick]')).toBeNull(); // 넣은 뒤 미리보기 닫힘
  vi.useRealTimers();
});

test('weekly add and remove', () => {
  change($<HTMLSelectElement>('[data-field="weekly-day"]'), '3');
  $<HTMLInputElement>('[data-field="weekly-text"]').value = '체육복 입는 날';
  $('[data-action="add-weekly"]').click();
  expect(ctx.store.get().weekly).toEqual([{ day: 3, text: '체육복 입는 날' }]);
  $('[data-action="remove-weekly"]').click();
  expect(ctx.store.get().weekly).toEqual([]);
});

// ── 틀: 탭, 찾기, 초점, 저장 표시
const shown = () => [...el.querySelectorAll<HTMLElement>('section')].filter(s => !s.hidden).map(s => s.dataset.section);
const setRoster = (...names: string[]) => ctx.store.update(s => { s.roster = names.map((name, i) => ({ id: `s${i}`, no: i + 1, name, away: '' })); });

test('tabs show only their sections and are remembered', () => {
  $('[data-tab="day"]').click();
  expect(shown()).toEqual(['timetable', 'bell', 'days', 'weekly', 'messages']);
  const again = document.createElement('div');
  document.body.append(again);
  settings.mount(again, ctx)();
  expect(again.querySelector('[data-tab="day"]')!.getAttribute('aria-current')).toBe('page');
  $('[data-tab="class"]').click();
  expect(shown()).toEqual(['setup', 'offline', 'class', 'roster', 'languages', 'phrasebook', 'allergy']);
});

test('search finds sections in other tabs, Escape returns to the tab', () => {
  $('[data-tab="class"]').click();
  const q = $<HTMLInputElement>('[data-field="search"]');
  const search = (v: string) => { q.value = v; q.dispatchEvent(new Event('input', { bubbles: true })); };
  search('주간시간표');
  expect(shown()).toEqual(['timetable']);
  search('에어컨'); // 제목에 없으면 본문에서
  expect(shown()).toEqual(['noise']);
  search('없는말없는말');
  expect(shown()).toEqual([]);
  expect($('.settings-none').hidden).toBe(false);
  q.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  expect(shown()).toEqual(['setup', 'offline', 'class', 'roster', 'languages', 'phrasebook', 'allergy']);
});

test('changing a field does not replace the button being clicked next', async () => {
  const add = $('[data-action="add-period"]');
  const start = $<HTMLInputElement>('[data-period-row="0"] [data-field="label"]');
  start.dispatchEvent(new Event('pointerdown', { bubbles: true }));
  change(start, '아침');
  expect($('[data-action="add-period"]')).toBe(add); // 아직 다시 그리지 않음
  window.dispatchEvent(new Event('pointerup'));
  await vi.waitFor(() => expect($('[data-section="timetable"]').textContent).toContain('아침'));
});

test('focus stays on the same control after redraw', () => {
  setRoster('가람', '나래');
  $('[data-student="s1"]').focus();
  $('[data-student="s1"]').click();
  expect(document.activeElement).toBe($('[data-student="s1"]'));
  expect($('[data-student="s1"]').getAttribute('aria-pressed')).toBe('true');
});

test('outside changes do not wipe what is being typed', async () => {
  const name = $<HTMLInputElement>('[data-field="class-name"]');
  name.focus();
  name.value = '쓰는 중';
  ctx.store.update(s => { s.classroom.name = '밖에서 바꿈'; });
  window.dispatchEvent(new Event('class-tools:backup'));
  expect($('[data-field="class-name"]')).toBe(name);
  expect(name.value).toBe('쓰는 중');
});

test('unsaved drafts survive a redraw of the same section', () => {
  ctx.store.update(s => { s.weekly = [{ day: 1, text: '가' }]; });
  const t = $<HTMLInputElement>('[data-field="weekly-text"]');
  t.value = '체육복'; t.dispatchEvent(new Event('input', { bubbles: true }));
  $('[data-action="remove-weekly"]').click();
  expect($<HTMLInputElement>('[data-field="weekly-text"]').value).toBe('체육복');
});

test('saved notice shows, delete can be undone', () => {
  ctx.store.update(s => { s.timetable[2][2] = 'math'; });
  $('[data-subject-row="math"] [data-action="delete"]').click();
  expect($('.settings-status').textContent).toContain('지웠어요');
  $('[data-action="undo"]').click();
  expect(ctx.store.get().subjects.some(s => s.id === 'math')).toBe(true);
  expect(ctx.store.get().timetable[2][2]).toBe('math');
  change($<HTMLSelectElement>('[data-field="grade"]'), '3');
  expect($('.settings-status').textContent).toBe('저장됐어요');
});

test('moving a period in time keeps its subject', () => {
  ctx.store.update(s => { s.timetable[1] = ['korean', 'math', null, null, null, null]; });
  const s = ctx.store.get().bellSchedule;
  const row = $('[data-period-row="0"]');
  row.querySelector<HTMLInputElement>('[data-field="start"]')!.value = '20:00';
  change(row.querySelector<HTMLInputElement>('[data-field="end"]')!, '20:40');
  expect(ctx.store.get().bellSchedule.at(-1)!.label).toBe(s[0].label);
  expect(ctx.store.get().timetable[1]).toEqual(['math', null, null, null, null, 'korean']);
});

// ── 새 칸
test('roster shows count and toggles today absence', () => {
  setRoster('가람', '', '다온');
  expect($('.roster-count').textContent).toBe('모두 3명 · 오늘 결석 0명');
  expect($('[data-student="s1"]').textContent).toContain('2번');
  $('[data-student="s1"]').click();
  expect(ctx.store.get().roster[1].away).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect($('.roster-count').textContent).toContain('오늘 결석 1명');
  $('[data-student="s1"]').click();
  expect(ctx.store.get().roster[1].away).toBe('');
});

test('favorites: add up to 5, reorder, remove, ignore unknown ids', () => {
  ctx.store.update(s => { s.favorites = ['gone', 'noise', 'timer', 'pick', 'notice']; });
  $('[data-fav-add="signal"]').click();
  expect(ctx.store.get().favorites).toEqual(['noise', 'timer', 'pick', 'notice', 'signal']);
  expect($('[data-fav-add="seats"]').disabled).toBe(true);
  $('[data-action="fav-up"][data-fav="timer"]').click();
  expect(ctx.store.get().favorites.slice(0, 2)).toEqual(['timer', 'noise']);
  expect($('[data-action="fav-up"][data-fav="timer"]').disabled).toBe(true);
  $('[data-fav-row="pick"] [data-action="fav-remove"]').click();
  expect(ctx.store.get().favorites).toEqual(['timer', 'noise', 'notice', 'signal']);
});

test('sound switch saves', () => {
  const box = $<HTMLInputElement>('[data-field="sound"]');
  box.checked = false; box.dispatchEvent(new Event('change', { bubbles: true }));
  expect(ctx.store.get().sound).toBe(false);
});

test('import asks before replacing a roster, reset says what is lost', async () => {
  setRoster('가람');
  const ask = vi.spyOn(window, 'confirm').mockReturnValue(false);
  const input = $<HTMLInputElement>('input[type="file"]');
  Object.defineProperty(input, 'files', { value: [new File([JSON.stringify({ app: 'class-tools', version: 1 })], 'x.json')] });
  input.dispatchEvent(new Event('change'));
  await vi.waitFor(() => expect(ask).toHaveBeenCalledTimes(1));
  expect(ctx.store.get().roster).toHaveLength(1);
  $('button.danger').click();
  expect(ask.mock.calls[1][0]).toMatch(/명단.*점수.*자리/);
  expect(ctx.store.get().roster).toHaveLength(1);
  ask.mockRestore();
});

test('2학년 선택 시 통합교과를 먼저 보여 주고 기존 선택과 직접 넣은 과목도 유지한다', async () => {
  ctx.store.update(s => {
    s.classroom.grade = 2;
    s.subjects.push({ id: 'my', ko: '내 과목', tr: {} });
    s.timetable[1][0] = 'my';
  });
  const monday = () => $<HTMLSelectElement>('select[data-day="1"][data-period="0"]');
  await vi.waitFor(() => expect(monday().querySelectorAll('optgroup[label="2학년 통합"] option')).toHaveLength(8));
  expect(monday().value).toBe('my');
  expect(monday().options).toHaveLength(ctx.store.get().subjects.length + 1);
});

test('우리 반 설정에서 명단 백업과 별도로 단일 HTML을 내려받는다', () => {
  $('[data-tab="class"]').click();
  const link = $<HTMLAnchorElement>('[data-section="offline"] a[download]');
  expect(link.download).toBe('수업도구.html');
  expect(link.getAttribute('href')).toBe(import.meta.env.BASE_URL + 'offline.html');
  expect(link.closest('section')?.hidden).toBe(false);
  expect(link.textContent).toContain('오프라인 버전 다운로드');
});
