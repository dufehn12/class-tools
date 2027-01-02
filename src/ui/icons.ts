// 같은 굵기의 선으로 직접 그린 아이콘. 색은 currentColor를 따른다.
const LINE: Record<string, string> = {
  download: '<path d="M16 4v15M9 13l7 7 7-7M5 20v5a3 3 0 0 0 3 3h16a3 3 0 0 0 3-3v-5"/>',
  noise: '<path d="M6 13v6h5l7 6V7l-7 6z"/><path d="M23 12c2 2 2 6 0 8M26 9c4 4 4 10 0 14"/>',
  cup: '<path d="M6 13h17v7a6 6 0 0 1-6 6h-5a6 6 0 0 1-6-6z"/><path d="M23 15h2a3 3 0 0 1 0 6h-2M11 5c-1 2 1 3 0 5M16 5c-1 2 1 3 0 5"/>',
  gear: '<circle cx="16" cy="16" r="4"/><path d="M16 4v4M16 24v4M4 16h4M24 16h4M7.5 7.5l2.8 2.8M21.7 21.7l2.8 2.8M7.5 24.5l2.8-2.8M21.7 10.3l2.8-2.8"/>',
  calendar: '<rect x="5" y="7" width="22" height="20" rx="4"/><path d="M5 13h22M11 4v6M21 4v6"/>',
  bowl: '<path d="M4 15h24c0 7-5 12-12 12S4 22 4 15z"/><path d="M10 11c2-3 10-3 12 0"/>',
  chat: '<path d="M5 8c0-2 2-4 4-4h14c2 0 4 2 4 4v10c0 2-2 4-4 4H14l-6 5v-5H9c-2 0-4-2-4-4z"/>',
  home: '<path d="M5 15 16 6l11 9"/><path d="M8 13v13h16V13"/><path d="M13 26v-7h6v7"/>',
  pencil: '<path d="M6 26l2-7L21 6l5 5L13 24z"/><path d="M18 9l5 5"/>',
  close: '<path d="M8 8l16 16M24 8 8 24"/>',
  fold: '<path d="M7 20l9-9 9 9"/>',
  plus: '<path d="M16 7v18M7 16h18"/>',
  check: '<path d="M6 17l6 6L26 9"/>',
  mic: '<rect x="12" y="4" width="8" height="15" rx="4"/><path d="M7 15a9 9 0 0 0 18 0M16 24v4M11 28h10"/>',
  book: '<path d="M16 9c-3-3-8-3-11-2v17c3-1 8-1 11 2 3-3 8-3 11-2V7c-3-1-8-1-11 2z"/><path d="M16 9v17"/>',
  clock: '<circle cx="16" cy="16" r="12"/><path d="M16 9v7l5 3"/>',
  dictate: '<path d="M8 4h16v24H8zM8 11h16M8 18h16M8 25h16"/><path d="M12 7.5h.01M12 14.5h8M12 21.5h5"/>',
  hangul: '<rect x="4" y="4" width="24" height="24" rx="5"/><path d="M11 11h10c0 5-2 8-6 11"/>',
  bingo: '<rect x="4" y="4" width="24" height="24" rx="4"/><path d="M12 4v24M20 4v24M4 12h24M4 20h24M8 8h.01M16 16h.01M24 24h.01"/>',
  numbers: '<path d="M8 11l3-2v14M17 12c1-4 7-4 7 0 0 3-7 6-7 11h7"/>',
  qr: '<rect x="5" y="5" width="8" height="8" rx="1"/><rect x="19" y="5" width="8" height="8" rx="1"/><rect x="5" y="19" width="8" height="8" rx="1"/><path d="M19 19h3v3M27 19v3M19 27h3M27 27h-.01"/>',
  search: '<circle cx="14" cy="14" r="8"/><path d="M20 20l7 7"/>',
  timer: '<circle cx="16" cy="18" r="10"/><path d="M16 18v-6M12 4h8M16 4v4M24 9l2 2"/>',
  dice: '<rect x="5" y="5" width="22" height="22" rx="5"/><path d="M11 11h.01M21 11h.01M16 16h.01M11 21h.01M21 21h.01"/>',
  group: '<circle cx="11" cy="11" r="4"/><circle cx="22" cy="12" r="3"/><path d="M3 26c0-5 3-8 8-8s8 3 8 8M21 18c5 0 8 3 8 7"/>',
  seat: '<rect x="4" y="5" width="24" height="4" rx="1.5"/><rect x="5" y="14" width="9" height="5" rx="1.5"/><rect x="18" y="14" width="9" height="5" rx="1.5"/><rect x="5" y="23" width="9" height="5" rx="1.5"/><rect x="18" y="23" width="9" height="5" rx="1.5"/>',
  ladder: '<path d="M8 4v24M16 4v24M24 4v24M8 10h8M16 15h8M8 20h8M16 25h8"/>',
  star: '<path d="M16 4l3.7 7.6 8.3 1.2-6 5.9 1.4 8.3-7.4-3.9L8.6 27l1.4-8.3-6-5.9 8.3-1.2z"/>',
  hand: '<path d="M10 17V8a2 2 0 0 1 4 0v7M14 14V6a2 2 0 0 1 4 0v8M18 14V8a2 2 0 0 1 4 0v11c0 5-3 9-8 9-4 0-6-2-8-6l-2-4c-1-2 2-4 4-2l2 3"/>',
  light: '<rect x="10" y="3" width="12" height="26" rx="6"/><circle cx="16" cy="9" r="2.4"/><circle cx="16" cy="16" r="2.4"/><circle cx="16" cy="23" r="2.4"/>',
  globe: '<circle cx="16" cy="16" r="12"/><path d="M4 16h24M16 4c5 4 5 20 0 24M16 4c-5 4-5 20 0 24"/>',
  broom: '<path d="M25 5 16 15M11 13l8 7M11 13c-2 5-4 7-7 8l9 7c3-2 5-4 6-8M9 23l3-3"/>',
  board: '<rect x="4" y="5" width="24" height="17" rx="2"/><path d="M9 16c3-6 5 3 8-2s4 0 6-1M10 22l-3 6M22 22l3 6"/>',
  grid: '<rect x="5" y="5" width="9" height="9" rx="2"/><rect x="18" y="5" width="9" height="9" rx="2"/><rect x="5" y="18" width="9" height="9" rx="2"/><rect x="18" y="18" width="9" height="9" rx="2"/>',
  full: '<path d="M5 12V5h7M20 5h7v7M27 20v7h-7M12 27H5v-7"/>',
  undo: '<path d="M11 6 5 12l6 6"/><path d="M5 12h14a7 7 0 0 1 0 14h-6"/>',
  redo: '<path d="M21 6l6 6-6 6"/><path d="M27 12H13a7 7 0 0 0 0 14h6"/>',
  trash: '<path d="M5 9h22M12 9V5h8v4M8 9l1 18h14l1-18M13 14v8M19 14v8"/>',
  play: '<path d="M10 6l16 10-16 10z"/>',
  pause: '<path d="M11 6v20M21 6v20"/>',
  minus: '<path d="M7 16h18"/>',
  lock: '<rect x="7" y="14" width="18" height="13" rx="3"/><path d="M11 14v-4a5 5 0 0 1 10 0v4"/>',
  speaker: '<path d="M5 13v6h5l7 6V7l-7 6z"/><path d="M22 12c2 2 2 6 0 8"/>',
  mute: '<path d="M5 13v6h5l7 6V7l-7 6z"/><path d="M22 13l6 6M28 13l-6 6"/>',
  print: '<path d="M9 12V4h14v8M9 23H5V12h22v11h-4"/><rect x="9" y="19" width="14" height="9"/>',
  sun: '<circle cx="16" cy="16" r="5.5"/><path d="M16 4v3M16 25v3M4 16h3M25 16h3M7.5 7.5l2.1 2.1M22.4 22.4l2.1 2.1M7.5 24.5l2.1-2.1M22.4 9.6l2.1-2.1"/>',
  question: '<circle cx="16" cy="16" r="12"/><path d="M12.5 12.5c0-5 7-5 7 0 0 3-3.5 3-3.5 6M16 22.5h.01"/>',
  list: '<path d="M4 8l2 2 4-4M4 17l2 2 4-4M4 26l2 2 4-4M15 8h13M15 17h13M15 26h13"/>',
  umbrella: '<path d="M4 16a12 12 0 0 1 24 0zM16 4v-1M16 16v9a3 3 0 0 0 6 0"/>',
  school: '<path d="M4 27h24M7 27V14l9-6 9 6v13"/><path d="M13 27v-6h6v6M16 8V4l4 1.5L16 7"/>',
};

