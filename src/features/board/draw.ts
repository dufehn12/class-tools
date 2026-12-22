// 칠판 그리기: 바탕과 획·글·도장을 canvas에 그린다. 화면, 바탕 미리 보기, PNG 저장이 함께 쓴다.
import { iconEl } from '../../ui/icons';
import { BOARD_H, LINE_HEIGHT, STAMP, TEXT, bgLines, pointsOf, strokeWidth, textMaxEm, wrapText, type Bg, type Item, type Point, type Stroke } from './model';

// 색은 번호로 저장해서 초록 칠판으로 바꾸면 분필 색이 된다
const LIGHT = [['검은색', '#4a3b36'], ['빨간색', '#d13b56'], ['파란색', '#2574b5'], ['초록색', '#2f8a4c']] as const;
const CHALK = [['흰색', '#ffffff'], ['분홍색', '#ffb3c4'], ['하늘색', '#a9dcff'], ['노란색', '#ffe27a']] as const;
const MARK = [['노란색', '#ffd75e'], ['분홍색', '#f28fa8'], ['하늘색', '#6fb5e6'], ['연두색', '#7fcf95']] as const;
export const colorsFor = (bg: Bg, marker = false) => (marker ? MARK : bg === 'green' ? CHALK : LIGHT);
const FILL = (bg: Bg) => (bg === 'green' ? '#2f5d4a' : '#ffffff');
const RULE: Partial<Record<Bg, string>> = { grid: '#a9d2ec', lines: '#8fc3e6', cells: '#7fb8df', script: '#e39aa9', staff: '#4a3b36' };

type G = CanvasRenderingContext2D;

export function drawBackground(g: G, W: number, bg: Bg): void {
  g.fillStyle = FILL(bg);
  g.fillRect(0, 0, W, W * BOARD_H);
  g.strokeStyle = RULE[bg] ?? '#000';
  for (const l of bgLines(bg)) {
    g.lineWidth = Math.max(l.bold ? 1.5 : 0.75, W * (l.bold ? 0.0017 : 0.001));
    g.setLineDash(l.dash ? [W * 0.004, W * 0.004] : []);
    g.beginPath(); g.moveTo(l.a.x * W, l.a.y * W); g.lineTo(l.b.x * W, l.b.y * W); g.stroke();
  }
  g.setLineDash([]);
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
