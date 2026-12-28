// 칠판 자료: 쪽·획·글·도장의 모양, 좌표 줄여 담기, 지우개 판정, 되돌리기, 저장값 검사 (화면 없는 순수 함수)
// 좌표는 판 너비를 1로 본다: x 0~1, y 0~0.5. 판이 늘 2:1이라 창 크기가 바뀌어도 그림이 그대로 맞는다.
import { isObj } from '../../core/tools';

export const BOARD_H = 0.5;
export const MAX_PAGES = 10;
export const SAVE_LIMIT = 900_000; // 저장 글자 수. localStorage 5MB를 알림장과 나눠 쓰므로 1MB 아래로
const MAX_TEXT = 500;

export interface Point { x: number; y: number }
export type Level = 0 | 1 | 2;
export interface Stroke { k: 's'; c: number; w: Level; hl: boolean; d: string }
export interface TextItem { k: 't'; c: number; w: Level; x: number; y: number; t: string } // x, y는 왼쪽 위
export interface StampItem { k: 'm'; c: number; w: Level; x: number; y: number; i: string } // x, y는 가운데
export type Item = Stroke | TextItem | StampItem;

export const BACKGROUNDS = [['white', '흰 판'], ['green', '칠판'], ['grid', '모눈'], ['lines', '줄공책'], ['cells', '받아쓰기 10칸'], ['script', '원고지'], ['staff', '오선'],
  ['half', '둘로 나누기'], ['quad', '넷으로 나누기'], ['english', '영어 네 줄'], ['tens', '십틀'], ['numline', '수직선'], ['hundred', '백까지 수'], ['clock', '시계']] as const;
export type Bg = (typeof BACKGROUNDS)[number][0];
export interface Page { bg: Bg; items: Item[] }
export interface BoardState { pages: Page[]; at: number; folded: boolean }

export const COLORS = 6;
export const SHAPES = [['line', '곧은 선'], ['arrow', '화살표'], ['rect', '네모'], ['tri', '세모'], ['oval', '동그라미']] as const;
export type Shape = (typeof SHAPES)[number][0];
export const STAMPS = [['star', '별'], ['check', '맞음'], ['close', '가위표'], ['hand', '손'], ['chat', '말풍선'], ['book', '책'], ['pencil', '연필'], ['cup', '컵']] as const;

// 굵기 세 단계 (판 너비에 대한 비율). 글 가운데 단계가 화면 너비의 6%쯤
export const PEN = [0.003, 0.006, 0.012] as const;
export const MARKER = [0.02, 0.03, 0.045] as const;
export const TEXT = [0.043, 0.064, 0.096] as const;
export const STAMP = [0.05, 0.08, 0.13] as const;
export const ERASER = 0.012; // 지우개 반지름
export const LINE_HEIGHT = 1.25;

export const strokeWidth = (s: Stroke) => (s.hl ? MARKER : PEN)[s.w];
export const clampPoint = (x: number, y: number): Point => ({ x: Math.min(1, Math.max(0, x)), y: Math.min(BOARD_H, Math.max(0, y)) });

// ── 좌표 줄여 담기: 4095칸 격자. 가까운 다음 점은 두 글자, 먼 점은 '!' + 네 글자
const A = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_';
const N = 4095;

export function encode(pts: readonly Point[]): string {
  let out = '', px = -1000, py = -1000;
  for (const p of pts) {
    const x = Math.round(p.x * N), y = Math.round(p.y * N), dx = x - px + 32, dy = y - py + 32;
    out += dx >= 0 && dx < 64 && dy >= 0 && dy < 64 ? A[dx] + A[dy] : `!${A[x >> 6]}${A[x & 63]}${A[y >> 6]}${A[y & 63]}`;
    px = x; py = y;
  }
  return out;
}

export function decode(d: string): Point[] {
  const out: Point[] = [];
  let x = 0, y = 0;
  for (let i = 0; i < d.length;) {
    const far = d[i] === '!';
    const v = [...d.slice(far ? i + 1 : i, i + (far ? 5 : 2))].map(ch => A.indexOf(ch));
    if (v.length !== (far ? 4 : 2) || v.includes(-1)) break; // 깨진 뒤쪽은 버린다
    if (far) { x = v[0] * 64 + v[1]; y = v[2] * 64 + v[3]; } else { x += v[0] - 32; y += v[1] - 32; }
    out.push(clampPoint(x / N, y / N));
    i += far ? 5 : 2;
  }
  return out;
}

const cache = new WeakMap<Stroke, Point[]>();
export function pointsOf(s: Stroke): Point[] {
  let p = cache.get(s);
  if (!p) cache.set(s, p = decode(s.d));
  return p;
}

