import { test, expect, beforeEach, afterEach, describe, vi } from 'vitest';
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
afterEach(() => { vi.restoreAllMocks(); stop?.(); document.body.replaceChildren(); vi.useRealTimers(); });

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

// ── 기록을 잃지 않기
const failSaves = () => {
  const real = Storage.prototype.setItem;
  return vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, k: string, v: string) {
    if (k === 'class-tools:notices') throw new Error('QuotaExceeded');
    return real.call(this, k, v);
  });
};

test('탭을 닫거나 가리면 0.5초를 기다리지 않고 바로 저장한다', () => {
  mount();
  type(0, '닫기 직전 글');
  window.dispatchEvent(new Event('pagehide'));
  expect(loadNotices()['2026-12-08'].lines).toEqual(['닫기 직전 글']);
  type(0, '가리기 직전 글');
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
  document.dispatchEvent(new Event('visibilitychange'));
  expect(loadNotices()['2026-12-08'].lines).toEqual(['가리기 직전 글']);
});

test('나간 뒤에는 듣지 않는다', () => {
  mount();
  type(0, '글');
  stop();
  localStorage.removeItem('class-tools:notices');
  window.dispatchEvent(new Event('pagehide'));
  expect(loadNotices()).toEqual({});
});

test('자정 직전에 쓴 글은 자정 뒤에 저장돼도 그날 기록에 남는다', () => {
  mount();
  t = new Date(2026, 11, 8, 23, 59, 59, 800);
  type(0, '자정 직전 글');
  t = new Date(2026, 11, 9, 0, 0, 0, 300);
  vi.advanceTimersByTime(600);
  expect(loadNotices()['2026-12-08'].lines).toEqual(['자정 직전 글']);
});

test('자정 뒤에 쓴 글은 저장됐다고 하지 않고, 오늘 알림장으로 옮길 수 있다', () => {
  mount();
  type(0, '어제 글');
  vi.advanceTimersByTime(600);
  expect(el.textContent).toContain('자동 저장됨');
  t = at('08:30', 9); // 켜 둔 채 다음 날 아침
  type(0, '어제 글\n아침에 쓴 글');
  vi.advanceTimersByTime(600);
  expect(el.textContent).not.toContain('자동 저장됨');
  expect(loadNotices()['2026-12-08'].lines).toEqual(['어제 글']); // 지난날 잠금은 그대로
  $('[data-action="move-today"]').click();
  expect(loadNotices()['2026-12-09'].lines).toEqual(['아침에 쓴 글']);
  expect($('[data-action="move-today"]')).toBeNull();
});

test('저장에 실패한 글은 날짜를 옮기거나 글씨 크기를 바꿔도 화면에 남는다', () => {
  mount();
  const spy = failSaves();
  type(0, '못 잃을 글');
  vi.advanceTimersByTime(600);
  $('[data-action="bigger"]').click();
  expect($<HTMLTextAreaElement>('[data-line="0"]').value).toBe('못 잃을 글');
  $('[data-action="prev"]').click();
  expect($<HTMLTextAreaElement>('[data-line="0"]').value).toBe('못 잃을 글'); // 옮기지 않는다
  expect(el.textContent).toContain('저장하지 못했어요');
  stop(); mount(); // 다른 도구에 다녀와도
  expect($<HTMLTextAreaElement>('[data-line="0"]').value).toBe('못 잃을 글');
  spy.mockRestore();
  $('[data-action="prev"]').click();
  expect(loadNotices()['2026-12-08'].lines).toEqual(['못 잃을 글']);
});

test('복사하는 사이 날짜를 옮겨도 보낸 기록은 보낸 날에 남는다', async () => {
  let done!: () => void;
  Object.assign(navigator, { clipboard: { writeText: () => new Promise<void>(r => { done = r; }) } });
  mount();
  type(0, '색종이');
  $('[data-action="copy"]').click();
  $('[data-action="next"]').click();
  done();
  await vi.advanceTimersByTimeAsync(0);
  expect(loadNotices()['2026-12-08'].copies).toHaveLength(1);
  expect(loadNotices()['2026-12-09']).toBeUndefined();
});

test('복사는 됐는데 기록을 못 남기면 그렇게 말한다', async () => {
  Object.assign(navigator, { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } });
  mount();
  type(0, '색종이');
  vi.advanceTimersByTime(600);
  failSaves();
  $('[data-action="copy"]').click();
  await vi.advanceTimersByTimeAsync(0);
  expect(el.textContent).toContain('기록을 남기지 못했어요');
});

