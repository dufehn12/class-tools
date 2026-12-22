// 자리표 그림: 칠판과 분단을 --u 크기에 맞춰 그린다. 큰 화면, 교사 창, 지난 자리, 인쇄가 함께 쓴다.
import type { LangCode, Translatable } from '../../core/types';
import { h } from '../../core/dom';
import { renderMulti } from '../../i18n/multi';
import type { Shape } from './rules';

const BOARD: Translatable = { ko: '칠판', tr: { ru: 'Доска', vi: 'Bảng' } };
const column = (n: number): Translatable => ({ ko: `${n}분단`, tr: { ru: `Ряд ${n}`, vi: `Dãy ${n}` } });

// 이름이 자리 안에 들어가는 글자 크기(u). 길면 두 줄까지 쓴다.
export function nameSize(name: string, w: number, h2: number): number {
  const len = (s: string) => [...s].reduce((n, ch) => n + (/[ㄱ-힝]/.test(ch) ? 1 : ch === ' ' ? 0.3 : 0.66), 0) || 1;
  const words = name.split(' ');
  const half = words.length > 1 ? Math.max(...words.map(len), len(name) / 2) : len(name) / 2 + 0.5;
  const one = Math.min((w * 0.94) / len(name), h2 * 0.66);
  const two = Math.min((w * 0.94) / half, h2 * 0.4);
  // 띄어쓰기 없는 이름은 한 줄로는 정말 작아질 때만 쪼갠다
  return Math.floor(Math.min(5.4, two > one * (words.length > 1 ? 1 : 1.3) ? two : one) * 100) / 100;
}

// 분단이 많으면 사이를 좁혀 이름 자리를 넓힌다
const spacing = (s: Shape) => s.cols > 4 ? { gap: 0.5, pad: 0.3 } : { gap: 1.4, pad: 0.9 };

// 칸 하나의 크기(u). 화면 폭 95u, 높이 34u 안에 맞춘다.
export function seatSize(s: Shape): { w: number; h: number } {
  const { gap, pad } = spacing(s);
  return {
    w: Math.min(17, ((95 - (s.cols - 1) * gap) / s.cols - pad * 2 - (s.pair - 1) * 0.3) / s.pair),
    h: Math.min(8.4, 34 / s.rows - 0.6),
  };
}

export function drawRoom(shape: Shape, view: 'student' | 'teacher', langs: LangCode[], cell: (key: string, size: { w: number; h: number }) => HTMLElement): HTMLElement {
  const size = seatSize(shape);
  const flip = view === 'teacher';
  const order = (n: number) => { const a = Array.from({ length: n }, (_, i) => i); return flip ? a.reverse() : a; };
  const room = h('div', { className: `seats-room ${flip ? 'flip' : ''}` });
  room.style.setProperty('--w', `calc(var(--u) * ${size.w.toFixed(2)})`);
  room.style.setProperty('--h', `calc(var(--u) * ${size.h.toFixed(2)})`);
  room.style.setProperty('--gap', String(spacing(shape).gap));
  room.style.setProperty('--pad', String(spacing(shape).pad));
  room.append(h('div', { className: 'seats-board' }, renderMulti(BOARD, langs)),
    h('div', { className: 'seats-cols' }, ...order(shape.cols).map(col => {
      const grid = h('div', { className: 'seats-grid' });
      grid.style.gridTemplateColumns = `repeat(${shape.pair}, var(--w))`;
      for (const r of order(shape.rows)) for (const p of order(shape.pair)) grid.append(cell(`${r}-${col * shape.pair + p}`, size));
      return h('div', { className: `seats-col c${col % 5}` }, renderMulti(column(col + 1), shape.cols > 4 ? [] : langs, 'seats-label'), grid);
    })));
  return room;
}
