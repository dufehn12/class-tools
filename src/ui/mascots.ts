// 우리 사이트만의 손그림 캐릭터 6종. 몸(캐릭터마다) + 얼굴 표정(공통) + 소품(공통)을 겹쳐 그린다.
// viewBox 0 0 160 150. 소품은 오른쪽(x 110~158)에 놓인다.

export type Expr = 'happy' | 'sleep' | 'peek' | 'surprised' | 'cry';
export type Prop = 'pencil' | 'cup' | 'spoon' | 'wave' | 'zzz';

interface Face { ex: [number, number]; ey: number; my: number; mx?: number; eyeFill?: string; beak?: boolean; lidColor?: string; blushY?: number }
interface Body { id: string; name: string; back?: string; body: string; front?: string; face: Face }

const INK = '#4a3b36';
const STROKE = `stroke="${INK}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"`;

const BODIES: Body[] = [
  {
    id: 'chick', name: '삐약이',
    body: `<path d="M30 92C26 56 50 30 80 30s56 24 52 62c-3 28-24 40-52 40S33 120 30 92z" fill="#fff3bd"/>
      <path d="M76 31c-3-9 2-15 7-12M83 31c2-7 8-9 10-5" fill="none"/>
      <path d="M33 92c-10 2-14 10-10 15" fill="#fff3bd"/>
      <path d="M66 131v8M94 131v8M60 139h12M88 139h12" fill="none"/>`,
    front: `<path d="M75 91l6 6 6-6z" fill="#f3a24b" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>`,
    face: { ex: [66, 96], ey: 80, my: 92, beak: true },
  },
  {
    id: 'penguin', name: '펭이',
    body: `<path d="M30 92c-10 6-12 16-6 20M130 92c10 6 12 16 6 20" fill="#b8c8de"/>
      <path d="M28 96C26 58 50 30 80 30s54 28 52 66c-2 26-22 38-52 38S30 122 28 96z" fill="#b8c8de"/>
      <path d="M50 98c0-22 13-36 30-36s30 14 30 36c0 18-12 28-30 28S50 116 50 98z" fill="#fff"/>
      <path d="M60 130c-6 4-6 9 2 9h10c3 0 3-6-2-8M100 130c6 4 6 9-2 9H88c-3 0-3-6 2-8" fill="#f3a24b"/>`,
    front: `<path d="M74 89h12l-6 6z" fill="#f3a24b" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>`,
    face: { ex: [68, 92], ey: 81, my: 93, beak: true },
  },
  {
    id: 'frog', name: '개굴이',
    body: `<path d="M24 100c0-30 24-46 56-46s56 16 56 46c0 22-24 32-56 32s-56-10-56-32z" fill="#bfe5a8"/>
      <circle cx="58" cy="58" r="16" fill="#bfe5a8"/><circle cx="102" cy="58" r="16" fill="#bfe5a8"/>
      <circle cx="58" cy="58" r="9.5" fill="#fff" stroke-width="2.4"/><circle cx="102" cy="58" r="9.5" fill="#fff" stroke-width="2.4"/>
      <ellipse cx="80" cy="110" rx="30" ry="15" fill="#e6f6da" stroke-width="2.4"/>
      <path d="M44 130c-7 2-9 7-4 9h12M116 130c7 2 9 7 4 9h-12" fill="none"/>`,
    face: { ex: [58, 102], ey: 58, my: 86, mx: 80, blushY: 84 },
  },
  {
    id: 'squirrel', name: '다람이',
    back: `<path d="M46 116C8 114 2 70 22 48c14-15 38-9 39 8-14-1-22 9-18 23 4 14 7 25 3 37z" fill="#d9a273"/>`,
    body: `<path d="M48 54 43 30 63 43zM116 54l5-24-20 13z" fill="#ecc39b"/>
      <path d="M36 96c-2-34 20-56 46-56s46 22 44 56c-2 24-20 34-44 34S38 120 36 96z" fill="#ecc39b"/>
      <ellipse cx="82" cy="106" rx="24" ry="19" fill="#fff3e4" stroke-width="2.4"/>
      <path d="M68 131v7M96 131v7" fill="none"/>`,
    front: `<ellipse cx="82" cy="88" rx="3.4" ry="2.6" fill="${INK}"/>`,
    face: { ex: [68, 96], ey: 79, my: 94, mx: 82 },
  },
  {
    id: 'panda', name: '판다',
    back: `<circle cx="48" cy="46" r="13" fill="#5b4c47"/><circle cx="112" cy="46" r="13" fill="#5b4c47"/>`,
    body: `<path d="M28 96c-2-36 22-60 52-60s54 24 52 60c-2 24-22 36-52 36S30 120 28 96z" fill="#fff"/>
      <ellipse cx="64" cy="82" rx="11" ry="13" fill="#5b4c47" transform="rotate(-20 64 82)" stroke-width="2"/>
      <ellipse cx="96" cy="82" rx="11" ry="13" fill="#5b4c47" transform="rotate(20 96 82)" stroke-width="2"/>
      <path d="M34 104c-9 4-9 14 0 16M126 104c9 4 9 14 0 16" fill="#5b4c47"/>
      <ellipse cx="64" cy="134" rx="10" ry="6" fill="#5b4c47"/><ellipse cx="96" cy="134" rx="10" ry="6" fill="#5b4c47"/>`,
    front: `<ellipse cx="80" cy="93" rx="4" ry="3" fill="${INK}"/>`,
    face: { ex: [65, 95], ey: 82, my: 100, eyeFill: '#fff', lidColor: '#fff' },
  },
  {
    id: 'whale', name: '퐁당이',
    back: `<path d="M126 74c6-14 18-20 27-16-4 6-6 12-4 18-7-2-15 0-23-2z" fill="#bfe0f5"/>`,
    body: `<path d="M16 98c0-32 28-56 62-56 30 0 52 18 56 40 2 10 0 22-8 30-10 12-28 18-48 18-36 0-62-10-62-32z" fill="#bfe0f5"/>
      <path d="M24 112c18 14 44 18 64 16 18-2 30-8 38-16-32 8-70 8-102 0z" fill="#e8f5fd" stroke-width="2.4"/>
      <path d="M68 40c-2-8-8-12-12-10M74 37V26M80 40c2-8 8-12 12-10" fill="none" stroke="#5aa9e6"/>`,
    face: { ex: [58, 88], ey: 84, my: 96, mx: 73 },
  },
];

export const MASCOTS = BODIES.map(b => ({ id: b.id, name: b.name }));

function eyes(f: Face, expr: Expr): string {
  const [a, b] = f.ex, y = f.ey;
  const fill = f.eyeFill ?? INK;
  const lid = f.lidColor ?? INK;
  const dot = (x: number, r: number) => fill === INK
    ? `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}"/><circle cx="${x + 1.5}" cy="${y - 1.6}" r="${r * 0.3}" fill="#fff"/>`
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
