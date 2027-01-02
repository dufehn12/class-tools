import { publicImage } from '../../core/assets';
import { h } from '../../core/dom';
import { paint } from './track';
import { titles, type Style } from './logic';
import { RankHighlights, type Show } from './show';

const pictures = new Map<string, HTMLImageElement>();
const url = (key: string) => publicImage('pick/' + key + '.webp');
function picture(key: string) {
  let image = pictures.get(key);
  if (!image) {
    image = new Image();
    image.src = url(key);
    pictures.set(key, image);
    image.onerror = () => pictures.delete(key);
  }
  return image;
}

const sheets = (game: Style) => [
  'toys', 'run10', ...(game === 'mix' || game === 'run' ? Array.from({ length: 12 }, (_, i) => 'run' + i) : []),
  ...['duck', 'car'].filter(name => game === 'mix' || name === game),
];
export function warmUp(style: Style) {
  if (style !== 'quick') sheets(style).forEach(picture);
}

export function portrait(style: Style, i: number) {
  const sheet = style === 'run' ? 'run10' : style === 'car' || style === 'duck' ? style : 'toys';
  const art = h('span', { className: 'pick-figure', ariaHidden: 'true' });
  art.style.backgroundImage = 'url("' + url(sheet) + '")';
  art.style.backgroundPosition = (i % 5) * 25 + '% ' + Math.floor(i / 5) * 50 + '%';
  return art;
}

// CSS/사용자 설정과 무관하게 이 화면은 최대 8.7초. 로딩 시간도 포함한다.
export function playShow(show: Show, reveal: () => void) {
  const { game, duration } = show;
  const start = performance.now();
  const highlights = new RankHighlights();
  const canvas = h('canvas', { ariaHidden: 'true' });
  const progress = h('div', { className: 'pick-progress' });
  const skip = h('button', { type: 'button', className: 'pick-skip', dataset: { action: 'reveal' } }, '바로 보기');
  const overlay = h('div', { className: 'pick-show', role: 'dialog', ariaModal: 'true', ariaLabel: titles[game],
    dataset: { game } }, canvas, h('div', { className: 'pick-hud' },
      h('strong', {}, game === 'run' ? '50m 운동회' : titles[game]), skip, h('div', { className: 'pick-track' }, progress)));
  let closed = false, frame = 0, guard = 0;
  const key = (e: KeyboardEvent) => {
    if (![' ', 'Enter', 'Escape', 'Tab'].includes(e.key)) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    if (!e.repeat && e.key !== 'Tab') finish();
  };
  const close = () => {
    closed = true;
    window.clearTimeout(timeout);
    window.clearTimeout(guard);
    cancelAnimationFrame(frame);
    window.removeEventListener('keydown', key, true);
    overlay.remove();
  };
  const finish = () => {
    if (closed) return;
    close();
    reveal();
  };
  const timeout = window.setTimeout(finish, duration);
  overlay.onclick = finish;
  document.body.append(overlay);
  window.addEventListener('keydown', key, true);
  skip.focus({ preventScroll: true });
  const ctx = canvas.getContext('2d', { alpha: false });
  const loop = (now: number) => {
    if (closed) return;
    const t = (now - start) / duration;
    if (!ctx || t >= 1) { finish(); return; }
    const scale = Math.min(window.devicePixelRatio || 1, 2304 / Math.max(1, innerWidth), 1600 / Math.max(1, innerHeight));
    const w = Math.round(innerWidth * scale), height = Math.round(innerHeight * scale);
    if (w !== canvas.width || height !== canvas.height) { canvas.width = w; canvas.height = height; }
    progress.style.transform = 'scaleX(' + (1-t) + ')';
    try { paint(ctx, pictures, show, Math.max(0, t), highlights); }
    catch { finish(); return; }
    frame = requestAnimationFrame(loop);
  };
  // 그림을 읽지 못하거나 느린 연결에서는 추첨을 반복하지 않고 저장한 이름을 공개한다.
  const assets = sheets(game).map(picture);
  if (!ctx || assets.some(a => typeof a.decode !== 'function')) queueMicrotask(finish);
  else {
    guard = window.setTimeout(finish, 850);
    Promise.all(assets.map(a => a.decode())).then(() => {
      if (closed) return;
      clearTimeout(guard);
      frame = requestAnimationFrame(loop);
    }, finish);
  }
  return close;
}
