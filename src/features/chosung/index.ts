import '../../ui/classroom.css';
import { classFriend } from '../../ui/tool';
// 초성 퀴즈: 첫소리만 보고 낱말 맞히기. 힌트는 한 글자씩, 정답에는 번역이 함께 나온다
import type { AppContext, FeatureModule } from '../../core/registry';
import type { Translatable } from '../../core/types';
import { shuffle, type Rnd } from '../../core/roster';
import { h } from '../../core/dom';
import { splitWords } from '../../core/lines';
import { readTool, writeTool } from '../../core/tools';
import { renderMulti } from '../../i18n/multi';
import { button, openDialog, soundButton, toolFrame } from '../../ui/tool';
import { playSound } from '../../ui/sound';
import { bindKeys } from '../score/keys';
import { chosungOf, deckOf, DECKS_MAX, NAME_LEN, nextHint, parseCho, WORD_LEN, WORDS_MAX } from './model';
import { DECKS } from './words';
import '../../ui/foot.css';
import './chosung.css';

const T = {
  ask: { ko: '무슨 낱말일까요?', tr: { ru: 'Какое это слово?', vi: 'Đây là từ gì?' } },
  end: { ko: '모두 풀었어요!', tr: { ru: 'Всё отгадали!', vi: 'Giải hết rồi!' } },
} satisfies Record<string, Translatable>;

// 기본 묶음에서 초성이 겹치는 낱말만 뜻으로 구별한다.
const clues: Record<string, Translatable> = {
  기린: { ko: '목이 아주 길어요', tr: { ru: 'У него очень длинная шея', vi: 'Cổ rất dài' } },
  고래: { ko: '바다에서 살아요', tr: { ru: 'Живёт в море', vi: 'Sống dưới biển' } },
  달걀: { ko: '닭이 낳아요', tr: { ru: 'Его снесла курица', vi: 'Do gà đẻ ra' } },
  당근: { ko: '주황색 뿌리채소예요', tr: { ru: 'Оранжевый корнеплод', vi: 'Là một loại củ màu cam' } },
};

