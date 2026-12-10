// 손그림 캐릭터 10종(선생님 개인 교실용). 몸(캐릭터마다) + 얼굴 표정(공통) + 소품(공통)을 겹쳐 그린다.
// viewBox 0 0 160 150. 소품은 오른쪽(x 110~158)에 놓인다.

export type Expr = 'happy' | 'sleep' | 'peek' | 'surprised' | 'cry';
export type Prop = 'pencil' | 'cup' | 'spoon' | 'wave' | 'zzz';

interface Face { ex: [number, number]; ey: number; my: number; mx?: number; eyeFill?: string; eyeColor?: string; beak?: boolean; lidColor?: string; blushY?: number }
interface Body { id: string; name: string; back?: string; body: string; front?: string; face: Face }

const INK = '#4a3b36';
const STROKE = `stroke="${INK}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"`;
const LINE = (w = 2.6) => `stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;

// 네잎클로버 (x, y = 잎 가운데)
const clover = (x: number, y: number) => `<path d="M${x} ${y + 4}c0 8 2 14 6 20" fill="none" ${LINE(2.4)}/>
  <g fill="#7cc46a" ${LINE(2)}><circle cx="${x - 5}" cy="${y - 4}" r="5"/><circle cx="${x + 5}" cy="${y - 4}" r="5"/><circle cx="${x - 5}" cy="${y + 5}" r="5"/><circle cx="${x + 5}" cy="${y + 5}" r="5"/></g>`;

const PINK = '#f8b4c6', BLUE = '#bfe0f5', WHITE = '#fff';

const BODIES: Body[] = [
  {
    id: 'nagano', name: '농담곰',
    back: `<circle cx="50" cy="48" r="12" fill="${WHITE}"/><circle cx="110" cy="48" r="12" fill="${WHITE}"/>`,
    body: `<path d="M30 98c-2-36 22-60 50-60s52 24 50 60c-2 24-22 36-50 36S32 122 30 98z" fill="${WHITE}"/>
      <path d="M60 134c-4 5 0 8 8 7M100 134c4 5 0 8-8 7" fill="none"/>`,
    front: `<path d="M80 100c4 0 14 16 14 20 0 4-6 5-14 5s-14-1-14-5c0-4 10-20 14-20z" fill="#fff" ${LINE()}/>
      <path d="M72 114h16v11H72z" fill="#3d4a3a" ${LINE(2)}/>
      <path d="M62 110c4 4 6 9 4 14M98 110c-4 4-6 9-4 14" fill="none" ${LINE()}/>`,
    face: { ex: [66, 94], ey: 76, my: 88 },
  },
  {
    id: 'opanchu', name: '오판츄우사기',
    back: `<path d="M60 50c-10-20-8-42 2-44s14 22 10 44z" fill="${PINK}"/><path d="M100 50c10-20 8-42-2-44s-14 22-10 44z" fill="${PINK}"/>`,
    body: `<path d="M58 104c-2 18 4 30 22 30s24-12 22-30z" fill="${PINK}"/>
      <path d="M58 108c-8 2-12 8-10 12M102 108c8 2 12 8 10 12M70 134v6M90 134v6" fill="none"/>
      <circle cx="80" cy="76" r="34" fill="${PINK}"/>`,
    front: `<path d="M57 116h46c0 12-8 18-23 18s-23-6-23-18z" fill="${BLUE}" ${LINE(3)}/>
      <g fill="#8fc4ea" ${LINE(2.4)}><path d="M80 44l-12-7v14zM80 44l12-7v14z"/><circle cx="80" cy="44" r="3.5"/></g>`,
    face: { ex: [68, 92], ey: 76, my: 88 },
  },
  {
    id: 'npochamu', name: '음포챠무',
    back: `<path d="M50 58c-16-6-28 8-22 22 4 9 16 8 20 0z" fill="#cfe6f7"/><path d="M110 58c16-6 28 8 22 22-4 9-16 8-20 0z" fill="#cfe6f7"/>`,
    body: `<path d="M60 104c-4 18 2 30 20 30s24-12 20-30z" fill="${WHITE}"/>
      <path d="M70 134v6M90 134v6" fill="none"/>
      <circle cx="80" cy="76" r="32" fill="${WHITE}"/>`,
    front: `<path d="M66 50c0-10 8-14 14-10 4-8 16-6 16 2 6 0 8 6 4 10-10-6-24-8-34-2z" fill="#ffe08a" ${LINE()}/>
      <g fill="#cfe6f7" ${LINE()}><ellipse cx="74" cy="112" rx="7" ry="6"/><ellipse cx="86" cy="112" rx="7" ry="6"/></g>`,
    face: { ex: [68, 92], ey: 74, my: 86 },
  },
  {
    id: 'cinnamoroll', name: '시나모롤',
    back: `<path d="M56 62C40 54 12 54 6 66c-5 10 12 16 30 12 12-3 20-8 22-14z" fill="${WHITE}"/>
      <path d="M104 62c16-8 44-8 50 4 5 10-12 16-30 12-12-3-20-8-22-14z" fill="${WHITE}"/>
      <path d="M100 118c12-6 22 0 18 10-3 6-12 5-11-1 1-3 5-3 6 0" fill="none"/>`,
    body: `<path d="M60 102c-4 20 2 32 20 32s24-12 20-32z" fill="${WHITE}"/>
      <path d="M70 134v6M90 134v6" fill="none"/>
      <circle cx="80" cy="76" r="30" fill="${WHITE}"/>`,
    face: { ex: [68, 92], ey: 76, my: 87, eyeColor: '#4f9be0' },
  },
  {
    id: 'shirokuma', name: '시로쿠마',
    back: `<circle cx="50" cy="48" r="9" fill="${WHITE}"/><circle cx="104" cy="46" r="9" fill="${WHITE}"/>`,
    body: `<path d="M28 128c-4-40 8-90 50-90s56 50 52 90c-1 6-6 8-12 8H40c-6 0-11-2-12-8z" fill="${WHITE}"/>`,
    front: `<ellipse cx="76" cy="89" rx="3.6" ry="2.8" fill="${INK}"/>
      <g fill="#f7b6c6" ${LINE(2.8)}><path d="M98 116c0-10 10-16 20-16s20 6 20 16c0 12-8 20-20 20s-20-8-20-20z"/><path d="M108 102c2-10 18-10 20 0-6-3-14-3-20 0z"/></g>
      <g fill="#fff"><circle cx="108" cy="114" r="2.4"/><circle cx="122" cy="110" r="2.4"/><circle cx="130" cy="122" r="2.4"/><circle cx="114" cy="126" r="2.4"/></g>
      <path d="M92 112c4 2 7 6 6 10" fill="none" ${LINE()}/>`,
    face: { ex: [62, 90], ey: 80, my: 96, mx: 76 },
  },
  {
    id: 'mofusand', name: '모프샌드',
    back: `<path d="M70 36c4-16 14-24 24-24-2 10-2 18 0 26z" fill="#8fb3d6"/>
      <path d="M120 116c10-10 22-16 34-16-6 8-6 18 0 26-12 0-24-4-34-10z" fill="#8fb3d6"/>`,
    body: `<path d="M28 100c-2-40 22-66 52-66s54 26 52 66c-2 24-22 36-52 36S30 124 28 100z" fill="#8fb3d6"/>
      <ellipse cx="62" cy="134" rx="9" ry="6" fill="#f6d3a0"/><ellipse cx="98" cy="134" rx="9" ry="6" fill="#f6d3a0"/>`,
    front: `<ellipse cx="80" cy="84" rx="30" ry="25" fill="#f6d3a0" ${LINE(2.8)}/>
      <path d="M72 62l2 7M80 60v8M88 62l-2 7" fill="none" stroke="#c98b4e" stroke-width="3" stroke-linecap="round"/>
      <ellipse cx="80" cy="94" rx="12" ry="7" fill="#fff"/>
      <path d="M77 89h6l-3 3z" fill="#f28fa8"/>
      <path d="M54 88h-10M54 94l-9 3M106 88h10M106 94l9 3" fill="none" ${LINE(1.6)}/>`,
    face: { ex: [68, 92], ey: 81, my: 95 },
  },
  {
    id: 'usamaru', name: '우사마루',
    back: `<ellipse cx="62" cy="30" rx="9" ry="22" fill="${WHITE}"/><ellipse cx="98" cy="30" rx="9" ry="22" fill="${WHITE}"/>`,
    body: `<path d="M32 96c-2-32 20-54 48-54s50 22 48 54c-2 26-22 38-48 38S34 122 32 96z" fill="${WHITE}"/>
      <path d="M62 134c-4 5 0 8 8 7M98 134c4 5 0 8-8 7" fill="none"/>`,
    front: `<path d="M98 104c8-2 14 4 12 12-2 8-8 12-12 14-4-2-10-6-12-14-2-8 4-14 12-12z" fill="#f2657a" ${LINE(2.6)}/>
      <path d="M92 104l6 4 6-4-6-5z" fill="#8fd07a" ${LINE(2)}/>
      <g fill="#ffe08a"><circle cx="94" cy="114" r="1.4"/><circle cx="102" cy="114" r="1.4"/><circle cx="98" cy="121" r="1.4"/></g>
      <path d="M82 112c4 2 6 7 4 12" fill="none" ${LINE()}/>`,
    face: { ex: [64, 96], ey: 80, my: 92 },
  },
  {
    id: 'piske', name: '피스케 & 우사기',
    back: `<path d="M50 50c-8-18-6-38 2-40s12 20 8 40z" fill="#f6a9c0"/><path d="M76 50c4-18 12-36 18-32s0 22-8 36z" fill="#f6a9c0"/>`,
    body: `<path d="M24 100c-2-32 16-54 42-54s42 22 40 54c-2 24-18 36-40 36S26 122 24 100z" fill="#f6a9c0"/>
      <ellipse cx="64" cy="114" rx="14" ry="12" fill="#fff" stroke-width="2.4"/>
      <path d="M52 136v4M76 136v4" fill="none"/>`,
    front: `<g transform="translate(-14 2)"><path d="M104 122c-2-14 6-24 18-24s20 10 18 24c-1 10-8 14-18 14s-17-4-18-14z" fill="#fff" ${LINE(3)}/>
      <path d="M118 140v-4M126 140v-4" fill="none" ${LINE(3)}/>
      <path d="M119 113l7-2-1 6z" fill="#ffc14d" ${LINE(2)}/>
      <circle cx="114" cy="110" r="2.4" fill="${INK}"/><circle cx="131" cy="110" r="2.4" fill="${INK}"/></g>`,
    face: { ex: [52, 78], ey: 78, my: 90, mx: 65 },
  },
  {
    id: 'cogimyun', name: '코기뮨',
    back: `<path d="M34 62c-10-4-20 4-18 14-8 4-6 16 4 16 4 8 16 6 18-2z" fill="${WHITE}"/>
      <path d="M126 62c10-4 20 4 18 14 8 4 6 16-4 16-4 8-16 6-18-2z" fill="${WHITE}"/>`,
    body: `<path d="M70 124v14M90 124v14" fill="none"/>
      <path d="M40 90c-6-10 0-22 10-22 0-12 12-20 22-14 6-8 20-8 26 0 10-6 22 2 22 14 10 0 16 12 10 22 6 10 0 22-10 22 0 12-12 18-22 14-6 8-20 8-26 0-10 4-22-2-22-14-10 0-16-12-10-22z" fill="${WHITE}"/>`,
    front: `<g fill="#f7a6b8" ${LINE(2.2)}><path d="M28 64l-9-6v12zM28 64l9-6v12z"/><path d="M132 64l-9-6v12zM132 64l9-6v12z"/></g>
      ${clover(92, 104)}`,
    face: { ex: [66, 94], ey: 82, my: 94 },
  },
  {
    id: 'mangom', name: '망그러진 곰',
    back: `<circle cx="52" cy="46" r="11" fill="${WHITE}"/><circle cx="108" cy="46" r="11" fill="${WHITE}"/>`,
    body: `<path d="M34 92c-2-30 18-52 46-52s48 22 46 52c-2 18-12 24-18 26 2 8-2 16-10 16H62c-8 0-12-8-10-16-6-2-16-8-18-26z" fill="${WHITE}"/>`,
    front: `${clover(40, 96)}
      <ellipse cx="46" cy="114" rx="7" ry="6" fill="#fff" ${LINE()}/>`,
    face: { ex: [68, 92], ey: 78, my: 91 },
  },
];

export const MASCOTS = BODIES.map(b => ({ id: b.id, name: b.name }));

function eyes(f: Face, expr: Expr): string {
  const [a, b] = f.ex, y = f.ey;
  const fill = f.eyeFill ?? INK;
  const lid = f.lidColor ?? INK;
  const dot = (x: number, r: number) => fill === INK
    ? `<circle cx="${x}" cy="${y}" r="${r}" fill="${f.eyeColor ?? INK}"/><circle cx="${x + 1.5}" cy="${y - 1.6}" r="${r * 0.3}" fill="#fff"/>`
    : `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${x + 0.8}" cy="${y + 0.4}" r="${r * 0.55}" fill="${INK}"/>`;
  const shut = (x: number) => `<path d="M${x - 6} ${y}q6 5 12 0" fill="none" stroke="${lid}" stroke-width="3" stroke-linecap="round"/>`;
  switch (expr) {
    case 'sleep': return shut(a) + shut(b);
    case 'peek': return shut(a) + dot(b, 4.2);
    case 'surprised': return dot(a, 6.2) + dot(b, 6.2);
    case 'cry': return `<path d="M${a - 6} ${y - 5}l8 5-8 5M${b + 6} ${y - 5}l-8 5 8 5" fill="none" stroke="${lid}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`
      + `<path d="M${a - 4} ${y + 9}c-3 5-3 8 0 9 3-1 3-4 0-9zM${b + 4} ${y + 9}c-3 5-3 8 0 9 3-1 3-4 0-9z" fill="#8fd0f5" stroke="${INK}" stroke-width="1.6"/>`;
    default: return dot(a, 4.6) + dot(b, 4.6);
  }
}

