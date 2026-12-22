// icons.ts에 없는 교실 말 그림표지. 같은 32px 격자·같은 굵기의 선 (공통 아이콘에 생기면 이 파일은 지운다)
import { iconEl } from '../../ui/icons';

const FACE = '<circle cx="16" cy="16" r="12"/>';
const EYES = '<path d="M11.5 13h.01M20.5 13h.01"/>';
const PICS: Record<string, string> = {
  question: '<circle cx="16" cy="16" r="12"/><path d="M12.5 12.5c0-5 7-5 7 0 0 3-3.5 3-3.5 6M16 22.5h.01"/>',
  toilet: '<circle cx="9" cy="6" r="2.6"/><path d="M5 12h8v7H5zM7 19v8M11 19v8"/><path d="M16 4v24"/><circle cx="23" cy="6" r="2.6"/><path d="M23 11l-5 10h10zM21 21v6M25 21v6"/>',
  sick: `${FACE}<path d="M9.5 11.5l3 1.5-3 1.5M22.5 11.5l-3 1.5 3 1.5M11 22c1.5-2 3-2 5 0s3.5 2 5 0"/>`,
  line: '<circle cx="7" cy="9" r="2.8"/><circle cx="16" cy="9" r="2.8"/><circle cx="25" cy="9" r="2.8"/><path d="M4 25v-6a3 3 0 0 1 6 0v6M13 25v-6a3 3 0 0 1 6 0v6M22 25v-6a3 3 0 0 1 6 0v6"/>',
  happy: `${FACE}${EYES}<path d="M10 18c2 6 10 6 12 0z"/>`,
  sad: `${FACE}${EYES}<path d="M11 22q5-5 10 0"/>`,
  angry: `${FACE}<path d="M9 10l5 2.5M23 10l-5 2.5M12 15h.01M20 15h.01M11 22q5-4 10 0"/>`,
  scared: `${FACE}${EYES}<ellipse cx="16" cy="21" rx="2.6" ry="3.2"/>`,
  worried: `${FACE}${EYES}<path d="M9 9.5l4-1.5M23 9.5l-4-1.5M11 21l2.5-1.5L16 21l2.5-1.5L21 21"/>`,
  sleepy: `${FACE}<path d="M9.5 13q2 2 4 0M18.5 13q2 2 4 0M14 21h4"/>`,
  okay: `${FACE}${EYES}<path d="M11 19q5 4 10 0"/>`,
};

export function wordIcon(name: string): SVGSVGElement {
  const svg = iconEl(name);
  if (PICS[name]) svg.innerHTML = PICS[name];
  return svg;
}
