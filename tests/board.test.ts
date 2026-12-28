import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BACKGROUNDS, BOARD_H, MAX_PAGES, SAVE_LIMIT, SHAPES, STAMPS, addPoint, bgLines, bgTexts, change, decode, encode, erase, itemAt, newHistory, parseBoard, redo, shapePoints, undo, wrapText, type Item, type Point, type Stroke, type TextItem } from '../src/features/board/model';
import { mountBoard } from '../src/features/board';
import { icon } from '../src/ui/icons';
import { makeCtx } from './helpers';

const line = (...p: [number, number][]): Stroke => ({ k: 's', c: 0, w: 1, hl: false, d: encode(p.map(([x, y]) => ({ x, y }))) });
const text = (x: number, y: number, t: string): TextItem => ({ k: 't', c: 0, w: 1, x, y, t });

describe('좌표 줄여 담기', () => {
  it('가까운 점과 먼 점을 거의 그대로 되살린다', () => {
    const pts: Point[] = [{ x: 0, y: 0 }, { x: 0.003, y: 0.002 }, { x: 1, y: BOARD_H }, { x: 0.999, y: 0.498 }, { x: 0.2, y: 0.4 }];
    const back = decode(encode(pts));
    expect(back).toHaveLength(pts.length);
    back.forEach((p, i) => { expect(Math.abs(p.x - pts[i].x)).toBeLessThan(0.0002); expect(Math.abs(p.y - pts[i].y)).toBeLessThan(0.0002); });
  });
  it('촘촘한 획은 점마다 두 글자쯤만 쓴다', () => {
    const pts: Point[] = [];
    for (let i = 0; i < 1000; i++) addPoint(pts, { x: 0.1 + i * 0.0004, y: 0.2 });
    expect(pts.length).toBeLessThan(300);
    expect(encode(pts).length).toBe(5 + (pts.length - 1) * 2);
  });
  it('깨진 글자에도 던지지 않는다', () => {
    expect(decode('한글')).toEqual([]);
    expect(decode('!00')).toEqual([]);
    expect(decode(encode([{ x: 0.5, y: 0.2 }]) + '!~')).toHaveLength(1);
  });
});

describe('지우개', () => {
  const a = line([0.1, 0.1], [0.5, 0.1]), b = line([0.1, 0.3], [0.5, 0.3]), dot = line([0.8, 0.2]);
  it('닿은 획만 통째로 지우고, 빠르게 지나가도 놓치지 않는다', () => {
    expect(erase([a, b], { x: 0.3, y: 0.105 }, { x: 0.3, y: 0.105 })).toEqual([b]);
    expect(erase([a, b, dot], { x: 0.3, y: 0 }, { x: 0.3, y: 0.5 })).toEqual([dot]);
    expect(erase([dot], { x: 0.81, y: 0.2 }, { x: 0.81, y: 0.2 })).toEqual([]);
  });
  it('아무것도 안 닿으면 같은 배열', () => {
    const items: Item[] = [a, b];
    expect(erase(items, { x: 0.9, y: 0.45 }, { x: 0.9, y: 0.45 })).toBe(items);
  });
  it('글과 도장도 지우고, 겹치면 위의 것을 집는다', () => {
    const t = text(0.1, 0.1, '가나다'), u = text(0.12, 0.1, '라마');
    const m: Item = { k: 'm', c: 0, w: 1, x: 0.8, y: 0.3, i: 'star' };
    expect(erase([t, m], { x: 0.8, y: 0.3 }, { x: 0.8, y: 0.3 })).toEqual([t]);
    expect(erase([t], { x: 0, y: 0.12 }, { x: 0.9, y: 0.12 })).toEqual([]);
    expect(itemAt([t, u], { x: 0.15, y: 0.12 }, 't')).toBe(u);
    expect(itemAt([t, u], { x: 0.15, y: 0.12 }, 'm')).toBeUndefined();
  });
});

it('되돌리기와 다시: 새로 그리면 다시 목록은 비운다', () => {
  const page = { bg: 'white' as const, items: [] as Item[] }, his = newHistory(), a = line([0.1, 0.1]), b = line([0.2, 0.2]);
  change(page, his, [a]); change(page, his, [a, b]);
  expect(undo(page, his)).toBe(true); expect(page.items).toEqual([a]);
  expect(redo(page, his)).toBe(true); expect(page.items).toEqual([a, b]);
  undo(page, his); change(page, his, []);
  expect(redo(page, his)).toBe(false);
  undo(page, his); undo(page, his);
  expect(page.items).toEqual([]);
  expect(undo(page, his)).toBe(false);
});

