import { liveTheme, captions, INK } from './types';

// 책 읽는 아이: 조용하면 책장이 넘어가고 책 속 이야기(별·배·고래…)가 하나씩 떠오른다.
// 조금 시끄러우면 고개를 들고(이야기 멈춤), 시끄러우면 귀를 막고 이야기가 사라진다. 아주 시끄러우면 책을 덮는다.
const SPAWN_MS = 5000, FLIP_MS = 7000, RISE_MS = 2400;
const S = (w = 5) => `stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;
const SKIN = '#ffe6d2', SWEATER = '#7fcf95', HAIR = '#5b4038';

const STORY: { x: number; y: number; art: string }[] = [
  { x: 800, y: 112, art: `<path d="M0-40L11-13 40-12 17 6 25 36 0 18-25 36-17 6-40-12-11-13Z" fill="#ffd75e" ${S(4.5)}/>` },
  { x: 682, y: 128, art: `<path d="M-44 10H44L30 34H-30Z" fill="#f28fa8" ${S(4.5)}/><path d="M0 10V-46" ${S(4.5)}/><path d="M5-42L38 4H5Z" fill="#fff" ${S(4.5)}/><path d="M-54 46q14-8 28 0t28 0 28 0 28 0" fill="none" stroke="#6fb5e6" stroke-width="5" stroke-linecap="round"/>` },
  { x: 918, y: 128, art: `<path d="M-46 6C-46-24 30-30 44 0 50 14 30 30 0 30-30 30-46 22-46 6Z" fill="#9fcdec" ${S(4.5)}/><path d="M-42 2L-68-16-64 16Z" fill="#9fcdec" ${S(4.5)}/><circle cx="22" cy="0" r="4" fill="${INK}"/><path d="M8-28c-6-10 6-14 0-24M8-28c8-8 16-4 18-12" fill="none" stroke="#6fb5e6" stroke-width="4.5" stroke-linecap="round"/>` },
  { x: 564, y: 112, art: `<path d="M10-38a40 40 0 1 0 28 62 32 32 0 1 1-28-62Z" fill="#fff0b0" ${S(4.5)}/>` },
  { x: 1036, y: 112, art: `<circle cy="-14" r="30" fill="#f7b3c4" ${S(4.5)}/><path d="M-12 15L-8 30M12 15L8 30" ${S(3.5)}/><path d="M-12 30H12V44H-12Z" fill="#ffd19a" ${S(4)}/>` },
  { x: 446, y: 128, art: `<path d="M-36 36V-10H-24V-24H-12V-10H12V-24H24V-10H36V36Z" fill="#e6dcf5" ${S(4.5)}/><path d="M-8 36V18A8 8 0 0 1 8 18V36" fill="#c6b3ea" ${S(4)}/><path d="M0-10V-44L18-38 0-32" fill="#f28fa8" ${S(3.5)}/>` },
  { x: 1154, y: 128, art: `<circle r="24" fill="#ffe1c7" ${S(4.5)}/><ellipse rx="44" ry="11" fill="none" ${S(4.5)} transform="rotate(-14)"/>` },
];

const line = (x1: number, y: number, x2: number) => `<path d="M${x1} ${y}H${x2}" stroke="#b3a7a1" stroke-width="3" stroke-linecap="round"/>`;
const sleeve = (d: string) => `<path d="${d}" fill="none" ${S(46)}/><path d="${d}" fill="none" stroke="${SWEATER}" stroke-width="36" stroke-linecap="round"/>`;
const noiseArcs = (x: number, dir: number) => [0, 1, 2].map(i =>
  `<path d="M${x - dir * i * 40} ${300 - i * 30}q${dir * 30} ${80 + i * 30} 0 ${160 + i * 60}" fill="none" stroke="#a3283c" stroke-width="7" stroke-linecap="round" opacity="${0.8 - i * 0.2}"/>`).join('');

export const reader = liveTheme('reader', { ko: '책 읽는 아이', tr: { ru: 'Ребёнок читает', vi: 'Bạn nhỏ đọc sách' } }, wrap => {
  wrap.innerHTML = `<svg class="scene" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <rect x="-120" y="0" width="1840" height="900" fill="#fff0b0"/>
  <path d="M-120 700H1720V900H-120Z" fill="#f3dcc0" ${S()}/>
  <g filter="url(#ct-wobble-sm)" transform="translate(-30 140) scale(.92)">
    <path d="M150 130H500V450H150Z" fill="#cfe7f6" ${S()}/>
    <path d="M190 330C260 300 330 320 400 300 440 290 480 300 500 310V450H150V340Z" fill="#a9d8b4"/>
    <circle cx="410" cy="210" r="34" fill="#ffd75e" ${S(4)}/>
    <path d="M150 130H500V450H150ZM325 130V450M150 290H500" fill="none" ${S(7)}/>
    <path d="M120 110C150 220 140 360 170 470H110C100 360 110 220 120 110Z" fill="#f7b3c4" ${S()}/>
    <path d="M530 110C500 220 510 360 480 470H540C550 360 540 220 530 110Z" fill="#f7b3c4" ${S()}/>
    <path d="M100 110H550" ${S(8)}/>
  </g>
  <g filter="url(#ct-wobble-sm)" transform="translate(50 0)">
    <path d="M1180 230H1470V700H1180Z" fill="#ffd19a" ${S()}/>
    <path d="M1180 390H1470M1180 545H1470" ${S()}/>
    ${[['#f28fa8', 1200, 60], ['#6fb5e6', 1236, 74], ['#7fcf95', 1272, 54], ['#ffd75e', 1300, 70], ['#c6b3ea', 1336, 62], ['#f6b98a', 1372, 76], ['#9fcdec', 1408, 58]]
      .map(([c, x, h], i) => `<path d="M${x} 388V${388 - (h as number)}h${30}V388Z" fill="${c}" ${S(4)}/><path d="M${(x as number) + (i % 3) * 8} 543V${543 - (h as number) + 6}h${28}V543Z" fill="${['#9fcdec', '#f7b3c4', '#fff0b0'][i % 3]}" ${S(4)}/>`).join('')}
    <path d="M1210 698V640h40V698ZM1270 698V630h34V698Z" fill="#f28fa8" ${S(4)}/>
  </g>
  <g transform="translate(800 742) scale(1.06) translate(-800 -790)">
  <ellipse cx="800" cy="790" rx="420" ry="70" fill="#ffd9e1" ${S()}/>
  <ellipse cx="800" cy="762" rx="230" ry="46" fill="#6fb5e6" ${S()}/>

  <path d="M610 736C620 690 700 680 800 700 900 680 980 690 990 736 960 772 640 772 610 736Z" fill="#9db4e0" ${S()}/>
  <path d="M690 704C680 600 700 520 800 515 900 520 920 600 910 704Z" fill="${SWEATER}" ${S()}/>
  <circle cx="706" cy="420" r="19" fill="${SKIN}" ${S(4.5)}/><circle cx="894" cy="420" r="19" fill="${SKIN}" ${S(4.5)}/>
  <circle cx="800" cy="410" r="96" fill="${SKIN}" ${S()}/>
  <path d="M706 424C690 330 740 300 800 300 870 300 912 340 894 424 880 384 852 362 830 374 810 352 770 354 750 374 730 362 712 382 706 424Z" fill="${HAIR}" ${S()}/>
  <ellipse cx="742" cy="456" rx="15" ry="8" fill="#f7a6b8" opacity=".9"/><ellipse cx="858" cy="456" rx="15" ry="8" fill="#f7a6b8" opacity=".9"/>

  <g data-show="0" fill="none" ${S(5)}><path d="M748 432q16 11 32 0M820 432q16 11 32 0"/><path d="M788 468q12 9 24 0"/></g>
  <g data-show="1"><circle cx="765" cy="420" r="9.5" fill="${INK}"/><circle cx="835" cy="420" r="9.5" fill="${INK}"/><circle cx="768" cy="416" r="3" fill="#fff"/><circle cx="838" cy="416" r="3" fill="#fff"/>
    <path d="M748 390q16-10 32 0M820 390q16-10 32 0" fill="none" ${S(4.5)}/><circle cx="800" cy="468" r="7" fill="${INK}"/></g>
  <g data-show="2 3" fill="none" ${S(5)}><path d="M752 410l24 11-24 11M848 410l-24 11 24 11"/><path d="M778 472q7-8 14 0t14 0 14 0"/></g>
  <g data-show="3" ${S(3)}><path d="M752 440c-4 8-4 13 0 15 4-2 4-7 0-15ZM848 440c-4 8-4 13 0 15 4-2 4-7 0-15Z" fill="#9fcdec"/></g>

  <g data-show="0 1 2">
    <path d="M676 598L800 608 924 598V682L800 688 676 682Z" fill="#f28fa8" ${S()}/>
    <path d="M800 598C760 586 720 584 684 592V670C720 662 760 664 800 676Z" fill="#fff" ${S(4.5)}/>
    <path d="M800 598C840 586 880 584 916 592V670C880 662 840 664 800 676Z" fill="#fff" ${S(4.5)}/>
    ${line(702, 612, 780)}${line(702, 630, 784)}${line(702, 648, 770)}${line(820, 612, 898)}${line(816, 630, 898)}${line(830, 648, 898)}
    <path class="rd-page" d="M800 598C840 586 880 584 916 592V670C880 662 840 664 800 676Z" fill="#fffaf2" ${S(4.5)}/>
  </g>
  <g data-show="3"><path d="M694 662H906V690H694Z" fill="#fffaf2" ${S(4.5)}/><path d="M704 671H896M704 680H896" stroke="#b3a7a1" stroke-width="3" stroke-linecap="round"/><path d="M686 636H914V662H686Z" fill="#f28fa8" ${S()}/><path d="M686 690H914V700H686Z" fill="#f28fa8" ${S(4.5)}/></g>
  <g data-show="0 1">${sleeve('M712 560C672 584 664 626 684 642')}${sleeve('M888 560C928 584 936 626 916 642')}
    <circle cx="684" cy="644" r="21" fill="${SKIN}" ${S(4.5)}/><circle cx="916" cy="644" r="21" fill="${SKIN}" ${S(4.5)}/></g>
  <g data-show="2 3">${sleeve('M716 560C664 540 652 476 694 438')}${sleeve('M884 560C936 540 948 476 906 438')}
    <circle cx="700" cy="424" r="26" fill="${SKIN}" ${S(4.5)}/><circle cx="900" cy="424" r="26" fill="${SKIN}" ${S(4.5)}/></g>

  </g>
  <g class="rd-dream"><path d="M370 175A70 70 0 0 1 420 80 140 140 0 0 1 590 45 200 200 0 0 1 800 35 200 200 0 0 1 1010 45 140 140 0 0 1 1180 80 70 70 0 0 1 1230 175 50 50 0 0 1 1170 210H430A50 50 0 0 1 370 175Z" fill="#fff" ${S()}/>
    <circle cx="962" cy="236" r="13" fill="#fff" ${S(4.5)}/><circle cx="986" cy="262" r="8" fill="#fff" ${S(4)}/></g>
  <g class="rd-story">${STORY.map(s => `<g class="rd-item" opacity="0">${s.art}</g>`).join('')}</g>
  <g data-show="2 3">${noiseArcs(540, 1)}${noiseArcs(1060, -1)}</g>
  <g data-show="3" fill="none" ${S(5)}><path d="M640 330l-34-14M630 400h-40M640 470l-34 14M960 330l34-14M970 400h40M960 470l34 14"/></g>
