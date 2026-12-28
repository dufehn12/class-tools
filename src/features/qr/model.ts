// QR 크게 보기의 저장 모양과 QR 그림 만들기
import qrcode from 'qrcode-generator';
import { isObj } from '../../core/tools';
import { cleanText } from '../../core/lines';

export const ITEMS_MAX = 12, NAME_LEN = 20, TEXT_LEN = 500;
export interface QrItem { id: string; name: string; text: string }
export interface QrState { items: QrItem[]; current: string }

export function parseQr(raw: unknown): QrState {
  const r = isObj(raw) ? raw : {};
  const seen = new Set<string>();
  const items = (Array.isArray(r.items) ? r.items : []).filter(isObj)
    .map(x => ({ id: typeof x.id === 'string' ? x.id : '', name: cleanText(x.name, NAME_LEN), text: cleanText(x.text, TEXT_LEN) }))
    .filter(x => x.id && x.text && !seen.has(x.id) && seen.add(x.id)).slice(0, ITEMS_MAX);
  return { items, current: items.some(x => x.id === r.current) ? r.current as string : items[0]?.id ?? '' };
}

// "padlet.com/abc"처럼 앞을 빼고 적은 주소에는 https://를 붙인다. 그 밖의 글은 그대로 둔다
export function fixAddress(raw: string): string {
  const text = raw.replace(/\s+/g, ' ').trim();
  return /^(?!\w+:)[\w-]+(\.[\w-]+)*\.[a-z]{2,}(:\d+)?([/?#]\S*)?$/i.test(text) ? `https://${text}` : text;
}
export const shortAddress = (text: string) => text.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');

export function qrModules(text: string): boolean[][] {
  const qr = qrcode(0, 'M');
  // 라이브러리 기본값은 한글을 깨뜨리므로 UTF-8 바이트를 한 글자씩 넣는다
  qr.addData(String.fromCharCode(...new TextEncoder().encode(text)), 'Byte');
  qr.make();
  const n = qr.getModuleCount();
  return Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => qr.isDark(y, x)));
}

export function qrSvg(text: string): string {
  const m = qrModules(text), n = m.length + 8; // 둘레 빈칸 4칸씩
  const d = m.flatMap((row, y) => row.map((on, x) => (on ? `M${x + 4} ${y + 4}h1v1h-1z` : ''))).join('');
  return `<svg viewBox="0 0 ${n} ${n}" role="img" aria-label="QR 코드" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n}v${n}H0z"/><path fill="#000" d="${d}"/></svg>`;
}
