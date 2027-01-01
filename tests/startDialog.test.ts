import { test, expect, beforeEach } from 'vitest';
import { openStartDialog } from '../src/features/break/startDialog';
import { makeCtx } from './helpers';

const at = (hm: string) => new Date(`2026-12-08T${hm}:00`); // 화요일
const $ = <T extends HTMLElement = HTMLButtonElement>(sel: string) => document.querySelector(sel) as T;

let ctx: ReturnType<typeof makeCtx>;
beforeEach(() => {
  document.body.innerHTML = '';
  ctx = makeCtx();
  ctx.store.update(s => { s.timetable[2][2] = 'math'; s.lastExtras = ['water']; });
});

test('preselects subject from timetable and last extras', async () => {
  const p = openStartDialog(ctx, () => at('10:33'));
  expect($('[data-subject="math"]').classList).toContain('selected');
  expect($('[data-phrase="water"]').classList).toContain('selected');
  expect($('[data-phrase="toilet"]')).toBeNull();
  expect($('[data-phrase="water"] svg')).toBeTruthy();
  $('[data-action="start"]').click();
  expect(await p).toEqual({ endAt: at('10:40'), subjectId: 'math', extras: ['water'] });
});

test('start disabled after last period until manual time chosen', async () => {
  const p = openStartDialog(ctx, () => at('14:40'));
  expect($('[data-action="start"]').disabled).toBe(true);
  $('[data-minutes="10"]').click();
  expect($('[data-action="start"]').disabled).toBe(false);
  $('[data-action="start"]').click();
  expect((await p)?.endAt).toEqual(at('14:50'));
});

test('cancel resolves null and removes dialog', async () => {
  const p = openStartDialog(ctx, () => at('10:33'));
  $('[data-action="cancel"]').click();
  expect(await p).toBeNull();
  expect(document.querySelector('.dialog')).toBeNull();
});

test('custom phrase is saved to settings and selected', async () => {
  const p = openStartDialog(ctx, () => at('10:33'));
  $('[data-action="add-custom"]').click();
  $<HTMLInputElement>('[data-field="ko"]').value = '줄넘기 가져오기';
  $<HTMLInputElement>('[data-field="tr-ru"]').value = 'Принеси скакалку';
  $('[data-action="save-custom"]').click();
  const added = ctx.store.get().phrases.find(ph => ph.ko === '줄넘기 가져오기')!;
  expect(added).toMatchObject({ custom: true, tr: { ru: 'Принеси скакалку' } });
  expect(added.tr.vi).toBeUndefined();
  $('[data-action="start"]').click();
  expect((await p)?.extras).toEqual(['water', added.id]);
});

test('typed custom minutes are used without waiting for change event', async () => {
  const p = openStartDialog(ctx, () => at('14:40'));
  const field = $<HTMLInputElement>('[data-field="minutes"]');
  field.value = '8'; field.dispatchEvent(new Event('input', { bubbles: true }));
  const start = $('[data-action="start"]');
  expect(start.disabled).toBe(false);
  start.click();
  expect((await p)?.endAt).toEqual(at('14:48'));
});

test('shows only timetable subjects until 모든 과목 보기', () => {
  openStartDialog(ctx, () => at('10:33'));
  expect($('[data-subject="math"]')).not.toBeNull();
  expect($('[data-subject="science"]')).toBeNull();
  $('[data-action="all-subjects"]').click();
  expect($('[data-subject="science"]')).not.toBeNull();
  expect($('[data-subject="activity"]')).toBeNull(); // 책 없는 창체는 칩에 없다
});

test('창체 next period does not preselect a book', async () => {
  ctx.store.update(s => { s.timetable[2][2] = 'activity'; });
  const p = openStartDialog(ctx, () => at('10:33'));
  $('[data-action="start"]').click();
  expect((await p)?.subjectId).toBeNull();
});

test('page field is prefilled per book and saved on start', async () => {
  ctx.store.update(s => { s.subjects.find(x => x.id === 'math')!.page = 44; });
  const p = openStartDialog(ctx, () => at('10:33'));
  const page = $<HTMLInputElement>('[data-field="page"]');
  expect(page.value).toBe('44');
  page.value = '45'; page.dispatchEvent(new Event('input', { bubbles: true }));
  $('[data-action="start"]').click();
  await p;
  expect(ctx.store.get().subjects.find(x => x.id === 'math')!.page).toBe(45);
});

test('empty page clears it; no page field when no book', async () => {
  ctx.store.update(s => { s.subjects.find(x => x.id === 'math')!.page = 44; });
  const p = openStartDialog(ctx, () => at('10:33'));
  const page = $<HTMLInputElement>('[data-field="page"]');
  page.value = ''; page.dispatchEvent(new Event('input', { bubbles: true }));
  $('[data-subject=""]').click();
  expect($('[data-field="page"]')).toBeNull();
  $('[data-subject="math"]').click();
  expect($<HTMLInputElement>('[data-field="page"]').value).toBe('44'); // 책을 다시 고르면 저장된 쪽수
  $<HTMLInputElement>('[data-field="page"]').value = '';
  $('[data-field="page"]').dispatchEvent(new Event('input', { bubbles: true }));
  $('[data-action="start"]').click();
  await p;
  expect(ctx.store.get().subjects.find(x => x.id === 'math')!.page).toBeUndefined();
});

test('바로 시작에 초점이 가고, 옆에 지금 시작할 내용이 보인다', () => {
  openStartDialog(ctx, () => at('10:33'));
  expect(document.activeElement).toBe($('[data-action="start"]'));
  expect($('.break-plan').textContent).toBe('10:40까지 · 수학 책 · 화장실 · 물 마시기');
  $('[data-minutes="5"]').click();
  expect($('.break-plan').textContent).toContain('5분 동안');
});

test('세부 설정은 접어서 시작하며 책을 바꿔도 열린 상태를 유지한다', async () => {
  const plan = openStartDialog(ctx, () => at('10:33'));
  const details = () => $<HTMLDetailsElement>('.break-options');
  expect(details().open).toBe(false);
  details().open = true;
  $('[data-subject=""]').click();
  expect(details().open).toBe(true);
  $('[data-action="cancel"]').click();
  expect(await plan).toBeNull();
});
