import { svgTheme } from './types';
import { MASCOTS, mascotSvg, type Expr } from '../../../ui/mascots';

const INK = '#4a3b36';
const W = `stroke="${INK}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" filter="url(#ct-wobble-sm)"`;
// 몇 단계부터 깨는지: 조금 시끄러우면 몇 명, 더 시끄러우면 더 많이, 아주 시끄러우면 모두
const WAKE = [1, 2, 3, 1, 3, 2, 2, 1, 3, 2];

function faces(wake: number): { expr: Expr; show: string }[] {
  const at = (s: number): Expr => (s < wake ? 'sleep' : s === 3 ? 'cry' : s === wake ? 'peek' : 'surprised');
  const by = new Map<Expr, number[]>();
  for (const s of [0, 1, 2, 3]) by.set(at(s), [...(by.get(at(s)) ?? []), s]);
  return [...by].map(([expr, st]) => ({ expr, show: st.join(' ') }));
}

// 모두 함께: 친구들이 두 줄로 낮잠(홀수 번째는 뒷줄). 시끄러울수록 하나둘 깬다
export const friends = svgTheme('friends', { ko: '모두 함께 낮잠', tr: { ru: 'Все друзья спят', vi: 'Cả nhóm ngủ trưa' } }, () => {
  const spot = (i: number) => (i % 2
    ? { x: 70 + (i >> 1) * 150, y: 96, w: 130, h: 122 }
    : { x: 5 + (i >> 1) * 170, y: 186, w: 150, h: 140 });
  const order = MASCOTS.map((m, i) => ({ m, i })).sort((a, b) => (b.i % 2) - (a.i % 2)); // 뒷줄 먼저 그림
  const buddies = order.map(({ m, i }) => {
    const p = spot(i), wake = WAKE[i % WAKE.length];
    const asleep = [0, 1, 2, 3].filter(s => s < wake).join(' ');
    return `<g class="buddy" style="--d:${i * 0.13}s">${mascotSvg(m.id, { attrs: `x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}"`,
      faces: faces(wake), props: asleep ? [{ prop: 'zzz', show: asleep }] : [] })}</g>`;
  }).join('');
  return `<svg viewBox="0 0 840 340" class="scene" preserveAspectRatio="xMidYMid meet">
    <g transform="translate(0 -80)">
      <path d="M-600 296C-300 286-100 292 0 290c140-30 280-34 420-20s280 10 460-16C1100 246 1300 260 1440 258V560H-600z" fill="#bfe5a8" stroke="#4a3b36" stroke-width="3" stroke-linejoin="round"/>
      <path d="M-600 258h2040" stroke="#9fd08a" stroke-width="10" stroke-linecap="round"/>
    </g>
    ${buddies}
  </svg>`;
});
