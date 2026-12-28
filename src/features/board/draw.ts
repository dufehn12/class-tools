// 칠판 그리기: 바탕과 획·글·도장을 canvas에 그린다. 화면, 바탕 미리 보기, PNG 저장이 함께 쓴다.
import { iconEl } from '../../ui/icons';
import { BOARD_H, LINE_HEIGHT, STAMP, TEXT, bgLines, bgTexts, pointsOf, strokeWidth, textMaxEm, wrapText, type Bg, type Item, type Point, type Stroke } from './model';

// 색은 번호로 저장해서 초록 칠판으로 바꾸면 분필 색이 된다
const LIGHT = [['검은색', '#4a3b36'], ['빨간색', '#d13b56'], ['파란색', '#2574b5'], ['초록색', '#2f8a4c'], ['주황색', '#e07a1f'], ['보라색', '#7d55b8']] as const;
const CHALK = [['흰색', '#ffffff'], ['분홍색', '#ffb3c4'], ['하늘색', '#a9dcff'], ['노란색', '#ffe27a'], ['주황색', '#ffc08a'], ['보라색', '#d9c2ff']] as const;
const MARK = [['노란색', '#ffd75e'], ['분홍색', '#f28fa8'], ['하늘색', '#6fb5e6'], ['연두색', '#7fcf95'], ['주황색', '#f6b27c'], ['보라색', '#b9a2e2']] as const;
export const colorsFor = (bg: Bg, marker = false) => (marker ? MARK : bg === 'green' ? CHALK : LIGHT);
const FILL = (bg: Bg) => (bg === 'green' ? '#2f5d4a' : '#ffffff');
const RULE: Partial<Record<Bg, string>> = { grid: '#a9d2ec', lines: '#8fc3e6', cells: '#7fb8df', script: '#e39aa9', staff: '#4a3b36', half: '#8fb6d0', quad: '#8fb6d0', english: '#7fb8df', tens: '#4a3b36', numline: '#4a3b36', hundred: '#a9c4d6', clock: '#4a3b36' };

type G = CanvasRenderingContext2D;

export function drawBackground(g: G, W: number, bg: Bg, family = 'sans-serif'): void {
  g.fillStyle = FILL(bg);
  g.fillRect(0, 0, W, W * BOARD_H);
  g.strokeStyle = RULE[bg] ?? '#000';
  for (const l of bgLines(bg)) {
    g.lineWidth = Math.max(l.bold ? 1.5 : 0.75, W * (l.bold ? 0.0017 : 0.001));
    g.setLineDash(l.dash ? [W * 0.004, W * 0.004] : []);
    g.beginPath(); g.moveTo(l.a.x * W, l.a.y * W); g.lineTo(l.b.x * W, l.b.y * W); g.stroke();
  }
  g.setLineDash([]);
  g.fillStyle = '#75655e';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const x of bgTexts(bg)) { g.font = `800 ${x.size * W}px ${family}`; g.fillText(x.t, x.x * W, x.y * W); }
  g.textAlign = 'start';
}

// 가리키기: 지나간 자리가 스르르 사라지는 굵은 빛줄기와 큰 점. age는 0(지금)~1(사라짐)
export function drawPointer(g: G, W: number, trail: readonly (Point & { age: number })[]): void {
  g.save();
  g.strokeStyle = g.fillStyle = '#e8484f';
  for (let i = 1; i < trail.length; i++) {
    const a = trail[i - 1], b = trail[i];
    g.globalAlpha = 0.6 * (1 - b.age);
    g.lineWidth = W * 0.012 * (1 - b.age * 0.6);
    g.beginPath(); g.moveTo(a.x * W, a.y * W); g.lineTo(b.x * W, b.y * W); g.stroke();
  }
  const head = trail.at(-1);
  if (head) { g.globalAlpha = 0.85; g.beginPath(); g.arc(head.x * W, head.y * W, W * 0.011, 0, Math.PI * 2); g.fill(); }
  g.restore();
}

function drawStroke(g: G, W: number, s: Stroke, pts: readonly Point[], bg: Bg): void {
  g.save();
  g.strokeStyle = colorsFor(bg, s.hl)[s.c][1];
  g.globalAlpha = s.hl ? 0.55 : 1;
  g.lineWidth = strokeWidth(s) * W;
  g.lineCap = g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(pts[0].x * W, pts[0].y * W);
  // 점 사이 가운데를 지나는 부드러운 곡선
  for (let i = 1; i < pts.length - 1; i++) g.quadraticCurveTo(pts[i].x * W, pts[i].y * W, (pts[i].x + pts[i + 1].x) / 2 * W, (pts[i].y + pts[i + 1].y) / 2 * W);
  const last = pts[pts.length - 1];
  g.lineTo(last.x * W, last.y * W);
  g.stroke();
  g.restore();
}

function drawStamp(g: G, W: number, it: Extract<Item, { k: 'm' }>, color: string): void {
  const size = STAMP[it.w] * W;
  g.save();
  g.translate(it.x * W - size / 2, it.y * W - size / 2);
  g.scale(size / 32, size / 32);
  g.strokeStyle = color; g.lineWidth = 3; g.lineCap = g.lineJoin = 'round';
  // 고른 도장은 모두 path로만 된 선 아이콘이다 (tests/board.test.ts가 지킨다)
  iconEl(it.i).querySelectorAll('path').forEach(p => g.stroke(new Path2D(p.getAttribute('d')!)));
  g.restore();
}

function drawText(g: G, W: number, it: Extract<Item, { k: 't' }>, color: string, family: string): void {
  const size = TEXT[it.w] * W;
  g.font = `800 ${size}px ${family}`;
  g.fillStyle = color;
  g.textBaseline = 'middle';
  wrapText(it.t, textMaxEm(it), s => g.measureText(s).width / size)
    .forEach((line, i) => g.fillText(line, it.x * W, it.y * W + (i + 0.5) * size * LINE_HEIGHT));
}

// 형광펜은 글씨를 가리지 않게 늘 아래에 깐다
export function drawItems(g: G, W: number, items: readonly Item[], bg: Bg, family: string): void {
  for (const it of items) if (it.k === 's' && it.hl) drawStroke(g, W, it, pointsOf(it), bg);
  for (const it of items) {
    const color = colorsFor(bg)[it.c][1];
    if (it.k === 't') drawText(g, W, it, color, family);
    else if (it.k === 'm') drawStamp(g, W, it, color);
    else if (!it.hl) drawStroke(g, W, it, pointsOf(it), bg);
  }
}

export const drawLive = (g: G, W: number, s: Stroke, pts: readonly Point[], bg: Bg) => { if (pts.length) drawStroke(g, W, s, pts, bg); };