export type IconName = keyof typeof LINE;

export function icon(name: string, cls = 'icon'): string {
  return `<svg class="${cls}" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${LINE[name] ?? ''}</svg>`;
}

export function iconEl(name: string, cls = 'icon'): SVGSVGElement {
  const t = document.createElement('template');
  t.innerHTML = icon(name, cls);
  return t.content.firstElementChild as SVGSVGElement;
}

// 날씨 그림 (색이 있는 작은 그림)
export type WeatherKind = 'sun' | 'partly' | 'cloud' | 'fog' | 'rain' | 'snow' | 'storm';
const INK = 'stroke="#4a3b36" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"';
const CLOUD = (fill: string) => `<path d="M14 38c-5 0-8-3-8-7s3-7 7-7c1-6 6-9 11-9 6 0 10 4 11 9 5 0 8 3 8 7s-3 7-8 7z" fill="${fill}" ${INK}/>`;
const SUN = (cx: number, cy: number, r: number) =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#ffd66b" ${INK}/><path d="M${cx} ${cy - r - 7}v4M${cx} ${cy + r + 3}v4M${cx - r - 7} ${cy}h4M${cx + r + 3} ${cy}h4M${cx - r - 4} ${cy - r - 4}l3 3M${cx + r + 1} ${cy + r + 1}l3 3M${cx - r - 4} ${cy + r + 4}l3-3M${cx + r + 1} ${cy - r - 1}l3-3" fill="none" ${INK}/>`;
const WEATHER: Record<WeatherKind, string> = {
  sun: SUN(24, 24, 9),
  partly: `${SUN(18, 17, 7)}<g transform="translate(6 6) scale(.85)">${CLOUD('#fff')}</g>`,
  cloud: CLOUD('#fff'),
  fog: `${CLOUD('#eef2f5')}<path d="M8 42h20M16 46h22" fill="none" ${INK}/>`,
  rain: `${CLOUD('#fff')}<path d="M16 42l-2 4M25 42l-2 4M34 42l-2 4" fill="none" stroke="#3b8fd0" stroke-width="2.6" stroke-linecap="round"/>`,
  snow: `${CLOUD('#fff')}<g fill="#9fd3f5" stroke="#4a3b36" stroke-width="1.6"><circle cx="15" cy="44" r="2.4"/><circle cx="25" cy="45" r="2.4"/><circle cx="35" cy="44" r="2.4"/></g>`,
  storm: `${CLOUD('#e4e7ec')}<path d="M25 38l-4 6h5l-3 5" fill="none" stroke="#e8a317" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>`,
};
export const weatherIcon = (kind: WeatherKind, cls = 'wx-icon') =>
  `<svg class="${cls}" viewBox="0 0 48 50" aria-hidden="true" filter="url(#ct-wobble-sm)">${WEATHER[kind]}</svg>`;

