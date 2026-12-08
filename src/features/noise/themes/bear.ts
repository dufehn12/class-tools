import { svgTheme } from './types';

const BROWN = '#b07a4a';
const DARK = '#3b2314';
const LINE = `stroke="${DARK}" stroke-width="3" fill="none" stroke-linecap="round"`;

export const bear = svgTheme('bear', { ko: '잠자는 아기 곰', tr: { ru: 'Спящий медвежонок', vi: 'Gấu con đang ngủ' } }, `
<svg viewBox="0 0 400 300" class="scene" preserveAspectRatio="xMidYMid meet">
  <circle cx="330" cy="60" r="26" fill="#fff3b0"/>
  <circle cx="318" cy="52" r="24" fill="var(--night)"/>
  <g fill="#fff"><circle cx="60" cy="40" r="2"/><circle cx="120" cy="70" r="1.5"/><circle cx="220" cy="35" r="2"/><circle cx="270" cy="95" r="1.5"/><circle cx="370" cy="130" r="2"/></g>
  <rect x="50" y="205" width="300" height="55" rx="12" fill="#a0522d"/>
  <rect x="40" y="150" width="22" height="110" rx="8" fill="#8b4513"/>
  <g class="bear">
    <ellipse cx="130" cy="198" rx="55" ry="22" fill="#fff"/>
    <circle cx="111" cy="150" r="13" fill="${BROWN}"/><circle cx="111" cy="150" r="6" fill="#e8b98a"/>
    <circle cx="159" cy="150" r="13" fill="${BROWN}"/><circle cx="159" cy="150" r="6" fill="#e8b98a"/>
    <circle cx="135" cy="175" r="33" fill="${BROWN}"/>
    <ellipse cx="135" cy="188" rx="15" ry="11" fill="#e8c9a0"/>
    <ellipse cx="135" cy="183" rx="5.5" ry="4" fill="${DARK}"/>
    <g data-show="0 1"><path d="M117 170 q6 5 12 0 M141 170 q6 5 12 0" ${LINE}/><path d="M130 194 q5 3 10 0" ${LINE}/></g>
    <g data-show="2">
      <path d="M117 169 h12 M141 169 h12" ${LINE}/>
      <path d="M118 169 a5 4 0 0 0 10 0Z M142 169 a5 4 0 0 0 10 0Z" fill="${DARK}"/>
      <circle cx="135" cy="195" r="2.5" fill="${DARK}"/>
    </g>
    <g data-show="3">
      <circle cx="123" cy="167" r="5.5" fill="${DARK}"/><circle cx="147" cy="167" r="5.5" fill="${DARK}"/>
      <circle cx="125" cy="165" r="1.8" fill="#fff"/><circle cx="149" cy="165" r="1.8" fill="#fff"/>
      <path d="M127 199 q8 -8 16 0 Z" fill="${DARK}"/>
      <path class="tear" d="M119 174 q-4 9 0 11 q4 -2 0 -11Z" fill="#6ec6ff"/>
      <path class="tear" d="M151 174 q-4 9 0 11 q4 -2 0 -11Z" fill="#6ec6ff"/>
    </g>
    <path d="M172 204 Q250 160 345 185 L345 240 L118 240 Q128 214 172 204Z" fill="#7fb3e6"/>
    <g fill="#fff" opacity="0.6"><circle cx="210" cy="215" r="5"/><circle cx="250" cy="215" r="5"/><circle cx="300" cy="195" r="5"/><circle cx="320" cy="228" r="5"/><circle cx="160" cy="230" r="5"/></g>
  </g>
  <g class="zzz" data-show="0" fill="#fff" font-family="Segoe UI, sans-serif" font-weight="700">
    <text x="172" y="140" font-size="24">Z</text><text x="192" y="120" font-size="18">z</text><text x="207" y="104" font-size="13">z</text>
  </g>
</svg>`);