</svg>${captions(['', '어? 무슨 소리지?', '시끄러워서 집중이 안 돼요', '책을 읽을 수 없어요'])}`;

  const items = [...wrap.querySelectorAll<SVGGElement>('.rd-item')];
  const page = wrap.querySelector<SVGPathElement>('.rd-page')!;
  const dream = wrap.querySelector<SVGGElement>('.rd-dream')!;
  const say = wrap.querySelector<HTMLElement>('.theme-caption[data-show="0"]')!;
  const born = STORY.map(() => -1); // 떠오른 시각(-1 = 아직)
  const alpha = STORY.map(() => 0);
  let shown = 0, spawnAcc = 0, flipAcc = 0, said = -1;

  return {
    stage(s) { if (s >= 2) { shown = 0; spawnAcc = 0; born.fill(-1); } }, // 방해받으면 이야기가 끊김
    frame(dt, stage, now) {
      const t = now / 1000;
      if (stage === 0) {
        spawnAcc += dt; flipAcc += dt;
        if (shown < STORY.length && spawnAcc >= SPAWN_MS) { born[shown++] = now; spawnAcc = 0; }
        if (flipAcc >= FLIP_MS) { flipAcc = 0; page.classList.remove('flip'); void page.getBoundingClientRect(); page.classList.add('flip'); }
      }
      if (said !== shown) { said = shown; dream.classList.toggle('on', shown > 0); say.textContent = shown ? '책 속 이야기가 펼쳐져요' : '쉿, 책 읽는 중이에요'; }
      items.forEach((el, i) => {
        const on = born[i] >= 0;
        alpha[i] += ((on ? 1 : 0) - alpha[i]) * (1 - Math.exp(-dt / (on ? 500 : 260)));
        if (alpha[i] < 0.01 && !on) { el.setAttribute('opacity', '0'); return; }
        const k = on ? Math.min(1, (now - born[i]) / RISE_MS) : 1, e = 1 - (1 - k) ** 3;
        const s = STORY[i], x = 800 + (s.x - 800) * e, y = 545 + (s.y - 545) * e + 9 * Math.sin(t * 1.1 + i * 1.3) * e;
        el.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(0.4 + 0.7 * e).toFixed(3)}) rotate(${(5 * Math.sin(t * 0.8 + i)).toFixed(2)})`);
        el.setAttribute('opacity', alpha[i].toFixed(3));
      });
    },
  };
});
