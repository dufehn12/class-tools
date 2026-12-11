// 캐릭터 10종: 선생님이 준 그림에서 잘라 낸 PNG(public/mascots/<id>.png). 소품만 위에 겹쳐 그린다.
// viewBox 0 0 160 150. 소품은 오른쪽(x 110~158)에 놓인다.

export type Expr = 'happy' | 'sleep' | 'peek' | 'surprised' | 'cry';
export type Prop = 'pencil' | 'cup' | 'spoon' | 'wave' | 'zzz';

const INK = '#4a3b36';
const STROKE = `stroke="${INK}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"`;

export const MASCOTS = [
  { id: 'nagano', name: '농담곰' },
  { id: 'opanchu', name: '오판츄우사기' },
  { id: 'npochamu', name: '음포챠무' },
  { id: 'cinnamoroll', name: '시나모롤' },
  { id: 'shirokuma', name: '시로쿠마' },
  { id: 'mofusand', name: '모프샌드' },
  { id: 'usamaru', name: '우사마루' },
  { id: 'piske', name: '피스케 & 우사기' },
  { id: 'cogimyun', name: '코기뮨' },
  { id: 'mangom', name: '망그러진 곰' },
];

const PROPS: Record<Prop, string> = {
  pencil: `<g ${STROKE} filter="url(#ct-wobble-sm)"><path d="M120 104l26-34 8 6-26 34-11 4z" fill="#ffd19a"/><path d="M146 70l8 6" fill="none"/></g><path d="M117 114l3-6 5 4z" fill="${INK}"/>`,
  cup: `<g ${STROKE} filter="url(#ct-wobble-sm)"><path d="M116 100h26v13a10 10 0 0 1-10 10h-6a10 10 0 0 1-10-10z" fill="#fff"/><path d="M142 104h4a5 5 0 0 1 0 10h-4" fill="none"/></g>
    <path d="M124 92c-2-4 2-6 0-10M133 92c-2-4 2-6 0-10" fill="none" stroke="#5aa9e6" stroke-width="3" stroke-linecap="round"/>`,
  spoon: `<g ${STROKE} filter="url(#ct-wobble-sm)"><path d="M141 68c7 0 9 9 4 14-3 3-9 3-10-2-1-6 1-12 6-12z" fill="#fff"/><path d="M137 82l-13 32" fill="none" stroke-width="5"/></g>`,
  wave: `<path d="M138 60c6 2 10 6 12 12M142 50c8 3 13 9 15 17" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
    <path d="M124 42c-3-5-11-2-8 4l8 8 8-8c3-6-5-9-8-4z" fill="#f28fa8" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>`,
  zzz: `<g fill="${INK}" font-weight="800" font-family="inherit"><text x="122" y="40" font-size="26">Z</text><text x="142" y="22" font-size="18">z</text><text x="152" y="10" font-size="12">z</text></g>`,
};

export interface MascotOpts {
  expr?: Expr; // shortcut: 그림 파일이라 표정은 못 바꿈. 표정 그림이 생기면 그때 반영
  prop?: Prop | null;
  faces?: { expr: Expr; show: string }[];
  props?: { prop: Prop; show: string }[];
  cls?: string;
  attrs?: string; // 다른 SVG 안에 넣을 때 x·y·width·height
}

export function mascotSvg(id: string, o: MascotOpts = {}): string {
  const m = MASCOTS.find(x => x.id === id) ?? MASCOTS[0];
  const props = o.props ?? (o.prop ? [{ prop: o.prop, show: '' }] : []);
  const wrap = (show: string, inner: string) => (show ? `<g data-show="${show}">${inner}</g>` : inner);
  return `<svg ${o.attrs ?? ''} class="${o.cls ?? 'mascot'}" viewBox="0 0 160 150" role="img" aria-label="${m.name}" data-mascot="${m.id}">
  <image href="${import.meta.env.BASE_URL}mascots/${m.id}.png" x="0" y="0" width="160" height="150" preserveAspectRatio="xMidYMid meet"/>
  ${props.map(p => wrap(p.show, PROPS[p.prop])).join('')}
</svg>`;
}

const dayNumber = (d: Date) => Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86400000);

// 'daily'면 날마다 다른 친구, 아니면 고른 친구
export function mascotFor(setting: string, date: Date): string {
  if (setting !== 'daily' && MASCOTS.some(m => m.id === setting)) return setting;
  return MASCOTS[((dayNumber(date) % MASCOTS.length) + MASCOTS.length) % MASCOTS.length].id;
}

export { dayNumber };
