// 캐릭터 10종: 선생님이 준 그림에서 잘라 낸 PNG(public/mascots/<id>.png). 코드로 그린 소품은 겹치지 않는다(그림과 겉돈다).

export type Expr = 'happy' | 'sleep' | 'peek' | 'surprised' | 'cry';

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

export interface MascotOpts {
  expr?: Expr; // shortcut: 그림 파일이라 표정은 못 바꿈. 표정 그림이 생기면 그때 반영
  cls?: string;
  attrs?: string; // 다른 SVG 안에 넣을 때 x·y·width·height
}

export function mascotSvg(id: string, o: MascotOpts = {}): string {
  const m = MASCOTS.find(x => x.id === id) ?? MASCOTS[0];
  return `<svg ${o.attrs ?? ''} class="${o.cls ?? 'mascot'}" viewBox="0 0 160 150" role="img" aria-label="${m.name}" data-mascot="${m.id}">
  <ellipse class="mascot-shade" cx="80" cy="145" rx="42" ry="5"/>
  <image href="${import.meta.env.BASE_URL}mascots/${m.id}.png" x="0" y="0" width="160" height="150" preserveAspectRatio="xMidYMax meet"/>
</svg>`;
}

const dayNumber = (d: Date) => Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86400000);

// 'daily'면 날마다 다른 친구, 아니면 고른 친구
export function mascotFor(setting: string, date: Date): string {
  if (setting !== 'daily' && MASCOTS.some(m => m.id === setting)) return setting;
  return MASCOTS[((dayNumber(date) % MASCOTS.length) + MASCOTS.length) % MASCOTS.length].id;
}

export { dayNumber };