test('다른 창이나 백업이 새 글을 가져오면 화면도 바뀌고, 쓰던 중이면 밀린 글을 남긴다', () => {
  mount();
  writeNotices({ '2026-12-08': { lines: ['다른 PC 글'], updatedAt: at('09:01').toISOString(), copies: [] } });
  window.dispatchEvent(new Event('class-tools:backup'));
  expect($<HTMLTextAreaElement>('[data-line="0"]').value).toBe('다른 PC 글');
  type(0, '내가 고친 글');
  writeNotices({ '2026-12-08': { lines: ['또 온 글'], updatedAt: at('09:02').toISOString(), copies: [] } });
  window.dispatchEvent(new Event('class-tools:backup'));
  expect($<HTMLTextAreaElement>('[data-line="0"]').value).toBe('내가 고친 글');
  t = at('09:03');
  vi.advanceTimersByTime(600);
  const n = loadNotices()['2026-12-08'];
  expect(n.lines).toEqual(['내가 고친 글']);
  expect(n.history?.map(v => v.lines)).toEqual([['또 온 글']]);
});

// ── 새 기능
const lines = () => [...el.querySelectorAll<HTMLTextAreaElement>('[data-line]')].map(a => a.value);
// textarea 붙여 넣기: 줄바꿈이 든 값
const paste = (v: string) => type(0, v);

test('여러 줄을 붙여 넣으면 줄마다 나뉜다', () => {
  mount();
  paste('하나\n둘\n\n셋');
  expect(lines()).toEqual(['하나', '둘', '셋']);
  vi.advanceTimersByTime(600);
  expect(loadNotices()['2026-12-08'].lines).toEqual(['하나', '둘', '셋']);
});

test('줄 옮기기, 지우기와 되돌리기', () => {
  mount();
  paste('하나\n둘\n셋');
  $('[data-action="up"][data-i="2"]').click();
  expect(lines()).toEqual(['하나', '셋', '둘']);
  $('[data-action="down"][data-i="0"]').click();
  expect(lines()).toEqual(['셋', '하나', '둘']);
  $('[data-action="remove"][data-i="1"]').click();
  expect(loadNotices()['2026-12-08'].lines).toEqual(['셋', '둘']);
  $('[data-action="undo"]').click();
  expect(loadNotices()['2026-12-08'].lines).toEqual(['셋', '하나', '둘']);
  expect($('[data-action="undo"]')).toBeNull();
});

test('자주 쓰는 문장: 눌러 넣기, 줄에서 담기, 창에서 고치기', () => {
  mount();
  const chip = $('[data-phrase]');
  chip.click();
  expect(lines()).toEqual([chip.dataset.phrase]);
  type(0, '내 문장 <b>');
  $('[data-action="keep"][data-i="0"]').click();
  const chips = () => [...el.querySelectorAll<HTMLElement>('[data-phrase]')].map(b => b.dataset.phrase);
  expect(chips()).toContain('내 문장 <b>');
  $('[data-action="edit-phrases"]').click();
  const area = document.querySelector<HTMLTextAreaElement>('[data-field="phrases"]')!;
  area.value = '하나만\n\n';
  document.querySelector<HTMLButtonElement>('[data-action="save-phrases"]')!.click();
  expect(chips()).toEqual(['하나만']);
  expect(ctx.store.get().tools.notice).toMatchObject({ phrases: ['하나만'] });
});

test('내일 준비 넣기는 있던 글 뒤에 한 번만 붙는다', () => {
  ctx.store.update(s => {
    s.timetable[3] = s.bellSchedule.map((_, i) => (i < 2 ? s.subjects[i].id : null));
    s.weekly = [{ day: 3, text: '체육복' }];
    s.events = [{ name: '겨울방학식', date: '2026-12-10' }];
  });
  mount();
  type(0, '먼저 쓴 글');
  $('[data-action="prep"]').click();
  const [a, b] = ctx.store.get().subjects;
  expect(lines()).toEqual(['먼저 쓴 글', `12월 9일(수) 시간표: ${a.ko}, ${b.ko}`, '수요일: 체육복', '12월 10일(목) 겨울방학식']);
  $('[data-action="prep"]').click();
  expect(lines()).toHaveLength(4);
});

