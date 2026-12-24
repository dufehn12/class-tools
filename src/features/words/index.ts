// 교실 말 카드: 그림말을 눌러 화면 가득 보여 주고 읽어 준다
import type { AppContext, FeatureModule } from '../../core/registry';
import type { LangCode } from '../../core/types';
import { h } from '../../core/dom';
import { readTool, writeTool } from '../../core/tools';
import { renderMulti } from '../../i18n/multi';
import { LANGUAGES } from '../../i18n/languages';
import { button, segmented, toolFrame } from '../../ui/tool';
import { fitBox, keepFit, keyBusy } from '../jobs/fit';
import { GROUPS, PER_SCREEN, WORDS, searchWords, type Word, type WordGroup } from './data';
import { wordIcon } from './pics';
import './words.css';

const parseGroup = (raw: unknown): WordGroup => GROUPS.find(g => g[0] === (raw as { group?: unknown } | null | undefined)?.group)?.[0] ?? 'help';

export function mountWords(el: HTMLElement, ctx: AppContext, o: { synth?: SpeechSynthesis } = {}): () => void {
  const synth = o.synth ?? (globalThis as { speechSynthesis?: SpeechSynthesis }).speechSynthesis;
  let group = readTool(ctx, 'words', parseGroup);
  let shown: Word[] = [];
  let open: Word | null = null;
  const { root, bar, stage } = toolFrame('words', 'globe', '교실 말 카드');
  const find = h('input', { type: 'search', placeholder: '낱말 찾기', ariaLabel: '낱말 찾기', oninput: () => { open = null; draw(); } });
  const tabs = h('div', { className: 'wd-tabs' });
  bar.append(tabs, find);
  el.append(root);

  const voiceFor = (lang: string) => synth?.getVoices().find(v => v.lang.toLowerCase().replace('_', '-').split('-')[0] === lang);
  function speak(text: string, lang: string): void {
    const voice = voiceFor(lang);
    if (!synth || !voice) return;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice; u.lang = voice.lang; u.rate = 0.8;
    synth.speak(u);
  }
  function show(w: Word | null): void {
    synth?.cancel();
    const from = open;
    open = w;
    draw();
    stage.querySelector<HTMLElement>(w ? '[data-action="close"]' : `[data-word="${from?.id}"]`)?.focus();
  }
  const step = (by: number) => { if (open) show(shown[(shown.indexOf(open) + by + shown.length) % shown.length]); };

  function draw(): void {
    const q = find.value.trim();
    shown = (q ? searchWords(q) : WORDS.filter(w => w.group === group)).slice(0, PER_SCREEN);
    tabs.replaceChildren(segmented('묶음', GROUPS, (q ? '' : group) as WordGroup, v => {
      group = v; open = null; find.value = ''; writeTool(ctx, 'words', { group }); draw();
    }));
    if (open) return drawBig(open);
    stage.className = 'tool-stage wd-grid';
    if (!shown.length) { stage.replaceChildren(h('p', { className: 'wd-none' }, '찾는 낱말이 없어요. 다른 말로 찾아 주세요.')); return; }
    stage.replaceChildren(...shown.map(w => h('button', { type: 'button', className: `wd-card hand wd-${w.group}`, dataset: { word: w.id }, onclick: () => show(w) },
      wordIcon(w.icon), renderMulti(w, ctx.langs()))));
    fit();
  }

  function drawBig(w: Word): void {
    const talk = (lang: LangCode | 'ko', label: string, text: string) => {
      const b = button(label, () => speak(text, lang), { icon: 'speaker', action: `speak-${lang}`, kind: lang === 'ko' ? 'primary' : undefined });
      b.title = `${label} 듣기`;
      return b;
    };
    const voices = [
      ...(voiceFor('ko') ? [talk('ko', '한국어', w.ko)] : []),
      ...ctx.langs().filter(l => w.tr[l] && voiceFor(l)).map(l => { const b = talk(l, LANGUAGES.find(x => x.code === l)?.name ?? l, w.tr[l]); b.lang = l; return b; }),
    ];
    stage.className = 'tool-stage wd-big-stage';
    stage.replaceChildren(
      h('div', { className: `wd-big hand wd-${w.group}`, title: '누르면 모두 보기', onclick: () => show(null) }, wordIcon(w.icon), renderMulti(w, ctx.langs())),
      h('div', { className: 'wd-controls' },
        button('모두 보기', () => show(null), { icon: 'grid', action: 'close' }),
        button('이전', () => step(-1), { action: 'prev' }), button('다음', () => step(1), { action: 'next' }), ...voices));
    fit();
  }
  function fit(): void {
    // 카드 글씨는 가장 긴 낱말에 맞춰 모두 같은 크기로
    const all = [...stage.querySelectorAll<HTMLElement>('.wd-card, .wd-big')];
    all.forEach(c => fitBox(c, open ? 1.6 : 1.1, 0.7));
    const min = Math.min(...all.map(c => Number(c.style.getPropertyValue('--fit'))));
    all.forEach(c => c.style.setProperty('--fit', String(min)));
  }

  // Esc: 모두 보기, 좌우: 앞뒤 낱말, Space: 한국어로 읽기
  const onKey = (e: KeyboardEvent) => {
    if (!open || keyBusy(e)) return;
    if (e.key === 'Escape') show(null);
    else if (e.key === 'ArrowLeft') step(-1);
    else if (e.key === 'ArrowRight') step(1);
    else if (e.key === ' ') { e.preventDefault(); speak(open.ko, 'ko'); }
  };
  // 목소리 목록은 브라우저가 늦게 준다
  const onVoices = () => { if (open) drawBig(open); };
  document.addEventListener('keydown', onKey);
  synth?.addEventListener?.('voiceschanged', onVoices);
  draw();
  const stopFit = keepFit(fit);
  return () => {
    stopFit(); synth?.cancel(); synth?.removeEventListener?.('voiceschanged', onVoices);
    document.removeEventListener('keydown', onKey); root.remove();
  };
}

export default { mount: (el, ctx) => mountWords(el, ctx) } satisfies FeatureModule;