function mouth(f: Face, expr: Expr): string {
  if (f.beak) return '';
  const x = f.mx ?? (f.ex[0] + f.ex[1]) / 2, y = f.my;
  const s = `fill="none" stroke="${INK}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"`;
  switch (expr) {
    case 'sleep': return `<ellipse cx="${x}" cy="${y}" rx="2.6" ry="2" fill="${INK}"/>`;
    case 'surprised': return `<ellipse cx="${x}" cy="${y + 1}" rx="4" ry="5" fill="#f7a6b8" stroke="${INK}" stroke-width="2.4"/>`;
    case 'cry': return `<path d="M${x - 8} ${y + 2}q4-4 8 0q4 4 8 0" ${s}/>`;
    case 'peek': return `<path d="M${x - 4} ${y}h8" ${s}/>`;
    default: return `<path d="M${x - 7} ${y - 1}q3.5 5 7 0q3.5 5 7 0" ${s}/>`;
  }
}

function face(f: Face, expr: Expr): string {
  const [a, b] = f.ex, by = f.blushY ?? f.ey + 12;
  const blush = `<ellipse cx="${a - 11}" cy="${by}" rx="7.5" ry="4.2" fill="#f7a6b8" opacity=".85"/><ellipse cx="${b + 11}" cy="${by}" rx="7.5" ry="4.2" fill="#f7a6b8" opacity=".85"/>`;
  return blush + eyes(f, expr) + mouth(f, expr);
}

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
  expr?: Expr;
  prop?: Prop | null;
  faces?: { expr: Expr; show: string }[]; // 소음 화면처럼 단계마다 다른 표정 (data-show)
  props?: { prop: Prop; show: string }[];
  cls?: string;
  attrs?: string; // 다른 SVG 안에 넣을 때 x·y·width·height
}

