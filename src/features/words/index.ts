import '../../ui/classroom.css';
// 교실 말 카드: 그림말을 눌러 화면 가득 보여 주고 읽어 준다
import type { AppContext, FeatureModule } from '../../core/registry';
import type { LangCode } from '../../core/types';
import { h } from '../../core/dom';
import { isObj, readTool, writeTool } from '../../core/tools';
import { browserSynth, speak, voiceFor } from '../../ui/speech';
import { iconEl } from '../../ui/icons';
import { translate } from '../../i18n/phrasebook';
import { renderMulti } from '../../i18n/multi';
import { LANGUAGES } from '../../i18n/languages';
import { button, openDialog, segmented, toolFrame } from '../../ui/tool';
import { fitBox, keepFit, keyBusy } from '../jobs/fit';
import { GROUPS, MAX_MINE, PER_SCREEN, WORDS, parseMine, searchWords, type MyWord, type Word, type WordGroup } from './data';
import { PIC_NAMES, wordIcon } from './pics';
import './words.css';

type Tab = WordGroup | 'mine';
const TABS: readonly (readonly [Tab, string])[] = [...GROUPS, ['mine', '우리 반 카드']];
const parse = (raw: unknown): { group: Tab; mine: MyWord[] } => {
  const o = isObj(raw) ? raw : {};
  return { group: TABS.find(g => g[0] === o.group)?.[0] ?? 'help', mine: parseMine(o.mine) };
};

