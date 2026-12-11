import { liveTheme, captions, ease, INK } from './types';

// 거울 호수: 조용하면 물에 풍경이 거울처럼 비치고, 시끄러울수록 물결이 일어 비친 풍경이 흔들려 부서진다.
// 비친 풍경 = 풍경(#lake-land)을 뒤집어 가로 띠 20개로 자른 것. 띠마다 옆으로 밀어 물결을 만든다.
const SURFACE = 480;
const STRIPS = 20, STRIP_H = 21;
const AMP = [1.4, 10, 26, 50]; // 단계별 물결 크기(px)
const S = `stroke="${INK}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"`;

const cloud = (x: number, y: number, k = 1, cls = '') => `<path class="${cls}" transform="translate(${x} ${y}) scale(${k})" fill="#fff" ${S}
  d="M-96 30C-128 30-128-12-92-16-92-52-42-62-20-38-6-74 62-74 72-32 112-38 128 10 98 30Z"/>`;
const tree = (x: number, y: number, r: number) =>
  `<path d="M${x} ${y}v${-r * 0.9}" ${S} fill="none"/><circle cx="${x}" cy="${y - r * 1.6}" r="${r}" fill="#7fcf95" ${S}/>`;
const lotus = [-52, -26, 0, 26, 52].map((a, i) =>
  `<path transform="rotate(${a})" d="M0 0C-15-10-11-40 0-52 11-40 15-10 0 0Z" fill="${i % 4 ? '#f7b3c4' : '#ffd9e1'}" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>`).join('');
const pad = (flower: boolean) => `<path d="M0 0L62-9A66 24 0 1 1 62 9Z" fill="#7fcf95" ${S}/>
  <path d="M-30 4q24-6 48 2" fill="none" stroke="#5fb27a" stroke-width="3.5" stroke-linecap="round"/>
  ${flower ? `<g transform="translate(-8 -4)">${lotus}<circle cy="-8" r="7" fill="#ffd75e" stroke="${INK}" stroke-width="3"/></g>` : ''}`;
const fish = (fill: string) => `<g transform="scale(1.1)">
  <path d="M38 0C20-24-26-22-40 0-26 22 20 24 38 0Z" fill="${fill}" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>
  <path d="M36 0L62-18 56 0 62 18Z" fill="${fill}" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>
  <circle cx="-22" cy="-4" r="3.6" fill="${INK}"/><ellipse cx="4" cy="-6" rx="9" ry="6" fill="#fff" opacity=".85"/></g>`;

const reed = (x: number, h: number, lean: number, tail: boolean) => {
  const d = `M${x} 930Q${x + lean * 0.3} ${930 - h * 0.6} ${x + lean} ${930 - h}`;
  return `<path d="${d}" fill="none" stroke="${INK}" stroke-width="15" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#7fcf95" stroke-width="7" stroke-linecap="round"/>`
    + (tail ? `<rect x="${x + lean - 11}" y="${930 - h - 8}" width="22" height="54" rx="11" fill="#b07a52" stroke="${INK}" stroke-width="4.5"/>` : "");
};
const REEDS = [[40, 300, -20, true], [80, 230, 30, false], [118, 270, 12, true], [150, 180, 40, false], [1450, 190, -40, false], [1490, 280, -10, true], [1530, 230, 24, false], [1568, 310, -6, true]] as const;

