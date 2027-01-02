import { publicImage } from '../core/assets';
// 친구 13종은 필요한 동작의 WebP만 읽고 기존 9종은 PNG로 표시한다.

export type Expr = 'happy' | 'sleep' | 'peek' | 'surprised' | 'cry';

export const FRIENDS = [
  { id: 'panda', name: '단풍이' },
  { id: 'bunny', name: '보리' },
  { id: 'otter', name: '몽글이' },
  { id: 'chick', name: '콩이' },
  { id: 'bear', name: '꿀이' },
];

export const PORTRAITS = [
  { id: 'chiikawa', name: '치이카와' },
  { id: 'hachiware', name: '하치와레' },
  { id: 'rilakkuma', name: '리라쿠마' },
  { id: 'momonga', name: '모몬가' },
  { id: 'chunsik', name: '춘식이' },
  { id: 'ganadi', name: '가나디' },
  { id: 'mangom', name: '망곰이' },
  { id: 'gwakcheol', name: '곽철이' },
];

export const MASCOTS = [
  ...FRIENDS,
  { id: 'nagano', name: '농담곰' },
  { id: 'opanchu', name: '오판츄우사기' },
  { id: 'npochamu', name: '음포챠무' },
  { id: 'cinnamoroll', name: '시나모롤' },
  { id: 'shirokuma', name: '시로쿠마' },
  { id: 'mofusand', name: '모프샌드' },
  { id: 'usamaru', name: '우사마루' },
  { id: 'piske', name: '피스케 & 우사기' },
  { id: 'cogimyun', name: '코기뮨' },
  ...PORTRAITS,
];

export interface MascotOpts {
  pose?: 'read' | 'play' | 'sit' | 'quiet';
  expr?: Expr; // shortcut: 그림 파일이라 표정은 못 바꿈. 표정 그림이 생기면 그때 반영
  cls?: string;
  attrs?: string; // 다른 SVG 안에 넣을 때 x·y·width·height
}

export function mascotSvg(id: string, o: MascotOpts = {}): string {
  const m = MASCOTS.find(x => x.id === id) ?? MASCOTS[0];
  const portrait = PORTRAITS.some(f => f.id === m.id);
  if (portrait || FRIENDS.some(f => f.id === m.id)) {
    const pose = o.pose ?? 'read';
    return `<svg ${o.attrs ?? ''} class="${o.cls ?? 'mascot'}" viewBox="0 0 160 150" role="img" aria-label="${m.name}" data-mascot="${m.id}"${portrait ? ' data-portrait' : ''}>
      <image x="5" width="150" height="150" href="${publicImage('mascots/' + m.id + '-' + pose + '.webp')}"/>
    </svg>`;
  }
  return `<svg ${o.attrs ?? ''} class="${o.cls ?? 'mascot'}" viewBox="0 0 160 150" role="img" aria-label="${m.name}" data-mascot="${m.id}">
  <ellipse class="mascot-shade" cx="80" cy="145" rx="42" ry="5"/>
  <image href="${publicImage('mascots/' + m.id + '.png')}" x="0" y="0" width="160" height="150" preserveAspectRatio="xMidYMax meet"/>
</svg>`;
}

const dayNumber = (d: Date) => Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86400000);

// 'daily'면 날마다 다른 친구, 아니면 고른 친구
export function mascotFor(setting: string, date: Date): string {
  if (setting === 'portraits') return PORTRAITS[((dayNumber(date) % PORTRAITS.length) + PORTRAITS.length) % PORTRAITS.length].id;
  if (setting === 'friends') return FRIENDS[((dayNumber(date) % FRIENDS.length) + FRIENDS.length) % FRIENDS.length].id;
  if (setting !== 'daily' && MASCOTS.some(m => m.id === setting)) return setting;
  return MASCOTS[((dayNumber(date) % MASCOTS.length) + MASCOTS.length) % MASCOTS.length].id;
}

export { dayNumber };

// 동물 친구 모드는 도구마다 다른 친구가 맡고, 하루가 지나면 바뀐다.
// 교사가 직접 고른 캐릭터와 전체 순환 설정은 그대로 둔다.
export function lessonFriend(setting: string, date: Date, tool: string) {
  if (setting !== 'friends') return mascotFor(setting, date);
  const offset: Record<string, number> = {
    clock: 1, dictation: 2, chosung: 3, bingo: 4, numbers: 0,
    pick: 4, groups: 1, seats: 2, ladder: 3, notice: 0, routine: 4,
    question: 1, score: 3, jobs: 2, words: 4, check: 1, qr: 3,
  };
  const day = new Date(date);
  day.setDate(day.getDate() + (offset[tool] ?? 0));
  return mascotFor(setting, day);
}