test('같이 읽기: 누른 줄만 밝게, 화살표로 다음 줄', () => {
  mount();
  paste('하나\n둘');
  $('.segmented [data-value="read"]').click();
  expect(el.querySelector('textarea')).toBeNull();
  const lit = () => [...el.querySelectorAll('.notice-read')].map(b => b.classList.contains('lit'));
  $('.notice-read').click();
  expect(lit()).toEqual([true, false]);
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
  expect(lit()).toEqual([false, true]);
  el.querySelectorAll<HTMLElement>('.notice-read')[1].click();
  expect(lit()).toEqual([false, false]);
  $('.segmented [data-value="write"]').click();
  expect(lines()).toEqual(['하나', '둘']);
});

test('지난 알림장 찾기: 글자로 찾고 누르면 그날로 간다', () => {
  writeNotices({ '2026-12-01': { lines: ['현장 체험 학습'], updatedAt: 'x', copies: [] }, '2026-12-02': { lines: ['받아쓰기'], updatedAt: 'x', copies: [] } });
  mount();
  $('[data-action="search"]').click();
  const input = document.querySelector<HTMLInputElement>('[data-field="search"]')!;
  const hits = () => [...document.querySelectorAll<HTMLElement>('[data-day]')].map(b => b.dataset.day);
  expect(hits()).toEqual(['2026-12-02', '2026-12-01']);
  input.value = '체험'; input.dispatchEvent(new Event('input'));
  expect(hits()).toEqual(['2026-12-01']);
  document.querySelector<HTMLElement>('[data-day]')!.click();
  expect(el.textContent).toContain('현장 체험 학습');
  expect(document.querySelector('.tool-dialog')).toBeNull();
  $('[data-action="today"]').click();
  expect($('[data-line="0"]')).not.toBeNull();
});

test('이상한 저장값에도 화면이 열린다', () => {
  ctx.store.update(s => { s.tools.notice = { phrases: [1, null, '괜찮아'], fit: 'x' }; });
  mount();
  expect(el.querySelectorAll('[data-phrase]')).toHaveLength(1);
});

// ── 한 화면에 다 보이기: jsdom은 크기를 재지 못해 실제 화면처럼 흉내 낸다
// (스크롤 막대가 한번 생기면 칸이 좁아져 같은 크기에서도 줄이 더 넘어간다)
describe('알림장은 몇 줄이든 한 화면에 다 보인다', () => {
  const HAVE = 553;
  let bar = false;
  const need = (l: HTMLElement) => {
    const k = Number(/\* ([\d.]+)\)/.exec(l.style.fontSize)?.[1]), auto = l.style.overflow !== 'hidden';
    const h = (narrow: boolean) => l.children.length * k * (k > (narrow ? 4.4 : 4.55) ? 2.1 : 1.45) * 15;
    bar = auto && h(bar) > HAVE;
    return Math.max(HAVE, h(bar));
  };
  beforeEach(() => {
    bar = false;
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(HAVE);
    vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockImplementation(function (this: Element) { return this.matches('.notice-lines') ? need(this as HTMLElement) : 0; });
  });
  const size = () => Number(/\* ([\d.]+)\)/.exec($('.notice-lines').style.fontSize)![1]);
  const write = (n: number) => writeNotices({ '2026-12-08': { lines: Array.from({ length: n }, (_, i) => `할 일 ${i}`), updatedAt: '1', copies: [] } });

  test.each([1, 3, 4, 5, 6, 10, 20, 30])('%i줄', n => {
    write(n); mount();
    expect(need($('.notice-lines'))).toBeLessThanOrEqual(HAVE);
    expect($('.notice-lines').style.overflow).toBe('hidden');
  });
  test('줄이 늘면 글씨와 자간이 줄어든다', () => {
    write(1); mount(); const one = size();
    stop(); el.replaceChildren(); write(8); mount();
    expect(size()).toBeLessThan(one);
    expect(parseFloat($('.notice-lines').style.letterSpacing)).toBeLessThan(0);
  });
  test('글씨를 직접 키워도 넘치지 않고, 더 못 키우면 알려 준다', () => {
    write(8); mount();
    for (let i = 0; i < 5; i++) $('[data-action="bigger"]').click();
    expect(need($('.notice-lines'))).toBeLessThanOrEqual(HAVE);
    expect($('.notice-status').textContent).toContain('가장 큰 크기');
  });
});