export function mountWords(el: HTMLElement, ctx: AppContext, o: { synth?: SpeechSynthesis } = {}): () => void {
  const synth = o.synth ?? browserSynth();
  let { group, mine } = readTool(ctx, 'words', parse);
  let shown: Word[] = [];
  let open: Word | null = null;
  let page = 0;
  let quiz = false;    // 가리고 맞히기: 그림만 보이고, 누르면 답이 나온다
  let answer = false;
  let closeDialog = () => {};
  const { root, bar, stage } = toolFrame('words', 'globe', '교실 말 카드', ctx);
  const find = h('input', { type: 'search', placeholder: '낱말 찾기', ariaLabel: '낱말 찾기', oninput: () => { open = null; page = 0; draw(); } });
  const tabs = h('div', { className: 'wd-tabs' });
  const quizBtn = button('가리고 맞히기', () => { quiz = !quiz; answer = false; draw(); }, { icon: 'question', action: 'quiz' });
  const pager = h('div', { className: 'wd-pages' });
  bar.append(tabs, find);
  const foot = h('footer', { className: 'wd-foot' }, quizBtn, pager);
  root.append(foot);
  el.append(root);

  const store = () => writeTool(ctx, 'words', { group, ...(mine.length ? { mine } : {}) });
  const myWords = (): Word[] => mine.map(x => ({ ...x, group: 'mine' }));
  function show(w: Word | null): void {
    synth?.cancel();
    const from = open;
    open = w; answer = false;
    if (w) page = Math.floor(shown.indexOf(w) / PER_SCREEN);
    draw();
    stage.querySelector<HTMLElement>(w ? '[data-action="close"]' : `[data-word="${from?.id}"]`)?.focus();
  }
  const step = (by: number) => { if (open) show(shown[(shown.indexOf(open) + by + shown.length) % shown.length]); };

  // 카드 만들기·고치기 창
  function edit(word?: MyWord): void {
    let icon = word?.icon ?? 'star';
    const ko = h('input', { value: word?.ko ?? '', placeholder: '한국어 (예: 색종이)', maxLength: 30, dataset: { field: 'word-ko' } });
    const trs = ctx.langs().map(code => h('input', { value: word?.tr[code] ?? '', lang: code, dataset: { tr: code }, placeholder: `${LANGUAGES.find(l => l.code === code)?.name ?? code} (선택)` }));
    const pics = h('div', { className: 'wd-pics' });
    const drawPics = () => pics.replaceChildren(...PIC_NAMES.map((n, i) => {
      const b = h('button', { type: 'button', className: n === icon ? 'selected' : '', ariaLabel: `그림 ${i + 1}`, dataset: { pic: n }, onclick: () => { icon = n; drawPics(); pics.querySelector<HTMLElement>(`[data-pic="${n}"]`)?.focus(); } }, wordIcon(n));
      b.setAttribute('aria-pressed', String(n === icon));
      return b;
    }));
    drawPics();
    const save = () => {
      if (!ko.value.trim()) return ko.focus();
      // 이미 아는 문장이면 번역을 채워 준다
      const known = translate(ctx.store.get(), ko.value.trim()).tr;
      const tr = { ...word?.tr, ...Object.fromEntries(trs.map(i => [i.dataset.tr!, i.value.trim() || (word ? '' : known[i.dataset.tr!] ?? '')])) };
      const next = { id: word?.id ?? `my-${crypto.randomUUID()}`, icon, ko: ko.value.trim(), tr: Object.fromEntries(Object.entries(tr).filter(([, v]) => v)) };
      mine = word ? mine.map(x => (x.id === word.id ? next : x)) : [...mine, next];
      done();
    };
    const done = () => { closeDialog(); group = 'mine'; open = null; find.value = ''; store(); draw(); };
    ko.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) save(); };
    closeDialog = openDialog(word ? '카드 고치기' : '카드 만들기', h('div', { className: 'row' }, ko, ...trs), pics,
      h('div', { className: 'actions' }, word ? button('지우기', () => { if (confirm(`"${word.ko}" 카드를 지울까요?`)) { mine = mine.filter(x => x.id !== word.id); done(); } }, { kind: 'danger', action: 'delete-word' }) : '',
        button('취소', () => closeDialog(), { kind: 'quiet' }), button('저장', save, { kind: 'primary', icon: 'check', action: 'save-word' })));
  }

  function draw(): void {
    const q = find.value.trim();
    shown = q ? searchWords(q, myWords()) : group === 'mine' ? myWords() : WORDS.filter(w => w.group === group);
    quizBtn.setAttribute('aria-pressed', String(quiz));
    quizBtn.classList.toggle('on', quiz);
    tabs.replaceChildren(segmented('묶음', TABS, (q ? '' : group) as Tab, v => {
      group = v; open = null; find.value = ''; page = 0; store(); draw();
    }));
    root.classList.toggle('wd-quiz', quiz);
    pager.replaceChildren();
    foot.hidden = !!open;
    if (open) return drawBig(open);
    foot.prepend(quizBtn);
    stage.className = 'tool-stage wd-grid';
    const adding = !q && group === 'mine' && mine.length < MAX_MINE; // 만들기 카드도 한 칸
    const pages = Math.max(1, Math.ceil((shown.length + (adding ? 1 : 0)) / PER_SCREEN));
    page = Math.min(page, pages - 1);
    const now = shown.slice(page * PER_SCREEN, (page + 1) * PER_SCREEN);
    if (!shown.length && !adding) { stage.replaceChildren(h('p', { className: 'wd-none' }, '찾는 낱말이 없어요. 다른 말로 찾아 주세요.')); return; }
    stage.replaceChildren(...now.map(w => h('button', { type: 'button', className: `wd-card hand wd-${w.group}`, dataset: { word: w.id }, ariaLabel: quiz ? '그림 보고 맞히기' : null, onclick: () => show(w) } as object,
      wordIcon(w.icon), quiz ? '' : renderMulti(w, ctx.langs()))),
      adding && page === pages - 1 ? h('button', { type: 'button', className: 'wd-card wd-add hand', dataset: { action: 'add-word' }, onclick: () => edit() }, iconEl('plus'), h('div', { className: 'multi' }, h('div', { className: 'ko' }, '카드 만들기'))) : '');
    if (pages > 1) pager.append(button('◀', () => { page = (page + pages - 1) % pages; draw(); }, { action: 'page-prev', title: '앞 쪽' }), `${page + 1} / ${pages}`,
        button('▶', () => { page = (page + 1) % pages; draw(); }, { action: 'page-next', title: '뒤 쪽' }));
    fit();
  }

  function drawBig(w: Word): void {
    const talk = (lang: LangCode | 'ko', label: string, text: string) => {
      const b = button(label, () => speak(synth, text, lang), { icon: 'speaker', action: `speak-${lang}`, kind: lang === 'ko' ? 'primary' : undefined });
      b.title = `${label} 듣기`;
      return b;
    };
    const voices = [
      ...(voiceFor(synth, 'ko') ? [talk('ko', '한국어', w.ko)] : []),
      ...ctx.langs().filter(l => w.tr[l] && voiceFor(synth, l)).map(l => { const b = talk(l, LANGUAGES.find(x => x.code === l)?.name ?? l, w.tr[l]); b.lang = l; return b; }),
    ];
    const hidden = quiz && !answer;
    const mineWord = mine.find(x => x.id === w.id);
    stage.className = 'tool-stage wd-big-stage';
    stage.replaceChildren(
      h('div', { className: `wd-big hand wd-${w.group}`, title: hidden ? '누르면 답 보기' : '누르면 모두 보기', onclick: () => (hidden ? reveal() : show(null)) }, wordIcon(w.icon),
        hidden ? h('div', { className: 'multi wd-hidden' }, h('div', { className: 'ko' }, '무엇일까요?')) : renderMulti(w, ctx.langs())),
      h('div', { className: 'wd-controls' },
        quizBtn, button('모두 보기', () => show(null), { icon: 'grid', action: 'close' }),
        button('이전', () => step(-1), { action: 'prev' }), button('다음', () => step(1), { action: 'next' }),
        ...(hidden ? [button('답 보기', reveal, { kind: 'primary', icon: 'check', action: 'answer' })] : voices),
        mineWord && !hidden ? button('고치기', () => edit(mineWord), { icon: 'pencil', action: 'edit-word' }) : ''));
    fit();
  }
  function reveal(): void { answer = true; if (open) drawBig(open); stage.querySelector<HTMLElement>('[data-action="next"]')?.focus(); }
  function fit(): void {
    // 카드 글씨는 가장 긴 낱말에 맞춰 모두 같은 크기로
    const all = [...stage.querySelectorAll<HTMLElement>('.wd-card, .wd-big')];
    all.forEach(c => fitBox(c, open ? 1.6 : 1.1, 0.7));
    const min = Math.min(...all.map(c => Number(c.style.getPropertyValue('--fit'))));
    all.forEach(c => c.style.setProperty('--fit', String(min)));
  }

  // Esc: 모두 보기, 좌우: 앞뒤 낱말, Space: 답 보기, 한국어로 읽기
  const onKey = (e: KeyboardEvent) => {
    if (!open || keyBusy(e)) return;
    if (e.key === 'Escape') show(null);
    else if (e.key === 'ArrowLeft') step(-1);
    else if (e.key === 'ArrowRight') step(1);
    else if (e.key === ' ') { e.preventDefault(); if (quiz && !answer) reveal(); else speak(synth, open.ko, 'ko'); }
  };
  // 목소리 목록은 브라우저가 늦게 준다
  const onVoices = () => { if (open) drawBig(open); };
  document.addEventListener('keydown', onKey);
  synth?.addEventListener?.('voiceschanged', onVoices);
  draw();
  const stopFit = keepFit(fit);
  return () => {
    closeDialog(); stopFit(); synth?.cancel(); synth?.removeEventListener?.('voiceschanged', onVoices);
    document.removeEventListener('keydown', onKey); root.remove();
  };
}

export default { mount: (el, ctx) => mountWords(el, ctx) } satisfies FeatureModule;
