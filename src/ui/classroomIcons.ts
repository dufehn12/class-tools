// 쉬는 시간과 교실 말 카드에 함께 쓰는 그림. 교사가 입력한 기호는 텍스트로만 표시한다.
import type { Phrase } from '../core/types';
import { DEFAULT_PHRASES } from '../data/phrases';

const drawings: Record<string, string> = {
  home: '<path fill="#ffe3a3" d="M6 14h20v14H6z"/><path fill="#ff9177" d="M2 15 16 3l14 12Z"/><path fill="#7ad8b4" d="M12 28V18h8v10"/><circle cx="16" cy="10" r="1.5" fill="white"/>',
  sun: '<path d="M16 2v3m0 22v3M2 16h3m22 0h3M6 6l2 2m16 16 2 2M6 26l2-2M24 8l2-2"/><circle cx="16" cy="16" r="8.5" fill="#ffd25e"/><path d="M13 15v.5m6-.5v.5M14 18q2 2 4 0"/>',
  toilet: '<rect x="2" y="3" width="28" height="26" rx="5" fill="#91d5fa"/><g fill="#fffbea" stroke-width="1.35"><circle cx="10" cy="10" r="2.5"/><circle cx="22" cy="10" r="2.5"/><path d="M8 25v-6H6v-5h8v5h-2v6zM20 25v-4h-3l3-7h4l3 7h-3v4z"/></g>',
  water: '<path fill="#ebfaff" d="M5 5h22l-3 22q0 2-3 2H11q-3 0-3-2Z"/><path fill="#91d5fa" d="M6 13q5-3 10 0t10 0l-2 14q0 2-3 2H11q-3 0-3-2Z"/><path d="M11 17l1 7" stroke="white" stroke-width="2.5"/>',
  wash: '<g fill="#b5ecff"><circle cx="8" cy="10" r="3"/><circle cx="16" cy="6" r="2"/><circle cx="24" cy="10" r="4"/></g><rect x="3" y="15" width="26" height="13" rx="6" fill="#ffa9b8" transform="rotate(-12 16 21)"/><path d="M8 22q0-2 3-2l8-2" stroke="#fffbea" stroke-width="2"/>',
  desk: '<path d="M6 15v13h3V18h14v10h3V15" fill="#ffcea0"/><rect x="2" y="11" width="28" height="5" rx="2" fill="#ffd25e"/><path d="M6 11V6h11v5" fill="#7ad8b4"/><path d="M24 2q0 4 4 4-4 0-4 4 0-4-4-4 4 0 4-4Z" fill="#ffd25e"/>',
  pencilcase: '<rect x="2" y="10" width="28" height="15" rx="5" fill="#7ad8b4"/><path d="M3 15h26"/><rect x="7" y="14" width="3" height="6" rx="1.5" fill="#ffd25e"/><path d="M12 10V7q0-2 2-2h4q2 0 2 2v3"/>',
  colorpencil: '<g transform="rotate(-12 10 16)"><path d="M6 12h8v16H6z" fill="#ff9177"/><path d="M6 12l4-9 4 9Z" fill="#ffe6bd"/><path d="M9 6h2M10 12v16"/></g><g transform="rotate(12 22 16)"><path d="M18 12h8v16h-8z" fill="#91d5fa"/><path d="M18 12l4-9 4 9Z" fill="#ffe6bd"/><path d="M21 6h2M22 12v16"/></g>',
  marker: '<g transform="rotate(32 16 16)"><rect x="11" y="9" width="10" height="21" rx="2" fill="#fffbea"/><path d="M13 9V5l6-3v7ZM11 15h10v11H11Z" fill="#b399ec"/><path d="M14 18v5" stroke="white"/></g>',
  crayon: '<rect x="3" y="16" width="26" height="11" rx="2" fill="#ffd25e"/><path d="M5 16V9l2-3h2l2 3v7" fill="#ff9177"/><path d="M13 16V7l2-3h2l2 3v9" fill="#7ad8b4"/><path d="M21 16V9l2-3h2l2 3v7" fill="#91d5fa"/><path d="M10 22q3-4 6 0t6 0" stroke="#fffbea" stroke-width="2.5"/>',
  scissors: '<path d="M11 21 20 6q2-3 4-3 1 4-2 7ZM21 21 12 6Q10 3 8 3q-1 4 2 7Z" fill="#d1e6ec"/><circle cx="9" cy="24" r="5" fill="#ff9177"/><circle cx="23" cy="24" r="5" fill="#91d5fa"/><circle cx="16" cy="14" r="1.5" fill="#ffd25e"/>',
  glue: '<rect x="9" y="4" width="14" height="25" rx="3" fill="#fffbea"/><rect x="8" y="3" width="16" height="8" rx="2" fill="#ff9177"/><path d="M9 15h14v10H9z" fill="#ffd25e"/><path d="M13 7h6M13 29h6"/>',
  notebook: '<rect x="6" y="3" width="21" height="26" rx="3" fill="#7ad8b4"/><path d="M3 9h6M3 16h6M3 23h6"/><rect x="12" y="9" width="11" height="7" rx="1" fill="#fffbea"/>',
  repeatSpeech: '<path d="M10 4h12a8 8 0 0 1 8 8v5a8 8 0 0 1-8 8h-8l-8 5 1-6q-5-2-5-7v-5a8 8 0 0 1 8-8Z" fill="#91d5fa"/><path d="M10 14a6 6 0 1 1 2 5m-3-9 1 5 5-1" stroke-width="2.4"/>',
  turtle: '<path d="M4 21 2 18l5 1m1 1v5a2 2 0 0 0 4 0v-4m4 0v4a2 2 0 0 0 4 0v-5l3 1a6 6 0 1 0-4-6v3" fill="#acdf81"/><path d="M4 21C4 6 21 5 22 21Z" fill="#7ad8b4"/><path d="M5 16l5 1 3-4 4 4 4-1M10 17l-1 4m8-4 1 4M13 13v-3"/><path d="M26 13v1m0 3q2 1 3 0"/>',
};

export function classroomIcon(name: string): SVGSVGElement | undefined {
  if (!Object.hasOwn(drawings, name)) return;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.classList.add('icon');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('viewBox', '0 0 32 32');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', '#573f37');
  svg.setAttribute('stroke-width', '1.65');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.innerHTML = drawings[name];
  return svg;
}

const defaultIcons = new Map(DEFAULT_PHRASES.map(p => [p.id, p.icon]));

export function phraseIcon(p: Phrase): SVGSVGElement | string {
  if (p.custom || defaultIcons.get(p.id) !== p.icon) return p.icon;
  return classroomIcon(p.id) ?? p.icon;
}
