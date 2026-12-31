import '../../ui/classroom.css';
// 수 배열판: 1~100 칠하기·뛰어 세기·가리고 맞히기, 곱셈구구와 묶음 그림
import type { AppContext, FeatureModule } from '../../core/registry';
import type { Translatable } from '../../core/types';
import { h } from '../../core/dom';
import { readTool, writeTool } from '../../core/tools';
import { renderMulti } from '../../i18n/multi';
import { button, segmented, toolFrame } from '../../ui/tool';
import { bindKeys } from '../score/keys';
import { COLORS, multiples, parseNumbers, toggleMultiples } from './model';
import '../../ui/foot.css';
import './numbers.css';

const COLOR_NAMES = { pink: '분홍', butter: '노랑', sky: '하늘' };
const groupsText = (n: number, k: number): Translatable => ({ ko: `${n}씩 ${k}묶음`, tr: { ru: `Групп: ${k}, по ${n}`, vi: `${k} nhóm, mỗi nhóm ${n}` } });

export function mountNumbers(el: HTMLElement, ctx: AppContext): () => void {
  const s = readTool(ctx, 'numbers', parseNumbers);
  const save = () => writeTool(ctx, 'numbers', s);
  const { root, bar, stage } = toolFrame('numbers', 'numbers', '수 배열판', ctx);
  let hiding = false;            // 100칸: 누르면 가리기
  let covered = new Set<number>(); // 100칸: 가린 수
  let open = new Set(multiples(1, 9)); // 곱셈구구: 답이 보이는 줄
  let row = 1;                   // 곱셈구구: 그림으로 보는 줄
  let space = () => {};

  function buildHundred() {
    const cells = Array.from({ length: 100 }, (_, i) => h('button', { type: 'button', className: 'num-cell', dataset: { n: String(i + 1) }, onclick: () => {
      const n = i + 1;
      if (covered.has(n)) covered.delete(n);
      else if (hiding) covered.add(n);
      else { if (s.marks[n] === s.color) delete s.marks[n]; else s.marks[n] = s.color; save(); }
      paint();
    } }));
    const paint = () => cells.forEach((c, i) => {
      const n = i + 1, off = covered.has(n);
      c.className = `num-cell ${off ? 'off' : s.marks[n] ?? ''}`;
      c.textContent = off ? '' : String(n);
      c.setAttribute('aria-label', off ? '가린 수' : `${n}${s.marks[n] ? ` ${COLOR_NAMES[s.marks[n]]}` : ''}`);
    });
    const skips = h('div', { className: 'num-skips' }, ...[2, 3, 4, 5, 6, 7, 8, 9, 10].map(n =>
      button(`${n}씩`, () => { toggleMultiples(s, n); save(); paint(); }, { action: `skip-${n}`, title: `${n}씩 뛰어 센 수 칠하기` })));
    const side = h('div', { className: 'num-side hand' },
      h('h2', {}, '누르면'), segmented('누르면', [['mark', '칠하기'], ['hide', '가리기']] as const, hiding ? 'hide' : 'mark', v => { hiding = v === 'hide'; build(); }),
      h('h2', {}, '색'), h('div', { className: 'num-colors' }, ...COLORS.map(c => {
        const b = h('button', { type: 'button', className: c, title: COLOR_NAMES[c], ariaLabel: COLOR_NAMES[c], dataset: { color: c }, onclick: () => { s.color = c; hiding = false; save(); build(); } });
        b.setAttribute('aria-pressed', String(s.color === c));
        return b;
      })),
      h('h2', {}, '뛰어 세기'), skips);
    stage.replaceChildren(h('div', { className: 'num-main' }, h('div', { className: 'num-hundred hand focal' }, ...cells), side),
      h('div', { className: 'foot' },
        button('모두 가리기', () => { covered = new Set(multiples(1)); paint(); }, { action: 'cover' }),
        button('모두 보기', () => { covered.clear(); paint(); }, { action: 'uncover' }),
        button('색 지우기', () => { s.marks = {}; save(); paint(); }, { icon: 'trash', action: 'clear' }),
        h('span', { className: 'foot-note' }, '가린 칸을 누르면 수가 나와요')));
    space = () => {};
    paint();
  }

  function buildTimes() {
    const rows = multiples(1, 9).map(k => {
      const on = open.has(k);
      return h('button', { type: 'button', className: `times-row ${k === row ? 'now' : ''}`, dataset: { k: String(k) }, title: '누르면 그림으로 보여 주고, 한 번 더 누르면 답을 가리거나 보여요',
        onclick: () => { if (k === row) { if (on) open.delete(k); else open.add(k); } row = k; build(); } },
        h('span', {}, `${s.dan} × ${k} =`), h('b', { className: on ? '' : 'off' }, on ? String(s.dan * k) : '?'));
    });
    const groups = h('div', { className: 'times-groups' }, ...Array.from({ length: row }, () => {
      const g = h('div', { className: 'times-group' }, ...Array.from({ length: s.dan }, () => h('i')));
      g.style.setProperty('--n', String(s.dan > 4 ? Math.ceil(s.dan / 2) : s.dan));
      return g;
    }));
    const all = open.size === 9;
    stage.replaceChildren(h('div', { className: 'times-main' }, h('div', { className: 'times-list hand' }, ...rows),
      h('div', { className: 'times-pic hand focal' }, renderMulti(groupsText(s.dan, row), ctx.langs(), 'times-title'), groups,
        h('p', { className: 'times-eq' }, `${s.dan} × ${row} = `, h('b', {}, open.has(row) ? String(s.dan * row) : '?')))),
      h('div', { className: 'foot' }, button(all ? '답 모두 가리기' : '답 모두 보기', () => { open = new Set(all ? [] : multiples(1, 9)); build(); }, { action: 'toggle-all' }),
        h('span', { className: 'foot-note' }, 'Space 키: 가린 답을 위에서부터 하나씩 보여 줘요')));
    space = () => { const k = multiples(1, 9).find(x => !open.has(x)); if (k) { open.add(k); row = k; build(); } };
  }

  function build() {
    bar.replaceChildren(segmented('화면 고르기', [['hundred', '1~100'], ['times', '곱셈구구']] as const, s.tab, v => { s.tab = v; save(); build(); }),
      ...(s.tab === 'times' ? [segmented('단', [2, 3, 4, 5, 6, 7, 8, 9].map(n => [String(n), `${n}단`] as const), String(s.dan), v => { s.dan = Number(v); row = 1; save(); build(); })] : []));
    if (s.tab === 'times') buildTimes(); else buildHundred();
  }

  build();
  el.replaceChildren(root);
  const unbind = bindKeys(root, () => ({ space: () => space() }));
  return () => { unbind(); el.replaceChildren(); };
}

export default { mount: mountNumbers } satisfies FeatureModule;