it('글은 낱말에서 줄을 바꾸고 긴 낱말은 자른다', () => {
  expect(wrapText('가나 다라 마바', 5)).toEqual(['가나 다라', '마바']);
  expect(wrapText('가나다라마바사', 3)).toEqual(['가나다', '라마바', '사']);
  expect(wrapText('가\n\n나', 5)).toEqual(['가', '', '나']);
});

describe('저장값 검사', () => {
  it('이상한 값에도 빈 쪽 하나를 준다', () => {
    for (const raw of [undefined, null, 3, 'x', [], {}, { pages: 'x' }, { pages: [null, 1] }, { pages: [], at: 5 }])
      expect(parseBoard(raw)).toEqual({ pages: [{ bg: 'white', items: [] }], at: 0, folded: false });
  });
  it('쓸 수 있는 것만 남긴다', () => {
    const good = line([0.1, 0.1], [0.2, 0.2]);
    const s = parseBoard({ at: 1.5, pages: [{ bg: '없음', items: [good, { k: 's', c: 9, w: 0, d: '' }, { k: 't', c: 0, w: 0, x: 2, y: 0, t: 'x' }, { k: 'm', c: 0, w: 0, x: 0, y: 0, i: '없음' }, text(0, 0, '글')] }] });
    expect(s).toEqual({ pages: [{ bg: 'white', items: [good, text(0, 0, '글')] }], at: 0, folded: false });
    expect(parseBoard({ pages: Array(30).fill({}) }).pages).toHaveLength(MAX_PAGES);
  });
});

it('바탕 선은 판 밖으로 나가지 않고, 도장은 path로만 그린 아이콘이다', () => {
  for (const [id] of BACKGROUNDS) for (const l of bgLines(id)) for (const p of [l.a, l.b]) {
    expect(p.x).toBeGreaterThanOrEqual(0); expect(p.x).toBeLessThanOrEqual(1.0001);
    expect(p.y).toBeGreaterThanOrEqual(0); expect(p.y).toBeLessThanOrEqual(BOARD_H + 0.0001);
  }
  expect(bgLines('cells').filter(l => l.bold && l.a.x === l.b.x)).toHaveLength(11);
  for (const [id] of STAMPS) expect(icon(id).replace(/<\/?svg[^>]*>|<path[^>]*\/>/g, '')).toBe('');
});

it('도형은 판 안에 머물고, 담았다 꺼내도 모서리가 그대로다', () => {
  for (const [id] of SHAPES) for (const even of [false, true]) {
    const pts = shapePoints(id, { x: 0.9, y: 0.4 }, { x: 0.2, y: 0.05 }, even);
    for (const p of pts) { expect(p.x).toBeGreaterThanOrEqual(0); expect(p.x).toBeLessThanOrEqual(1); expect(p.y).toBeGreaterThanOrEqual(0); expect(p.y).toBeLessThanOrEqual(BOARD_H); }
    expect(decode(encode(pts))).toHaveLength(pts.length);
  }
  const sq = shapePoints('rect', { x: 0.1, y: 0.1 }, { x: 0.5, y: 0.3 }, true);
  expect(Math.max(...sq.map(p => p.x))).toBeCloseTo(0.3); // Shift: 짧은 쪽에 맞춘 정사각형
  expect(shapePoints('line', { x: 0.1, y: 0.1 }, { x: 0.5, y: 0.12 }, true)[1].y).toBeCloseTo(0.1);
});
it('바탕 숫자는 판 안에 있다', () => {
  expect(bgTexts('hundred')).toHaveLength(100); expect(bgTexts('white')).toEqual([]);
  for (const [id] of BACKGROUNDS) for (const t of bgTexts(id)) { expect(t.x).toBeGreaterThan(0.02); expect(t.x).toBeLessThan(0.98); expect(t.y).toBeGreaterThan(0.01); expect(t.y).toBeLessThan(BOARD_H - 0.01); }
});

