import { test, expect, beforeEach, afterEach, vi } from 'vitest';
import { mountNotice } from '../src/features/notice';
import { loadNotices, writeNotices, noticeText } from '../src/features/notice/store';
import { makeCtx } from './helpers';

const at = (hm: string, day = 8) => new Date(2026, 11, day, Number(hm.slice(0, 2)), Number(hm.slice(3)));
let ctx: ReturnType<typeof makeCtx>;
let el: HTMLElement;
let t: Date;
let stop: () => void;
const $ = <T extends HTMLElement = HTMLButtonElement>(sel: string) => el.querySelector(sel) as T;
const type = (i: number, v: string) => { const a = $<HTMLTextAreaElement>(`[data-line="${i}"]`); a.value = v; a.dispatchEvent(new Event('input', { bubbles: true })); };
const key = (i: number, k: string) => $(`[data-line="${i}"]`).dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
const mount = () => { stop = mountNotice(el, ctx, () => t); };

beforeEach(() => {
  vi.useFakeTimers();
  document.body.innerHTML = '';
  ctx = makeCtx();
  t = at('09:00');
  el = document.createElement('div');
  document.body.append(el);
});
afterEach(() => { stop?.(); vi.useRealTimers(); });

test('typing autosaves today', () => {
  mount();
  type(0, '체육복 입고 오기');
  expect(loadNotices()['2026-12-08']).toBeUndefined();
  vi.advanceTimersByTime(600);
  expect(loadNotices()['2026-12-08'].lines).toEqual(['체육복 입고 오기']);
});

test('Enter adds a line, Backspace on empty removes it', () => {
  mount();
  type(0, '첫 줄');
  key(0, 'Enter');
  expect($('[data-line="1"]')).not.toBeNull();
  expect(document.activeElement).toBe($('[data-line="1"]'));
  key(1, 'Backspace');
  expect($('[data-line="1"]')).toBeNull();
  expect(document.activeElement).toBe($('[data-line="0"]'));
  vi.advanceTimersByTime(600);
  expect(loadNotices()['2026-12-08'].lines).toEqual(['첫 줄']);
});

test('past day is read-only with copy log', () => {
  writeNotices({ '2026-12-07': { lines: ['어제 글'], updatedAt: 'x', copies: [{ at: at('10:02', 7).toISOString(), text: '보낸 글' }] } });
  mount();
  $('[data-action="prev"]').click();
  expect(el.querySelector('textarea')).toBeNull();
  expect(el.textContent).toContain('어제 글');
  expect($('.notice-locked')).not.toBeNull();
  expect($('details')?.textContent).toContain('보낸 글');
});

test('editing after midnight is refused', () => {
  mount();
  t = at('00:05', 9);
  type(0, '늦은 글');
  vi.advanceTimersByTime(600);
  expect(loadNotices()['2026-12-08']).toBeUndefined();
  expect(el.querySelector('textarea')).toBeNull(); // 어제가 되어 잠김
});

test('copy writes text and records it', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.assign(navigator, { clipboard: { writeText } });
  mount();
  type(0, '색종이');
  $('[data-action="copy"]').click();
  await vi.advanceTimersByTimeAsync(0);
  expect(writeText).toHaveBeenCalledWith(noticeText('2026-12-08', ['색종이']));
  expect(loadNotices()['2026-12-08'].copies).toHaveLength(1);
  expect(loadNotices()['2026-12-08'].lines).toEqual(['색종이']); // 복사 전에 저장됨
});

test('copy failure does not record', async () => {
  Object.assign(navigator, { clipboard: { writeText: vi.fn().mockRejectedValue(new Error('no')) } });
  mount();
  type(0, '색종이');
  $('[data-action="copy"]').click();
  await vi.advanceTimersByTimeAsync(0);
  expect(loadNotices()['2026-12-08'].copies).toHaveLength(0);
  expect(el.textContent).toContain('복사하지 못했어요');
});

test('load yesterday fills empty today only', () => {
  writeNotices({ '2026-12-05': { lines: ['지난 금요일'], updatedAt: 'x', copies: [] } });
  mount();
  $('[data-action="load-prev"]').click();
  expect($<HTMLTextAreaElement>('[data-line="0"]').value).toBe('지난 금요일');
  expect(loadNotices()['2026-12-05'].lines).toEqual(['지난 금요일']);
  expect($('[data-action="load-prev"]')).toBeNull(); // 이제 비어 있지 않음
});

test('font size buttons save 1..5', () => {
  mount();
  for (let i = 0; i < 4; i++) $('[data-action="smaller"]').click();
  expect(ctx.store.get().notice.size).toBe(1);
  $('[data-action="bigger"]').click();
  expect(ctx.store.get().notice.size).toBe(2);
});

test('I3: a failed save is shown, not reported as saved', () => {
  mount();
  const real = Storage.prototype.setItem;
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, k: string, v: string) {
    if (k === 'class-tools:notices') throw new Error('QuotaExceeded');
    return real.call(this, k, v);
  });
  type(0, '글');
  vi.advanceTimersByTime(600);
  expect(el.textContent).toContain('저장하지 못했어요');
  expect(el.textContent).not.toContain('자동 저장됨');
});
