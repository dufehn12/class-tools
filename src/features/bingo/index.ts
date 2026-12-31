import '../../ui/classroom.css';
import { classFriend } from '../../ui/tool';
// 빙고: 숫자나 낱말을 하나씩 뽑고 나온 것을 모아 보여 준다. 아이들 판은 인쇄하거나 공책에 그려 쓴다
import type { AppContext, FeatureModule } from '../../core/registry';
import type { Translatable } from '../../core/types';
import type { Rnd } from '../../core/roster';
import { h } from '../../core/dom';
import { splitWords } from '../../core/lines';
import { readTool, writeTool } from '../../core/tools';
import { renderMulti } from '../../i18n/multi';
import { button, openDialog, segmented, soundButton, toolFrame } from '../../ui/tool';
import { playSound } from '../../ui/sound';
import { bindKeys, reducedMotion } from '../score/keys';
import { draw, itemsOf, makeCard, MAXES, parseBingo, WORD_LEN, WORDS_MAX } from './model';
import '../../ui/foot.css';
import './bingo.css';

const T = {
  end: { ko: '모두 나왔어요', tr: { ru: 'Это всё!', vi: 'Hết rồi!' } },
} satisfies Record<string, Translatable>;
const ready = (n: number, word: boolean): Translatable => (word
  ? { ko: `빙고 판 ${n}×${n}에 낱말을 골라 써요`, tr: { ru: `Впиши слова в поле ${n}×${n}`, vi: `Viết từ vào bảng ${n}×${n}` } }
  : { ko: `빙고 판 ${n}×${n}에 수를 골라 써요`, tr: { ru: `Впиши числа в поле ${n}×${n}`, vi: `Viết số vào bảng ${n}×${n}` } });
const SPIN_MS = 600;