export const lake = liveTheme('lake', { ko: '거울 호수', tr: { ru: 'Зеркальное озеро', vi: 'Hồ gương' } }, wrap => {
  const strips = Array.from({ length: STRIPS }, (_, i) => i);
  wrap.innerHTML = `<svg class="scene" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <defs>
    <g id="lake-land">
      <rect x="-120" y="0" width="1840" height="${SURFACE + 2}" fill="#cfe7f6"/>
      <circle cx="1230" cy="160" r="64" fill="#ffd75e" ${S}/>
      ${cloud(330, 150)}${cloud(720, 96, 0.7)}
      ${cloud(1800, 170, 1.25, 'lake-cloud')}
      <path d="M-120 ${SURFACE}V400C100 330 260 320 420 370 560 410 660 400 780 360 900 320 1060 300 1220 350 1380 400 1500 380 1720 330V${SURFACE}Z" fill="#a9d8b4" ${S}/>
      ${tree(190, 430, 34)}${tree(262, 438, 26)}${tree(1372, 404, 36)}${tree(1450, 418, 26)}
      <g transform="translate(1040 446)"><path d="M-40 0V-44H40V0Z" fill="#fff" ${S}/><path d="M-52-40L0-80 52-40Z" fill="#f28fa8" ${S}/><path d="M-10 0V-22H10V0" fill="#ffd75e" ${S}/></g>
      <path d="M-120 ${SURFACE}V446C200 426 400 452 640 440 900 430 1100 456 1400 440 1560 432 1650 440 1720 446V${SURFACE}Z" fill="#d6f0dc" ${S}/>
    </g>
    ${strips.map(i => `<clipPath id="lake-c${i}"><rect x="-200" y="${SURFACE + i * STRIP_H}" width="2000" height="${STRIP_H + 1}"/></clipPath>`).join('')}
  </defs>
  <use href="#lake-land"/>
  <rect x="-120" y="${SURFACE}" width="1840" height="440" fill="#9fcdec"/>
  <g opacity=".5">${strips.map(i => `<g clip-path="url(#lake-c${i})"><use class="lake-strip" href="#lake-land" transform="translate(0 ${SURFACE * 2}) scale(1 -1)"/></g>`).join('')}</g>
  <g class="lake-fish">
    <g class="lake-fish-a">${fish('#f6a46b')}</g>
    <g class="lake-fish-b">${fish('#fff3e4')}</g>
  </g>
  <g fill="none" stroke="#fff" stroke-linecap="round">
    ${[540, 596, 656, 722, 794, 870].map((y, i) => `<path class="lake-wave" data-y="${y}" stroke-width="${3 + i}" stroke-dasharray="${70 + i * 30} ${50 + i * 20}" opacity=".85"/>`).join('')}
  </g>
  <path d="M-120 ${SURFACE}H1720" ${S}/>
  <g class="lake-pad" data-x="400" data-y="650">${pad(true)}</g>
  <g class="lake-pad" data-x="1190" data-y="720">${pad(false)}</g>
  <g class="lake-pad" data-x="1290" data-y="790">${pad(true)}</g>
  <g class="lake-pad" data-x="660" data-y="828">${pad(false)}</g>
  <g filter="url(#ct-wobble-sm)">${REEDS.map(([x, h, lean, tail]) => reed(x, h, lean, tail)).join('')}</g>
</svg>${captions(['호수가 거울처럼 잔잔해요', '살랑살랑 물결이 일어요', '물결이 출렁여요', '파도가 쳐요! 쉿…'])}`;

  const stripEls = [...wrap.querySelectorAll<SVGUseElement>('.lake-strip')];
  const waves = [...wrap.querySelectorAll<SVGPathElement>('.lake-wave')];
  const pads = [...wrap.querySelectorAll<SVGGElement>('.lake-pad')];
  const fishA = wrap.querySelector<SVGGElement>('.lake-fish-a')!, fishB = wrap.querySelector<SVGGElement>('.lake-fish-b')!;
  // 풍경 안의 구름은 <use> 복사본이라 CSS가 닿지 않아 속성으로 움직인다(물에 비친 구름도 같이 움직임)
  const sunCloud = wrap.querySelector<SVGPathElement>('#lake-land .lake-cloud')!;
  let amp = AMP[0], cloudX = 560;

  const swim = (el: SVGGElement, t: number, cx: number, cy: number, span: number, speed: number) => {
    const x = cx + span * Math.sin(t * speed), dir = Math.cos(t * speed) >= 0 ? -1 : 1; // 가는 쪽을 바라봄
    el.setAttribute('transform', `translate(${x.toFixed(1)} ${(cy + 6 * Math.sin(t * 0.9)).toFixed(1)}) scale(${dir} 1)`);
  };

  return {
    frame(dt, stage, now) {
      const t = now / 1000;
      amp = ease(amp, AMP[stage], dt, 700, 2600);
      const cx = ease(cloudX, stage >= 2 ? 0 : 560, dt, 900, 2600);
      if (Math.abs(cx - cloudX) > 0.05) { cloudX = cx; sunCloud.setAttribute('transform', `translate(${(1240 + cloudX).toFixed(1)} 170) scale(1.25)`); }
      stripEls.forEach((el, i) => {
        const k = 0.35 + i / STRIPS; // 가까운 물일수록 크게 흔들림
        const dx = amp * k * Math.sin(t * 1.7 + i * 0.85) + amp * 0.4 * Math.sin(t * 0.6 + i * 0.3);
        el.setAttribute('transform', `translate(${dx.toFixed(1)} ${SURFACE * 2}) scale(1 -1)`);
      });
      waves.forEach((el, i) => {
        const y0 = Number(el.dataset.y), a = amp * (0.35 + i * 0.13), ph = t * (1.2 + i * 0.15) + i;
        let d = '';
        for (let x = -120; x <= 1720; x += 40) d += `${d ? 'L' : 'M'}${x} ${(y0 + a * Math.sin(x / (120 + i * 18) + ph)).toFixed(1)}`;
        el.setAttribute('d', d);
      });
      pads.forEach((el, i) => {
        const x = Number(el.dataset.x), y = Number(el.dataset.y), s = Math.sin(t * 1.3 + i * 1.7);
        el.setAttribute('transform', `translate(${x} ${(y + amp * 0.55 * s).toFixed(1)}) rotate(${(amp * 0.18 * s).toFixed(2)})`);
      });
      swim(fishA, t, 820, 640, 300, 0.22);
      swim(fishB, t + 9, 980, 770, 240, 0.17);
    },
  };
});