describe('화면', () => {
  let ctx: ReturnType<typeof makeCtx>, el: HTMLElement, off: () => void;
  const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
  const act = (a: string) => $<HTMLButtonElement>(`[data-action="${a}"]`);
  const saved = () => parseBoard(ctx.store.get().tools.board);
  const items = () => { vi.advanceTimersByTime(1000); return saved().pages[saved().at].items; };
  const ptr = (type: string, x: number, y: number) => $('.board-sheet').dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y }), { pointerId: 1 }));
  const draw = (...p: [number, number][]) => { ptr('pointerdown', ...p[0]); p.slice(1).forEach(q => ptr('pointermove', ...q)); ptr('pointerup', ...p.at(-1)!); };
  const key = (code: string, o: KeyboardEventInit = {}) => document.body.dispatchEvent(new KeyboardEvent('keydown', { code, key: code, bubbles: true, ...o }));
  const open = () => { off = mountBoard(el, ctx, { now: () => new Date(2026, 11, 22) }); };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 1000, height: 500 } as DOMRect);
    ctx = makeCtx();
    el = document.createElement('div');
    document.body.replaceChildren(el);
    open();
  });
  afterEach(() => { off(); vi.restoreAllMocks(); vi.useRealTimers(); });

  it('열자마자 펜으로 그려지고, 끝난 뒤에만 저장한다', () => {
    ptr('pointerdown', 100, 100); ptr('pointermove', 300, 100);
    vi.advanceTimersByTime(5000);
    expect(ctx.store.get().tools.board).toBeUndefined();
    ptr('pointerup', 300, 100);
    const [s] = items() as Stroke[];
    expect(s).toMatchObject({ k: 's', c: 0, w: 1, hl: false });
    expect(decode(s.d)).toHaveLength(2);
  });

  it('색·굵기·형광펜이 획에 담긴다', () => {
    act('tool-marker').click(); $('[data-color="2"]').click(); $('[data-size="2"]').click();
    draw([100, 100], [200, 100]);
    expect(items()[0]).toMatchObject({ c: 2, w: 2, hl: true });
  });

  it('지우개는 한 번 끌어 지운 것을 한 번에 되돌린다 (Ctrl+Z/Y)', () => {
    draw([100, 100], [300, 100]); draw([100, 200], [300, 200]);
    act('tool-eraser').click();
    draw([200, 50], [200, 250]);
    expect(items()).toHaveLength(0);
    key('KeyZ', { ctrlKey: true }); expect(items()).toHaveLength(2);
    key('KeyY', { ctrlKey: true }); expect(items()).toHaveLength(0);
    act('undo').click(); expect(items()).toHaveLength(2);
  });

  it('글: 눌러 적고, 옮기고, 눌러서 고치고, 비우면 사라진다', () => {
    act('tool-text').click();
    draw([200, 100]);
    const area = $<HTMLTextAreaElement>('.board-text');
    area.value = '오늘 할 일';
    $('[data-color="1"]').click(); // 적는 중에 색을 바꿔도 닫히지 않는다
    key('KeyZ', { ctrlKey: true }); // 창 밖 키는 글을 마친 뒤 되돌린다
    expect(items()).toHaveLength(0);
    act('redo').click();
    expect(items()[0]).toMatchObject({ k: 't', t: '오늘 할 일', c: 1 });
    const x = (items()[0] as TextItem).x;
    draw([220, 100], [320, 150]);
    expect((items()[0] as TextItem).x).toBeCloseTo(x + 0.1);
    draw([320, 150]);
    expect($<HTMLTextAreaElement>('.board-text').value).toBe('오늘 할 일');
    $<HTMLTextAreaElement>('.board-text').value = ' ';
    ptr('pointerdown', 900, 400);
    expect($('.board-text')).toBeNull();
    expect(items()).toHaveLength(0);
  });

  it('도형은 획 하나로 담기고, 누르기만 하면 남지 않는다', () => {
    act('tool-shape').click(); act('shape-rect').click();
    draw([100, 100]); expect(items()).toHaveLength(0);
    draw([100, 100], [200, 150], [300, 200]);
    expect(items()).toHaveLength(1);
    const pts = decode((items()[0] as Stroke).d);
    expect(Math.max(...pts.map(p => p.x))).toBeCloseTo(0.3, 2); expect(Math.max(...pts.map(p => p.y))).toBeCloseTo(0.2, 2);
    act('undo').click(); expect(items()).toHaveLength(0);
  });
  it('가리키기는 아무것도 남기지 않고, 색을 고르면 펜으로 돌아온다', () => {
    act('tool-point').click(); draw([100, 100], [300, 200]);
    expect(items()).toHaveLength(0);
    $('[data-color="5"]').click(); draw([100, 100], [300, 200]);
    expect(items()[0]).toMatchObject({ k: 's', c: 5 });
  });
  it('가리개는 켜고 끄며, 쪽을 옮기면 다시 다 가린다. 저장에는 남지 않는다', () => {
    act('cover').click();
    $('.board-cover').style.top = '50%';
    act('add-page').click();
    expect($('.board-cover').style.top).toBe('0%');
    act('cover').click(); expect($('.board-cover')).toBeNull();
    expect(Object.keys(saved())).toEqual(['pages', 'at', 'folded']);
  });
  it('쪽 모아 보기에서 옮기고 하나 더 만든다', () => {
    draw([100, 100], [200, 100]);
    act('pages').click(); act('copy-page').click();
    expect($('.board-count').textContent).toBe('2 / 2쪽'); expect(items()).toHaveLength(1);
    draw([100, 200], [200, 200]);
    act('pages').click(); $('[data-page="0"]').click();
    expect($('.board-count').textContent).toBe('1 / 2쪽'); expect(items()).toHaveLength(1);
  });

  it('도장을 골라 찍는다', () => {
    act('tool-stamp').click(); act('stamp-check').click();
    expect($('.board-tray').hidden).toBe(true);
    draw([500, 200]);
    expect(items()[0]).toMatchObject({ k: 'm', i: 'check', x: 0.5, y: 0.2 });
  });

  it('쪽을 더하고 넘기고 빼고, 나갔다 와도 남는다', () => {
    draw([100, 100], [200, 100]);
    act('background').click(); $('[data-bg="cells"]').click();
    act('add-page').click();
    expect($('.board-count').textContent).toBe('2 / 2쪽');
    draw([10, 10]);
    off(); // 0.8초가 지나기 전에 나가도 저장한다
    expect(saved().pages.map(p => [p.bg, p.items.length])).toEqual([['cells', 1], ['cells', 1]]);
    open();
    expect($('.board-count').textContent).toBe('2 / 2쪽');
    const ask = vi.spyOn(window, 'confirm').mockReturnValue(false);
    act('remove-page').click(); expect(saved().pages).toHaveLength(2);
    ask.mockReturnValue(true);
    act('remove-page').click(); items();
    expect(saved().pages).toHaveLength(1);
    expect(act('remove-page').disabled).toBe(true);
    for (let i = 0; i < 20; i++) act('add-page').click();
    expect($('.board-count').textContent).toBe(`${MAX_PAGES} / ${MAX_PAGES}쪽`);
    key('PageUp'); expect($('.board-count').textContent).toBe(`${MAX_PAGES - 1} / ${MAX_PAGES}쪽`);
  });

  it('전체 지우기는 되돌릴 수 있고, 창이 열리면 키를 무시한다', () => {
    draw([100, 100], [200, 100]);
    act('clear').click(); expect(items()).toHaveLength(0);
    act('background').click(); key('KeyZ', { ctrlKey: true }); expect(items()).toHaveLength(0);
    $('.dialog-backdrop').click(); key('KeyZ', { ctrlKey: true }); expect(items()).toHaveLength(1);
  });

  it('도구 막대를 접은 것을 기억한다', () => {
    act('fold').click(); off(); open();
    expect($('.tool-board').classList.contains('folded')).toBe(true);
  });

  it('너무 크면 알리고 저장만 멈춘다', () => {
    off();
    const big: Stroke = { k: 's', c: 0, w: 0, hl: false, d: encode([{ x: 0.5, y: 0.4 }]) + 'WW'.repeat(SAVE_LIMIT / 2 - 60) };
    ctx.store.update(s => { s.tools.board = { pages: [{ bg: 'white', items: [big] }], at: 0, folded: false }; });
    open();
    draw([100, 100], [300, 100]);
    expect(items()).toHaveLength(1);
    expect($('.board-note').hidden).toBe(false);
    expect($('.board-note').textContent).toContain('저장되지 않아요');
    act('undo').click(); items();
    expect($('.board-note').textContent).toContain('다시 저장');
  });

  it('저장 공간이 꽉 차도 다른 도구의 저장을 막지 않는다', () => {
    const set = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota'); });
    draw([100, 100], [300, 100]);
    vi.advanceTimersByTime(1000);
    expect(ctx.store.get().tools).not.toHaveProperty('board');
    expect($('.board-note').textContent).toContain('저장되지 않아요');
    set.mockRestore();
  });
});
