// icons.ts에 없는 교실 말 그림표지. 같은 32px 격자·같은 굵기의 선 (공통 아이콘에 생기면 이 파일은 지운다)
import { iconEl } from '../../ui/icons';

const FACE = '<circle cx="16" cy="16" r="12"/>';
const EYES = '<path d="M11.5 13h.01M20.5 13h.01"/>';
const PICS: Record<string, string> = {
  nurse: '<rect x="4" y="9" width="24" height="17" rx="3"/><path d="M12 9V5h8v4M16 13v9M11.5 17.5h9"/>',
  ball: '<circle cx="16" cy="16" r="12"/><path d="M16 11l5 3.6-1.9 5.9h-6.2L11 14.6zM16 11V4.5M21 14.6l6.2-2M19.1 20.5l3.8 5.2M12.9 20.5l-3.8 5.2M11 14.6l-6.2-2"/>',
  gym: '<path d="M4 27V13q12-10 24 0v14z"/><path d="M12 27v-8h8v8M16 19v8M4 13h24"/>',
  door: '<path d="M7 28V4h18v24M4 28h24"/><path d="M20 16v2"/>',
  eraser: '<path d="M12 26 5 19 18 6l9 9-11 11z"/><path d="M11.5 12.5l9 9M12 26h15"/>',
  notebook: '<rect x="8" y="4" width="18" height="24" rx="2"/><path d="M5 9h5M5 16h5M5 23h5M14 11h8M14 16h8"/>',
  scissors: '<circle cx="9" cy="24" r="4"/><circle cx="23" cy="24" r="4"/><path d="M11 20.5 22 4M21 20.5 10 4"/>',
  glue: '<path d="M11 13h10v13a2 2 0 0 1-2 2h-6a2 2 0 0 1-2-2zM13 13V8h6v5M13 8q3-5 6 0M11 18h10"/>',
  bag: '<path d="M7 28V14a9 9 0 0 1 18 0v14z"/><path d="M12 6a4 4 0 0 1 8 0M11 19h10v9M16 19v3"/>',
  shoes: '<path d="M4 23V11h7c0 4 4 5 8 6 5 1 9 2 9 6z"/><path d="M4 27h24M11 11l3-1M13.5 15l3-2.5"/>',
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
  if (Object.hasOwn(PICS, name)) svg.innerHTML = PICS[name];
  const palette: Record<string, string> = {
    happy: '#ffd569', okay: '#a0e0b7', angry: '#ff9c80', scared: '#d3baf5', sad: '#a1d6fa',
    worried: '#ffd29a', sleepy: '#c8c2ef', sick: '#bddbaf', nurse: '#fff5df', bag: '#ffd774',
    pencil: '#ffda78', eraser: '#f8a5a3', chat: '#94dfbf', star: '#ffcc62', book: '#9cd4f3',
    hand: '#ffce98', bowl: '#8dd8c8', cup: '#96dafa', ball: '#fff8df', glue: '#ffc5a2',
    gym: '#aed9fa', notebook: '#a6debc', shoes: '#ffb68a', seat: '#ffd383', umbrella: '#92d9ed',
  };
  svg.setAttribute('stroke-width', '1.85');
  svg.setAttribute('stroke', '#563f38');
  const shape = svg.firstElementChild;
  if (shape && Object.hasOwn(palette, name)) shape.setAttribute('fill', palette[name]);
  if (name === 'nurse') svg.lastElementChild?.setAttribute('stroke', '#c83945');
  if (name === 'happy') svg.lastElementChild?.setAttribute('fill', '#ff9984');
  if (name === 'scissors' || name === 'toilet' || name === 'line' || name === 'group') {
    svg.querySelectorAll('circle').forEach((el,i) => el.setAttribute('fill', ['#89d4f6','#ffad86','#ffd569'][i % 3]));
  }
  if (name === 'check' || name === 'redo') svg.setAttribute('stroke', '#126751');
  return svg;
}

// 직접 만드는 카드에서 고를 수 있는 그림
export const PIC_NAMES = ['star', 'happy', 'sad', 'okay', 'question', 'hand', 'chat', 'check', 'book', 'pencil', 'notebook', 'scissors', 'glue', 'bag', 'shoes', 'umbrella', 'cup', 'bowl', 'toilet', 'nurse', 'school', 'home', 'ball', 'gym', 'group', 'line', 'broom', 'timer', 'speaker', 'mute', 'sun', 'globe'];
