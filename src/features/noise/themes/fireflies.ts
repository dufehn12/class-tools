import type { Stage } from '../../../core/types';
import { liveTheme, captions, seeded } from './types';

// 반딧불 밤: 조용하면 반딧불이 하나둘 모여들고, 조금 시끄러우면 멈칫, 시끄러우면 풀숲으로 숨는다. 조용해지면 다시 온다.
export const MAX = 48;
const ARRIVE_MS = 2500; // 조용할 때 한 마리씩 오는 간격
const LEAVE_MS = 140;   // 시끄러울 때 한 마리씩 숨는 간격
const NIGHT_INK = '#1c2747';
const S = `stroke="${NIGHT_INK}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"`;

// 단계별로 몇 마리까지 남아 있을 수 있는지: 조용하면 계속 늘고, 조금 시끄러우면 그대로, 시끄러우면 절반, 아주 시끄러우면 0
export function fireflyTarget(stage: Stage, shown: number): number {
  return stage === 0 ? MAX : stage === 1 ? shown : stage === 2 ? Math.min(shown, Math.floor(MAX / 4)) : 0;
}

const grass = (y: number, fill: string, seed: number, h: number) => {
  const r = seeded(seed);
  let d = `M-120 900V${y}`;
  for (let x = -120; x < 1720; x += 26 + r() * 22) d += `L${(x + 10).toFixed(0)} ${(y - h * (0.5 + r())).toFixed(0)}L${(x + 22).toFixed(0)} ${y}`;
  return `<path d="${d}L1720 ${y}V900Z" fill="${fill}" ${S}/>`;
};

export const fireflies = liveTheme('fireflies', { ko: '반딧불 밤', tr: { ru: 'Ночь светлячков', vi: 'Đêm đom đóm' } }, wrap => {
  const r = seeded(11);
  const stars = Array.from({ length: 46 }, () =>
    `<circle cx="${(r() * 1600).toFixed(0)}" cy="${(r() * 330).toFixed(0)}" r="${(1.6 + r() * 2.6).toFixed(1)}" fill="#fff6cf" opacity="${(0.45 + r() * 0.5).toFixed(2)}"/>`).join('');
  const flies = Array.from({ length: MAX }, () => ({
    x: 140 + r() * 1320, y: 300 + r() * 420, // 머무는 자리
    p: r() * Math.PI * 2, sp: 0.35 + r() * 0.5, rx: 30 + r() * 60, ry: 20 + r() * 40,
    a: 0, // 지금 밝기(0이면 숨음)
  }));
  wrap.innerHTML = `<svg class="scene" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <defs><filter id="ff-glow" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="10"/></filter></defs>
  <rect x="-120" y="0" width="1840" height="900" fill="#2c3d66"/>
  ${stars}
  <path d="M1260 92a74 74 0 1 0 72 96 60 60 0 1 1-72-96Z" fill="#fff0b0" ${S}/>
  <path d="M-120 560C120 470 300 450 520 500 760 556 940 440 1180 450 1380 458 1520 520 1720 480V900H-120Z" fill="#3a557a" ${S}/>
  <path d="M-120 640C200 580 420 610 700 650 980 690 1200 600 1720 620V900H-120Z" fill="#2f4a5e" ${S}/>
  <g transform="translate(1290 640)" filter="url(#ct-wobble-sm)"><path d="M-9 0C-6-50-6-100-4-150H4C6-100 6-50 9 0Z" fill="#23403f" ${S}/><path d="M0-120C-90-120-110-210-50-250-30-320 60-320 76-250 140-220 110-120 0-120Z" fill="#23403f" ${S}/></g>
  <g class="ff-flies">${flies.map(() => `<g class="ff" opacity="0"><circle r="30" fill="#ffe66b" filter="url(#ff-glow)"/><circle r="8.5" fill="#fffbe0"/></g>`).join('')}</g>
  ${grass(800, '#23403f', 5, 70)}
  ${grass(860, '#1b3434', 9, 50)}
</svg>${captions(['', '쉿, 반딧불이 귀 기울여요', '반딧불이 풀숲으로 숨어요', '반딧불이 모두 숨었어요'])}`;

  const els = [...wrap.querySelectorAll<SVGGElement>('.ff')];
  const count = wrap.querySelector<HTMLElement>('.theme-caption[data-show="0"]')!;
  let shown = 0, acc = 0, said = -1;
  const order = flies.map((_, i) => i); // 오는 순서도 섞어 둠
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }

  return {
    frame(dt, stage, now) {
      const t = now / 1000, target = fireflyTarget(stage, shown);
      acc += dt;
      if (shown < target && acc >= ARRIVE_MS) { shown++; acc = 0; }
      else if (shown > target && acc >= LEAVE_MS) { shown--; acc = 0; }
      else if (shown === target) acc = Math.min(acc, ARRIVE_MS);
      if (said !== shown) { said = shown; count.textContent = shown ? `반딧불 ${shown}마리가 모였어요` : '조용히 하면 반딧불이 와요'; }
      order.forEach((idx, rank) => {
        const f = flies[idx], on = rank < shown;
        f.a += ((on ? 1 : 0) - f.a) * (1 - Math.exp(-dt / (on ? 900 : 350)));
        const hide = 1 - f.a; // 숨을수록 풀숲 쪽으로 내려감
        const x = f.x + f.rx * Math.sin(t * f.sp + f.p);
        const y = f.y + f.ry * Math.sin(t * f.sp * 1.3 + f.p * 2) + hide * (820 - f.y);
        const glow = f.a * (0.55 + 0.45 * Math.sin(t * (1.4 + f.sp) + f.p));
        const el = els[idx];
        el.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
        el.setAttribute('opacity', glow.toFixed(3));
      });
    },
  };
});