export function mountBingo(el: HTMLElement, ctx: AppContext, rnd: Rnd = Math.random): () => void {
  const s = readTool(ctx, 'bingo', parseBingo);
  const save = () => writeTool(ctx, 'bingo', s);
  const { root, bar, stage } = toolFrame('bingo', 'bingo', '빙고', ctx);
  let timer = 0;
  let closeDialog = () => {};
  let clearPrint = () => {};
  let paint = () => {};
  let go = () => {};

  const canReset = () => !s.called.length || confirm('지금까지 나온 것을 비우고 새로 시작할까요?');
  const restart = () => { s.called = []; save(); build(); };

  function wordsDialog() {
    const area = h('textarea', { rows: 10, value: s.words.join('\n'), placeholder: '봄\n여름\n가을', dataset: { field: 'words' } });
    const note = h('p', { className: 'hint', role: 'status' }, `한 줄에 한 낱말씩 ${WORDS_MAX}개까지 적어요. 쉼표로 이어 써도 돼요. ${s.size}×${s.size} 판에는 ${s.size * s.size}개가 넘으면 좋아요.`);
    closeDialog = openDialog('빙고 낱말', note, area, h('div', { className: 'actions' }, button('취소', () => closeDialog(), { kind: 'quiet' }),
      button('저장', () => {
        const list = splitWords(area.value, WORD_LEN, WORDS_MAX);
        if (list.length < 9) { note.textContent = '낱말을 9개 넘게 적어 주세요 (3×3 판을 채울 만큼).'; area.focus(); return; }
        s.words = list; s.kind = 'word';
        s.called = s.called.filter(x => list.includes(x)); // 고친 뒤에도 남은 낱말은 그대로
        save(); closeDialog(); build();
      }, { kind: 'primary', icon: 'check', action: 'save-words' })));
  }

  function printDialog() {
    const all = ctx.store.get().roster.length || 24;
    const count = h('input', { type: 'number', min: '1', max: '40', value: String(all), dataset: { field: 'count' } });
    const blank = h('input', { type: 'checkbox', dataset: { field: 'blank' } });
    closeDialog = openDialog('빙고 판 인쇄', h('p', { className: 'hint' }, 'A4 한 장에 네 판씩 나와요. 판마다 자리가 달라요.'),
      h('div', { className: 'row' }, h('label', {}, count, ' 판')), h('div', { className: 'row' }, h('label', {}, blank, ' 빈 판으로 (아이들이 직접 써요)')),
      h('div', { className: 'actions' }, button('취소', () => closeDialog(), { kind: 'quiet' }), button('인쇄', () => {
        const n = Math.min(40, Math.max(1, Math.floor(Number(count.value)) || 1));
        closeDialog();
        printCards(n, blank.checked);
      }, { kind: 'primary', icon: 'print', action: 'print-go' })));
  }

  function printCards(n: number, blank: boolean) {
    clearPrint();
    const items = blank ? [] : itemsOf(s);
    const sheet = h('div', { className: 'bingo-print' }, ...Array.from({ length: n }, () =>
      h('section', { className: `bingo-card s${s.size}` }, h('p', {}, h('b', {}, '빙고'), '이름:'),
        h('div', {}, ...makeCard(items, s.size, rnd).map(x => h('span', { className: x.length > 4 ? 'long' : '' }, x))))));
    clearPrint = () => { sheet.remove(); window.removeEventListener('afterprint', clearPrint); };
    document.body.append(sheet);
    window.addEventListener('afterprint', clearPrint);
    window.print();
  }

  function build() {
    clearTimeout(timer); timer = 0;
    const items = itemsOf(s);
    bar.replaceChildren(
      segmented('종류', [['number', '숫자'], ['word', '낱말']] as const, s.kind, v => {
        if (v === s.kind) return;
        if (v === 'word' && !s.words.length) return wordsDialog();
        if (!canReset()) return;
        s.kind = v; restart();
      }),
      ...(s.kind === 'number' ? [segmented('수 범위', MAXES.map(n => [String(n), `1~${n}`] as const), String(s.max), v => { if (Number(v) !== s.max && canReset()) { s.max = Number(v); restart(); } })]
        : [button('낱말 고치기', wordsDialog, { icon: 'pencil', action: 'words' })]),
      segmented('판 크기', [['3', '3×3'], ['4', '4×4'], ['5', '5×5']] as const, String(s.size) as '3', v => { s.size = Number(v) as 3; save(); build(); }),
      button('판 인쇄', printDialog, { icon: 'print', action: 'print' }), soundButton(ctx));

    const now = h('div', { className: 'bingo-now hand focal' });
    now.setAttribute('role', 'status');
    const main = button('하나 뽑기', () => go(), { kind: 'primary', icon: 'dice', action: 'draw' });
    const cells = items.map(x => h('button', { type: 'button', className: 'bingo-cell', dataset: { item: x }, title: '누르면 나온 것으로 표시하거나 지워요', onclick: () => {
      if (timer) return;
      s.called = s.called.includes(x) ? s.called.filter(c => c !== x) : [...s.called, x];
      save(); paint();
    } }, x));
    const grid = h('div', { className: `bingo-grid hand ${s.kind}` }, ...cells);
    const cols = s.kind === 'number' ? (s.max === 25 ? 5 : 7) : items.length > 30 ? 5 : items.length > 16 ? 4 : 3;
    grid.style.setProperty('--cols', String(cols));
    grid.style.setProperty('--rows', String(Math.ceil(items.length / cols)));
    const undo = button('되돌리기', () => { if (timer) return; s.called.pop(); save(); paint(); }, { icon: 'undo', action: 'undo' });
    const reset = button('새 판 시작', () => { if (canReset()) restart(); }, { action: 'reset' });
    const count = h('span', {});
    stage.replaceChildren(h('div', { className: 'bingo-main' }, h('div', { className: 'bingo-left' }, now, main), grid),
      h('div', { className: 'foot' }, undo, reset, count, h('span', { className: 'foot-note' }, '아이들이 부른 것은 오른쪽 칸을 눌러 표시해요')));

    paint = () => {
      const last = s.called.at(-1);
      now.replaceChildren(...(last ? [] : [classFriend(ctx, 'play', 'bingo')]), last ? h('strong', { className: last.length > 3 ? 'long' : '' }, last) : renderMulti(ready(s.size, s.kind === 'word'), ctx.langs(), 'bingo-ready'));
      if (last && s.called.length === items.length) now.append(renderMulti(T.end, ctx.langs(), 'bingo-end'));
      cells.forEach((c, i) => {
        const on = s.called.includes(items[i]);
        c.classList.toggle('on', on);
        c.classList.toggle('last', items[i] === last);
        c.setAttribute('aria-pressed', String(on));
      });
      main.disabled = s.called.length === items.length;
      undo.disabled = reset.disabled = !s.called.length;
      count.textContent = `${s.called.length} / ${items.length}`;
    };
    go = () => {
      const x = draw(s, rnd);
      if (timer || x === null) return;
      const end = () => { timer = 0; now.classList.remove('spin'); s.called.push(x); save(); playSound(ctx, 'pop'); paint(); };
      if (reducedMotion()) return end();
      main.disabled = true;
      now.classList.add('spin');
      now.replaceChildren(h('strong', {}, '?'));
      timer = window.setTimeout(end, SPIN_MS);
    };
    paint();
  }

  build();
  el.replaceChildren(root);
  const unbind = bindKeys(root, () => ({ space: () => go(), undo: () => { if (!timer && s.called.length) { s.called.pop(); save(); paint(); } } }));
  return () => { unbind(); clearTimeout(timer); clearPrint(); closeDialog(); el.replaceChildren(); };
}

export default { mount: (el, ctx) => mountBingo(el, ctx) } satisfies FeatureModule;