// 미세먼지 얼굴 (0 좋음 ~ 3 매우 나쁨)
const FACE_FILL = ['#5aa9e6', '#63bf7d', '#f3a24b', '#e46060'];
const FACE_MOUTH = ['M11 19q5 5 10 0', 'M11 20h10', 'M11 22q5-4 10 0', 'M11 23q5-6 10 0'];
export function dustFace(grade: number, cls = 'dust-face'): string {
  const g = Math.max(0, Math.min(3, grade));
  const brows = g === 3 ? '<path d="M9 10l5 2M23 10l-5 2" stroke="#4a3b36" stroke-width="2" stroke-linecap="round"/>' : '';
  return `<svg class="${cls}" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="12.5" fill="${FACE_FILL[g]}" stroke="#4a3b36" stroke-width="2"/>${brows}<circle cx="12" cy="14" r="1.7" fill="#4a3b36"/><circle cx="20" cy="14" r="1.7" fill="#4a3b36"/><path d="${FACE_MOUTH[g]}" fill="none" stroke="#4a3b36" stroke-width="2" stroke-linecap="round"/></svg>`;
}

// 손그림 선을 만드는 필터. 문서에 한 번만 넣는다.
// 변위는 픽셀 단위로만 움직여 선이 계단처럼 끊긴다 → 살짝 번지게 한 뒤 투명도를 되살려 잇는다.
// ct-wobble·ct-wobble-btn은 단색 선에만, 색이 있는 그림에는 번짐이 없는 ct-wobble-sm을 쓴다.
export function installFilters(doc: Document = document): void {
  if (doc.getElementById('ct-filters')) return;
  const holder = doc.createElement('div');
  holder.innerHTML = `<svg id="ct-filters" width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">
    <filter id="ct-wobble" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="1" seed="3"/><feDisplacementMap in="SourceGraphic" scale="6" xChannelSelector="R" yChannelSelector="G"/><feGaussianBlur stdDeviation="1"/><feComponentTransfer><feFuncA type="linear" slope="2.4" intercept="-0.45"/></feComponentTransfer></filter>
    <filter id="ct-wobble-btn" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="1" seed="4"/><feDisplacementMap in="SourceGraphic" scale="4" xChannelSelector="R" yChannelSelector="G"/><feGaussianBlur stdDeviation="1"/><feComponentTransfer><feFuncA type="linear" slope="2.8" intercept="-0.4"/></feComponentTransfer></filter>
    <filter id="ct-wobble-sm"><feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="2.2"/></filter>
  </svg>`;
  doc.body.prepend(holder.firstElementChild!);
}