export function mountChosung(el: HTMLElement, ctx: AppContext, rnd: Rnd = Math.random): () => void {
  const s = readTool(ctx, 'chosung', parseCho);
  const save = () => writeTool(ctx, 'chosung', s);
  const { root, bar, stage } = toolFrame('chosung', 'hangul', '초성 퀴즈', ctx);
  let deck = deckOf(s);
  let words: Translatable[] = [];
  let at = 0;
  let open = new Set<number>();
  let shown = false;
  let closeDialog = () => {};

  const start = () => { deck = deckOf(s); words = shuffle(deck.words, rnd); at = 0; open = new Set(); shown = false; build(); };
  const next = () => { at++; open = new Set(); shown = false; paint(); };
  const answer = () => { shown = true; playSound(ctx, 'pop'); paint(); };
  const go = () => { if (at >= words.length) start(); else if (shown) next(); else answer(); };

  function editDialog(id: string | null) {
    const my = s.mine.find(d => d.id === id);
    const name = h('input', { value: my?.name ?? '', maxLength: NAME_LEN, placeholder: '예: 국어 3단원', dataset: { field: 'name' } });
    const area = h('textarea', { rows: 9, value: my?.words.join('\n') ?? '', placeholder: '낱말\n낱말', dataset: { field: 'words' } });
    const note = h('p', { className: 'hint', role: 'status' }, '한 줄에 한 낱말씩 적어요. TV에 정답이 보이니 아이들이 오기 전에 만들어 주세요.');
    const actions = h('div', { className: 'actions' });
    if (my) actions.append(button('지우기', () => {
      if (!confirm(`'${my.name}' 묶음을 지울까요?`)) return;
      s.mine = s.mine.filter(d => d !== my); s.deck = DECKS[0].id;
      save(); closeDialog(); start();
    }, { kind: 'danger', icon: 'trash', action: 'delete-deck' }));
    actions.append(button('취소', () => closeDialog(), { kind: 'quiet' }), button('저장', () => {
      const list = splitWords(area.value, WORD_LEN, WORDS_MAX);
      if (!list.length) { note.textContent = '낱말을 하나 넘게 적어 주세요.'; area.focus(); return; }
      const deck = { id: my?.id ?? crypto.randomUUID(), name: name.value.trim() || my?.name || '내 낱말', words: list };
      if (my) s.mine[s.mine.indexOf(my)] = deck; else s.mine.push(deck);
      s.deck = deck.id;
      save(); closeDialog(); start();
    }, { kind: 'primary', icon: 'check', action: 'save-deck' }));
    closeDialog = openDialog(my ? '낱말 고치기' : '낱말 묶음 만들기', h('div', { className: 'row' }, h('label', {}, '이름 ', name)), note, area, actions);
  }

  let paint = () => {};
  function build() {
    const pick = h('select', { ariaLabel: '낱말 묶음', dataset: { field: 'deck' }, onchange: () => { s.deck = pick.value; save(); start(); } },
      ...[...DECKS, ...s.mine].map(d => h('option', { value: d.id, selected: d.id === s.deck }, d.name)));
    const add = button('묶음 만들기', () => editDialog(null), { icon: 'plus', action: 'new-deck' });
    add.disabled = s.mine.length >= DECKS_MAX;
    bar.replaceChildren(pick, ...(s.mine.some(d => d.id === s.deck) ? [button('고치기', () => editDialog(s.deck), { icon: 'pencil', action: 'edit-deck' })] : []), add, soundButton(ctx));

    const box = h('div', { className: 'cho-box hand focal' });
    box.setAttribute('role', 'status');
    const hint = button('힌트', () => { const i = nextHint(words[at].ko, open); if (i >= 0) { open.add(i); playSound(ctx, 'tick'); paint(); } }, { icon: 'search', action: 'hint' });
    const main = button('', go, { kind: 'primary', action: 'go' });
    const skip = button('건너뛰기', next, { action: 'skip' });
    const count = h('span', {});
    stage.replaceChildren(box, h('div', { className: 'cho-go' }, hint, main, skip),
      h('div', { className: 'foot' }, count, button('처음부터 섞기', start, { icon: 'undo', action: 'restart' }), h('span', { className: 'foot-note' }, 'Space 키로 낱말 보기 · 다음 문제')));

    paint = () => {
      const word = words[at];
      hint.disabled = !word || shown || nextHint(word.ko, open) < 0;
      skip.disabled = !word || shown;
      main.textContent = !word ? '다시 하기' : shown ? '다음 문제' : '준비한 낱말 보기';
      count.textContent = word ? `${at + 1} / ${words.length}` : `${words.length}문제 끝`;
      if (!word) { box.replaceChildren(classFriend(ctx, 'play', 'chosung'), renderMulti(T.end, ctx.langs(), 'cho-end')); return; }
      const letters = [...word.ko];
      const tiles = h('div', { className: 'cho-tiles' }, ...letters.map((c, i) => (c === ' ' ? h('span', { className: 'gap' })
        : h('span', { className: `cho-tile ${shown || open.has(i) ? 'open' : ''}` }, shown || open.has(i) ? c : chosungOf(c)))));
      tiles.style.setProperty('--n', String(Math.max(3, letters.length)));
      // 정답에는 낱말의 번역만 아래에 붙인다 (한국어는 이미 크게 있다)
      const clue = DECKS.includes(deck) ? clues[word.ko] : undefined;
      const under = renderMulti(shown ? word : clue ?? T.ask, ctx.langs(), `cho-under ${shown ? 'answer' : ''}`);
      box.replaceChildren(h('strong', { className: 'cho-topic' }, deck.name), tiles, under);
    };
    paint();
  }

  start();
  el.replaceChildren(root);
  const unbind = bindKeys(root, () => ({ space: go }));
  return () => { unbind(); closeDialog(); el.replaceChildren(); };
}

export default { mount: (el, ctx) => mountChosung(el, ctx) } satisfies FeatureModule;