// 너무 촘촘한 점은 담지 않는다
export function addPoint(pts: Point[], p: Point, min = 0.0015): void {
  const last = pts.at(-1);
  if (!last || Math.hypot(p.x - last.x, p.y - last.y) >= min) pts.push(p);
}

// ── 도형: 끈 자리(a→b)를 획 하나로 만든다. 그래서 지우개·되돌리기·저장이 펜과 똑같이 된다
// 획은 점 사이 가운데를 지나는 곡선이라, 모서리 점을 두 번 넣으면 그 자리가 뾰족해진다. even: 정사각형·동그란 원·반듯한 선
export function shapePoints(kind: Shape, a: Point, b: Point, even = false): Point[] {
  let dx = b.x - a.x, dy = b.y - a.y;
  if (kind === 'line' || kind === 'arrow') {
    const len = Math.hypot(dx, dy);
    if (even) { const t = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * Math.PI / 4; dx = Math.cos(t) * len; dy = Math.sin(t) * len; }
    const end = clampPoint(a.x + dx, a.y + dy);
    if (kind === 'line') return [a, end];
    const dir = Math.atan2(end.y - a.y, end.x - a.x), size = Math.min(0.035, len / 2);
    const wing = (turn: number) => clampPoint(end.x - Math.cos(dir + turn) * size, end.y - Math.sin(dir + turn) * size);
    const l = wing(0.5), r = wing(-0.5);
    return [a, end, end, l, l, end, end, r];
  }
  if (even) { const m = Math.min(Math.abs(dx), Math.abs(dy)); dx = Math.sign(dx) * m; dy = Math.sign(dy) * m; }
  const at = (u: number, v: number) => clampPoint(a.x + dx * u, a.y + dy * v);
  if (kind === 'oval') return Array.from({ length: 49 }, (_, i) => at(0.5 + Math.cos(i / 24 * Math.PI) / 2, 0.5 + Math.sin(i / 24 * Math.PI) / 2));
  const corners = kind === 'tri' ? [at(0.5, 0), at(1, 1), at(0, 1)] : [at(0, 0), at(1, 0), at(1, 1), at(0, 1)];
  return [corners[0], ...corners.slice(1).flatMap(p => [p, p]), corners[0], corners[0]];
}

// ── 글 줄바꿈: 판 오른쪽 끝에서 낱말 단위로, 긴 낱말은 글자 단위로
const roughWidth = (s: string) => [...s].reduce((n, ch) => n + (ch.charCodeAt(0) > 0x1100 ? 1 : 0.6), 0);
export function wrapText(text: string, maxEm: number, width: (s: string) => number = roughWidth): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(/(?<= )/)) {
      if (line && width((line + word).trimEnd()) > maxEm) { out.push(line.trimEnd()); line = ''; }
      for (const ch of word) {
        if (line && width((line + ch).trimEnd()) > maxEm) { out.push(line); line = ''; }
        line += ch;
      }
    }
    out.push(line);
  }
  return out;
}

export const textMaxEm = (t: TextItem) => (0.99 - t.x) / TEXT[t.w];

// ── 지우개: 지우개가 지나간 선분 a-b에서 r 안에 닿은 획을 통째로
function pointSeg(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x, dy = b.y - a.y, len = dx * dx + dy * dy;
  const t = len ? Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len)) : 0;
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}
const side = (a: Point, b: Point, p: Point) => Math.sign((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x));
function segSeg(a: Point, b: Point, c: Point, d: Point): number {
  if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return 0;
  return Math.min(pointSeg(a, c, d), pointSeg(b, c, d), pointSeg(c, a, b), pointSeg(d, a, b));
}

function boxOf(it: TextItem | StampItem): [number, number, number, number] {
  if (it.k === 'm') { const r = STAMP[it.w] / 2; return [it.x - r, it.y - r, it.x + r, it.y + r]; }
  const lines = wrapText(it.t, textMaxEm(it)), size = TEXT[it.w];
  return [it.x, it.y, it.x + Math.max(...lines.map(roughWidth)) * size, it.y + lines.length * size * LINE_HEIGHT];
}

