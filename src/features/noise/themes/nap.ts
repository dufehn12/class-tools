import { svgTheme } from './types';
import { mascotSvg } from '../../../ui/mascots';

const INK = '#4a3b36';
const W = `stroke="${INK}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" filter="url(#ct-wobble-sm)"`;

// 낮잠 자는 친구: 조용하면 쿨쿨, 시끄러우면 깨서 놀라고, 아주 시끄러우면 운다
export const nap = svgTheme('nap', { ko: '낮잠 자는 친구', tr: { ru: 'Друг спит', vi: 'Bạn nhỏ ngủ trưa' } }, ({ mascot }) => `
<svg viewBox="0 0 400 300" class="scene" preserveAspectRatio="xMidYMid meet">
  <g data-show="0 1" fill="#fff" ${W}>
    <path d="M52 62l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z" fill="#ffe08a"/>
    <path d="M330 48l2 5 5 1-4 3 1 5-4-3-5 3 1-5-4-3 5-1z" fill="#ffe08a"/>
    <path d="M300 90c0-6 5-10 11-10 3-6 13-6 16 0 6 0 10 4 10 10z"/>
  </g>
  <path d="M-400 266C-200 256-60 266 0 262c70-26 140-30 210-18s140 8 210-14C520 220 700 240 800 236V520H-400z" fill="#bfe5a8" stroke="#4a3b36" stroke-width="3" stroke-linejoin="round"/>
  <path d="M86 236c-14 0-24-10-22-22 2-10 12-16 22-14 4-14 18-22 32-18 8-12 26-16 40-8 10-10 28-12 40-2 12-8 30-4 36 8 14-4 28 6 28 20 12 2 20 12 18 24-2 8-10 12-18 12z" fill="#fff" ${W}/>
  <g class="nap-buddy">
    ${mascotSvg(mascot, { attrs: 'x="112" y="88" width="176" height="165"',
      faces: [{ expr: 'sleep', show: '0' }, { expr: 'peek', show: '1' }, { expr: 'surprised', show: '2' }, { expr: 'cry', show: '3' }],
      props: [{ prop: 'zzz', show: '0 1' }] })}
  </g>
  <g data-show="2 3" fill="none" stroke="${INK}" stroke-width="3.4" stroke-linecap="round">
    <path d="M96 120c-8 6-10 16-6 24M80 108c-14 10-18 28-10 42M304 120c8 6 10 16 6 24M320 108c14 10 18 28 10 42"/>
  </g>
  <g data-show="2">
    <path d="M250 34h104c10 0 16 6 16 14v26c0 8-6 14-16 14h-62l-18 14 4-14h-28c-10 0-16-6-16-14V48c0-8 6-14 16-14z" fill="#fff" ${W}/>
    <text x="302" y="70" text-anchor="middle" font-size="26" font-weight="800" fill="${INK}" font-family="inherit">쉿…</text>
  </g>
  <g data-show="3">
    <path d="M206 24h170c10 0 16 6 16 14v34c0 8-6 14-16 14h-108l-22 16 6-16h-46c-10 0-16-6-16-14V38c0-8 6-14 16-14z" fill="#ffd9e1" ${W}/>
    <text x="291" y="64" text-anchor="middle" font-size="24" font-weight="800" fill="${INK}" font-family="inherit">너무 시끄러워요!</text>
  </g>
</svg>`);