export function mascotSvg(id: string, o: MascotOpts = {}): string {
  const b = BODIES.find(x => x.id === id) ?? BODIES[0];
  const faces = o.faces ?? [{ expr: o.expr ?? 'happy', show: '' }];
  const props = o.props ?? (o.prop ? [{ prop: o.prop, show: '' }] : []);
  const wrap = (show: string, inner: string) => (show ? `<g data-show="${show}">${inner}</g>` : inner);
  return `<svg ${o.attrs ?? ''} class="${o.cls ?? 'mascot'}" viewBox="0 0 160 150" role="img" aria-label="${b.name}" data-mascot="${b.id}">
  <g ${STROKE} filter="url(#ct-wobble-sm)">${b.back ?? ''}${b.body}</g>
  ${b.front ?? ''}
  ${faces.map(f => wrap(f.show, face(b.face, f.expr))).join('')}
  ${props.map(p => wrap(p.show, PROPS[p.prop])).join('')}
</svg>`;
}

const dayNumber = (d: Date) => Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86400000);

// 'daily'면 날마다 다른 친구, 아니면 고른 친구
export function mascotFor(setting: string, date: Date): string {
  if (setting !== 'daily' && BODIES.some(b => b.id === setting)) return setting;
  return BODIES[((dayNumber(date) % BODIES.length) + BODIES.length) % BODIES.length].id;
}

export { dayNumber };