export function hits(it: Item, a: Point, b: Point, r: number): boolean {
  if (it.k === 's') {
    const p = pointsOf(it), reach = r + strokeWidth(it) / 2;
    if (p.length === 1) return pointSeg(p[0], a, b) <= reach;
    for (let i = 1; i < p.length; i++) if (segSeg(p[i - 1], p[i], a, b) <= reach) return true;
    return false;
  }
  const [x0, y0, x1, y1] = boxOf(it);
  const inside = (p: Point) => p.x >= x0 - r && p.x <= x1 + r && p.y >= y0 - r && p.y <= y1 + r;
  if (inside(a) || inside(b)) return true;
  const c = [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
  return c.some((p, i) => segSeg(p, c[(i + 1) % 4], a, b) <= r);
}

// 지운 것이 없으면 받은 배열을 그대로 돌려준다
export function erase(items: Item[], a: Point, b: Point, r = ERASER): Item[] {
  const left = items.filter(it => !hits(it, a, b, r));
  return left.length === items.length ? items : left;
}

// 그 자리의 맨 위 글이나 도장 (옮기기·고치기)
export const itemAt = (items: Item[], p: Point, k: 't' | 'm') => items.filter((it): it is TextItem | StampItem => it.k === k && hits(it, p, p, 0)).at(-1);

// ── 되돌리기: 획은 바뀌지 않으므로 목록만 기억한다
export interface History { past: Item[][]; future: Item[][] }
export const newHistory = (): History => ({ past: [], future: [] });
export function change(page: Page, his: History, next: Item[]): void {
  if (next === page.items) return;
  his.past.push(page.items);
  if (his.past.length > 200) his.past.shift();
  his.future = [];
  page.items = next;
}
export function undo(page: Page, his: History): boolean {
  const prev = his.past.pop();
  if (!prev) return false;
  his.future.push(page.items);
  page.items = prev;
  return true;
}
export function redo(page: Page, his: History): boolean {
  const next = his.future.pop();
  if (!next) return false;
  his.past.push(page.items);
  page.items = next;
  return true;
}

// ── 저장값
export const tooBig = (s: BoardState) => JSON.stringify(s).length > SAVE_LIMIT;

const num = (v: unknown, max: number): v is number => typeof v === 'number' && v >= 0 && v <= max;
function parseItem(v: unknown): Item | null {
  if (!isObj(v) || !num(v.c, COLORS - 1) || !Number.isInteger(v.c) || !(v.w === 0 || v.w === 1 || v.w === 2)) return null;
  const c = v.c, w = v.w;
  if (v.k === 's') {
    if (typeof v.d !== 'string') return null;
    const s: Stroke = { k: 's', c, w, hl: v.hl === true, d: v.d };
    return pointsOf(s).length ? s : null;
  }
  if (!num(v.x, 1) || !num(v.y, BOARD_H)) return null;
  if (v.k === 't') return typeof v.t === 'string' && v.t.trim() ? { k: 't', c, w, x: v.x, y: v.y, t: v.t.slice(0, MAX_TEXT) } : null;
  if (v.k === 'm') return STAMPS.some(([id]) => id === v.i) ? { k: 'm', c, w, x: v.x, y: v.y, i: v.i as string } : null;
  return null;
}

export function parseBoard(raw: unknown): BoardState {
  const o = isObj(raw) ? raw : {};
  const pages = (Array.isArray(o.pages) ? o.pages : []).filter(isObj).slice(0, MAX_PAGES).map((p): Page => ({
    bg: BACKGROUNDS.find(([id]) => id === p.bg)?.[0] ?? 'white',
    items: (Array.isArray(p.items) ? p.items : []).map(parseItem).filter(x => x !== null),
  }));
  if (!pages.length) pages.push({ bg: 'white', items: [] });
  return { pages, at: num(o.at, pages.length - 1) && Number.isInteger(o.at) ? o.at : 0, folded: o.folded === true };
}

const HUNDRED = { x0: 0.1, y0: 0.01, w: 0.08, h: 0.048 }, CLOCK_R = 0.235;
const dial = (minute: number, r: number): Point => ({ x: 0.5 + Math.sin(minute * Math.PI / 30) * r, y: 0.25 - Math.cos(minute * Math.PI / 30) * r });
// 바탕에 찍힌 숫자 (x, y는 가운데, size는 판 너비에 대한 비율)
export interface BgText extends Point { t: string; size: number }
export function bgTexts(bg: Bg): BgText[] {
  if (bg === 'hundred') return Array.from({ length: 100 }, (_, i) => ({ t: String(i + 1), x: HUNDRED.x0 + (i % 10 + 0.5) * HUNDRED.w, y: HUNDRED.y0 + (Math.floor(i / 10) + 0.5) * HUNDRED.h, size: 0.03 }));
  if (bg === 'clock') return Array.from({ length: 12 }, (_, i) => ({ t: String(i + 1), ...dial((i + 1) * 5, CLOCK_R - 0.042), size: 0.036 }));
  if (bg === 'numline') return [0.15, 0.37].flatMap(y => Array.from({ length: 11 }, (_, i) => ({ t: String(i), x: 0.05 + i * 0.09, y: y + 0.042, size: 0.03 })));
  return [];
}

// ── 바탕 선 (판 너비 1 기준): dash 점선, bold 굵은 선
export interface BgLine { a: Point; b: Point; dash?: boolean; bold?: boolean }
export function bgLines(bg: Bg): BgLine[] {
  const out: BgLine[] = [];
  const row = (y: number, x0 = 0, x1 = 1, o: Partial<BgLine> = {}) => out.push({ a: { x: x0, y }, b: { x: x1, y }, ...o });
  const col = (x: number, y0 = 0, y1 = BOARD_H, o: Partial<BgLine> = {}) => out.push({ a: { x, y: y0 }, b: { x, y: y1 }, ...o });
  if (bg === 'grid') {
    for (let i = 1; i < 40; i++) col(i / 40, 0, BOARD_H, { bold: i % 5 === 0 });
    for (let i = 1; i < 20; i++) row(i / 40, 0, 1, { bold: i % 5 === 0 });
  } else if (bg === 'lines') {
    for (let y = 0.085; y < BOARD_H - 0.02; y += 0.065) row(y, 0.03, 0.97);
  } else if (bg === 'cells') { // 10칸 × 5줄, 칸마다 열십자 점선
    const s = 0.096, x0 = 0.02, y0 = 0.01;
    for (let i = 0; i <= 10; i++) col(x0 + i * s, y0, y0 + 5 * s, { bold: true });
    for (let i = 0; i <= 5; i++) row(y0 + i * s, x0, x0 + 10 * s, { bold: true });
    for (let i = 0; i < 10; i++) col(x0 + (i + 0.5) * s, y0, y0 + 5 * s, { dash: true });
    for (let i = 0; i < 5; i++) row(y0 + (i + 0.5) * s, x0, x0 + 10 * s, { dash: true });
  } else if (bg === 'script') { // 20칸 × 8줄, 줄 사이를 띄운다
    const s = 0.048, x0 = 0.02;
    for (let r = 0; r < 8; r++) {
      const y = 0.016 + r * 0.06;
      row(y, x0, x0 + 20 * s); row(y + s, x0, x0 + 20 * s);
      for (let i = 0; i <= 20; i++) col(x0 + i * s, y, y + s);
    }
  } else if (bg === 'half' || bg === 'quad') {
    col(0.5, 0, BOARD_H, { bold: true });
    if (bg === 'quad') row(BOARD_H / 2, 0, 1, { bold: true });
  } else if (bg === 'english') { // 네 줄 × 4단, 셋째 줄이 글자가 앉는 줄
    for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) row(0.025 + r * 0.12 + i * 0.028, 0.03, 0.97, { bold: i === 2, dash: i === 1 });
  } else if (bg === 'tens') { // 다섯 칸 × 두 줄짜리 틀 두 개
    const s = 0.088;
    for (const x0 of [0.03, 0.53]) {
      for (let i = 0; i <= 5; i++) col(x0 + i * s, 0.16, 0.16 + 2 * s, { bold: true });
      for (let i = 0; i <= 2; i++) row(0.16 + i * s, x0, x0 + 5 * s, { bold: true });
    }
  } else if (bg === 'numline') { // 0~10 두 줄. 눈금 사이 반 칸에 짧은 금
    for (const y of [0.15, 0.37]) {
      row(y, 0.03, 0.97, { bold: true });
      for (let i = 0; i <= 20; i++) col(0.05 + i * 0.045, y - (i % 2 ? 0.008 : 0.016), y + (i % 2 ? 0.008 : 0.016), { bold: i % 2 === 0 });
    }
  } else if (bg === 'hundred') {
    const { x0, y0, w, h } = HUNDRED;
    for (let i = 0; i <= 10; i++) { col(x0 + i * w, y0, y0 + 10 * h, { bold: i % 5 === 0 }); row(y0 + i * h, x0, x0 + 10 * w, { bold: i % 5 === 0 }); }
  } else if (bg === 'clock') { // 바늘은 선생님이 그린다
    for (let i = 0; i < 60; i++) {
      out.push({ a: dial(i, CLOCK_R), b: dial(i + 1, CLOCK_R), bold: true });
      out.push({ a: dial(i, CLOCK_R), b: dial(i, CLOCK_R - (i % 5 ? 0.007 : 0.016)), bold: i % 5 === 0 });
    }
    out.push({ a: { x: 0.499, y: 0.25 }, b: { x: 0.501, y: 0.25 }, bold: true });
  } else if (bg === 'staff') { // 다섯 줄 × 3단
    for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) row(0.045 + r * 0.16 + i * 0.022, 0.03, 0.97, { bold: true });
  }
  return out;
}
