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
  $('button[data-mascot="frog"]').click();
  expect(ctx.store.get().mascot).toBe('frog');
  $('button[data-mascot="daily"]').click();
  expect(ctx.store.get().mascot).toBe('daily');
});

test('settings adds and removes my days, grade select saves', () => {
  change($<HTMLSelectElement>('[data-field="grade"]'), '2');
  expect(ctx.store.get().classroom.grade).toBe(2);
  $<HTMLInputElement>('[data-field="event-name"]').value = '현장체험';
  $<HTMLInputElement>('[data-field="event-date"]').value = '2026-12-13';
  $('[data-action="add-event"]').click();
  expect(ctx.store.get().events).toEqual([{ name: '현장체험', date: '2026-12-13' }]);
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
