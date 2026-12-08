import { svgTheme } from './types';

const SKIN = '#ffd9b3';
const LINE = 'stroke="#333" stroke-width="2.5" fill="none" stroke-linecap="round"';

export const house = svgTheme('house', { ko: '흔들리는 집', tr: { ru: 'Дрожащий домик', vi: 'Ngôi nhà rung rinh' } }, `
<svg viewBox="0 0 400 300" class="scene" preserveAspectRatio="xMidYMid meet">
  <rect x="0" y="250" width="400" height="50" fill="#9bd77a"/>
  <g class="shake-lines" data-show="3" ${LINE.replace('#333', '#8a5a2b')}>
    <path d="M55 150 l-15 -8 M52 175 h-18 M55 200 l-15 8 M345 150 l15 -8 M348 175 h18 M345 200 l15 8"/>
  </g>
  <g class="house">
    <rect x="248" y="62" width="24" height="50" fill="#8a5a2b"/>
    <rect x="90" y="120" width="220" height="130" fill="#fff1cc" stroke="#8a5a2b" stroke-width="5"/>
    <polygon points="68,126 200,40 332,126" fill="#e66b4f" stroke="#8a5a2b" stroke-width="5" stroke-linejoin="round"/>
    <g class="frame">
      <circle cx="140" cy="138" r="2.5" fill="#8a5a2b"/>
      <path d="M140 138 L124 148 M140 138 L156 148" stroke="#8a5a2b" stroke-width="1.5"/>
      <rect x="120" y="148" width="40" height="30" fill="#fff" stroke="#8a5a2b" stroke-width="3"/>
      <circle cx="131" cy="157" r="5" fill="#ffb84d"/>
      <path d="M122 176 L136 162 L146 171 L152 165 L158 176Z" fill="#7cc576"/>
    </g>
    <ellipse cx="215" cy="243" rx="62" ry="7" fill="#f4a6a6"/>
    <path d="M188 242 Q188 200 215 198 Q242 200 242 242 Z" fill="#6fa8dc"/>
    <circle cx="215" cy="180" r="20" fill="${SKIN}"/>
    <path d="M195 180 Q196 156 215 157 Q234 156 235 180 Q226 166 215 168 Q204 166 195 180Z" fill="#5a3a22"/>
    <g data-show="0 1">
      <path d="M204 183 q4 3 8 0 M218 183 q4 3 8 0" ${LINE}/>
      <path d="M209 191 q6 4 12 0" ${LINE}/>
      <path d="M215 224 L189 216 L189 200 L215 208 Z" fill="#fff" stroke="#c0392b" stroke-width="2.5"/>
      <path d="M215 224 L241 216 L241 200 L215 208 Z" fill="#fff" stroke="#c0392b" stroke-width="2.5"/>
      <path class="page" d="M215 208 L238 201 L238 215 L215 222Z" fill="#f4f4f4" stroke="#ddd"/>
      <circle cx="190" cy="214" r="6" fill="${SKIN}"/><circle cx="240" cy="214" r="6" fill="${SKIN}"/>
    </g>
    <g data-show="2">
      <circle cx="208" cy="181" r="3" fill="#333"/><circle cx="222" cy="181" r="3" fill="#333"/>
      <path d="M210 192 h10" ${LINE}/>
      <rect x="194" y="226" width="42" height="9" rx="2" fill="#c0392b"/>
      <circle cx="196" cy="226" r="6" fill="${SKIN}"/><circle cx="234" cy="226" r="6" fill="${SKIN}"/>
    </g>
    <g data-show="3">
      <path d="M204 177 l7 4 l-7 4 M226 177 l-7 4 l7 4" ${LINE}/>
      <ellipse cx="215" cy="194" rx="5" ry="4" fill="#333"/>
      <path d="M197 208 L193 188 M233 208 L237 188" stroke="#6fa8dc" stroke-width="9" stroke-linecap="round"/>
      <circle cx="193" cy="183" r="7" fill="${SKIN}"/><circle cx="237" cy="183" r="7" fill="${SKIN}"/>
      <rect x="250" y="236" width="34" height="8" rx="2" fill="#c0392b" transform="rotate(-12 267 240)"/>
    </g>
  </g>
</svg>`);
