import { svgTheme } from './types';
import { MASCOTS, mascotSvg, type Expr } from '../../../ui/mascots';

const INK = '#4a3b36';
const W = `stroke="${INK}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" filter="url(#ct-wobble-sm)"`;
// 몇 단계부터 깨는지: 조금 시끄러우면 두 명, 더 시끄러우면 넷, 아주 시끄러우면 모두
const WAKE = [1, 2, 3, 1, 3, 2];

function faces(wake: number): { expr: Expr; show: string }[] {
  const at = (s: number): Expr => (s < wake ? 'sleep' : s === 3 ? 'cry' : s === wake ? 'peek' : 'surprised');
  const by = new Map<Expr, number[]>();
  for (const s of [0, 1, 2, 3]) by.set(at(s), [...(by.get(at(s)) ?? []), s]);
  return [...by].map(([expr, st]) => ({ expr, show: st.join(' ') }));
}

// 모두 함께: 친구 여섯이 나란히 낮잠. 시끄러울수록 하나둘 깬다
export const friends = svgTheme('friends', { ko: '모두 함께 낮잠', tr: { ru: 'Все друзья спят', vi: 'Cả nhóm ngủ trưa' } }, () => {
  const spots = [[20, 60], [150, 40], [280, 60], [410, 40], [540, 60], [670, 40]];
  const buddies = MASCOTS.map((m, i) => {
    const asleep = [0, 1, 2, 3].filter(s => s < WAKE[i]).join(' ');
    return `<g class="buddy" style="--d:${i * 0.13}s">${mascotSvg(m.id, { attrs: `x="${spots[i][0]}" y="${spots[i][1] + 70}" width="150" height="140"`,
      faces: faces(WAKE[i]), props: asleep ? [{ prop: 'zzz', show: asleep }] : [] })}</g>`;
  }).join('');
  return `<svg viewBox="0 0 840 330" class="scene" preserveAspectRatio="xMidYMid meet">
    <path d="M-600 296C-300 286-100 292 0 290c140-30 280-34 420-20s280 10 460-16C1100 246 1300 260 1440 258V560H-600z" fill="#bfe5a8" stroke="#4a3b36" stroke-width="3" stroke-linejoin="round"/>
    <path d="M-600 258h2040" stroke="#9fd08a" stroke-width="10" stroke-linecap="round"/>
    ${buddies}
  </svg>`;
});
