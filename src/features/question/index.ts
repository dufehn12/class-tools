import '../../ui/classroom.css';
// 오늘의 질문: 아침 이야기 나누기에 쓰는 큰 질문 카드와 대답 문장 틀
import type { AppContext, FeatureModule } from '../../core/registry';
import { h } from '../../core/dom';
import { shuffle, type Rnd } from '../../core/roster';
import { readTool, writeTool } from '../../core/tools';
import { renderMulti } from '../../i18n/multi';
import { translate } from '../../i18n/phrasebook';
import { button, openDialog, segmented, toolFrame } from '../../ui/tool';
import { browserSynth, speak, voiceFor } from '../../ui/speech';
import { dayNumber, lessonFriend, mascotSvg } from '../../ui/mascots';
import { fitBox, keepFit, keyBusy } from '../jobs/fit';
import { KINDS, QUESTIONS, cleanMine, parseQuestion, type Question, type Saved } from './data';
import './question.css';

const FRAME = { ko: '이렇게 말해 봐요', tr: { ru: 'Можно ответить так', vi: 'Em có thể trả lời thế này' } };

export function mountQuestion(el: HTMLElement, ctx: AppContext, o: { now?: () => Date; rnd?: Rnd; synth?: SpeechSynthesis } = {}): () => void {
  const now = o.now ?? (() => new Date()), synth = o.synth ?? browserSynth();
  const { root, bar, stage } = toolFrame('question', 'chat', '오늘의 질문', ctx);
  el.append(root);
  let saved = readTool(ctx, 'question', parseQuestion);
  let closeDialog = () => {};
  const save = (v: Partial<Saved>) => { saved = { ...saved, ...v }; writeTool(ctx, 'question', saved); };
  const mine = (): Question[] => saved.mine.map((ko, i) => ({ ...translate(ctx.store.get(), ko), id: `mine-${i}`, kind: 'mine', frame: '' }));
  const pool = () => (saved.tab === 'mine' ? mine() : saved.tab === 'all' ? [...QUESTIONS, ...mine()] : QUESTIONS.filter(x => x.kind === saved.tab));
  // 처음 보이는 것은 날마다 정해진 하나. 넘기면 한 바퀴 도는 동안 겹치지 않게 섞은 순서로 나온다
  let order: Question[] = [], at = 0;
  const start = () => {
    const list = pool();
    const first = list[dayNumber(now()) % Math.max(1, list.length)];
    order = first ? [first, ...shuffle(list.filter(x => x !== first), o.rnd)] : [];
    at = 0;
  };
  const step = (n: number) => { if (order.length) { synth?.cancel(); at = (at + n + order.length) % order.length; draw(); } };

  const edit = () => {
    const area = h('textarea', { rows: 10, value: saved.mine.join('\n'), placeholder: '예: 오늘 배우고 싶은 것은 무엇인가요?', ariaLabel: '우리 반 질문', dataset: { field: 'questions' } });
    closeDialog = openDialog('우리 반 질문', h('p', { className: 'hint' }, "한 줄에 질문 하나씩 적어요. 번역은 설정의 '우리 반 번역'에서 넣을 수 있어요."), area,
      h('div', { className: 'actions' }, button('취소', () => closeDialog(), { kind: 'quiet' }),
        button('저장', () => { save({ mine: cleanMine(area.value.split('\n')) }); if (saved.mine.length) save({ tab: 'mine' }); closeDialog(); start(); draw(); }, { kind: 'primary', icon: 'check', action: 'save-questions' })));
  };

  function draw(): void {
    const tabs = [['all', '모두'], ...KINDS, ['mine', '우리 반']] as readonly (readonly [Saved['tab'], string])[];
    bar.replaceChildren(segmented('묶음', tabs, saved.tab, v => { save({ tab: v }); start(); draw(); }), button('질문 적기', edit, { icon: 'pencil', action: 'edit-questions' }));
    const item = order[at];
    if (!item) {
      stage.replaceChildren(h('div', { className: 'tool-empty' }, h('p', {}, '우리 반 질문을 적어 주세요.'), button('질문 적기', edit, { kind: 'primary', icon: 'pencil' })));
      return;
    }
    const art = h('div', { className: 'qs-art' });
    art.innerHTML = mascotSvg(lessonFriend(ctx.store.get().mascot, now(), 'question'), { pose: 'sit' }); // 우리가 넣어 둔 그림 파일뿐이라 안전하다
    const frameOn = saved.frame && !!item.frame;
    const frameBtn = button('대답 틀', () => { save({ frame: !saved.frame }); draw(); }, { icon: saved.frame ? 'check' : 'chat', action: 'frame', title: '대답 문장 틀 보이기' });
    frameBtn.setAttribute('aria-pressed', String(saved.frame));
    stage.replaceChildren(
      h('section', { className: 'qs-card hand focal', ariaLive: 'polite' }, h('div', { className: 'qs-text' }, renderMulti(item, ctx.langs())), art),
      frameOn ? h('section', { className: 'qs-frame hand' }, renderMulti(FRAME, ctx.langs(), 'qs-frame-title'), h('p', {}, item.frame)) : '',
      h('div', { className: 'qs-controls' }, button('다른 질문', () => step(1), { kind: 'primary', icon: 'redo', action: 'next' }), button('앞 질문', () => step(-1), { icon: 'undo', action: 'prev' }),
        voiceFor(synth, 'ko') ? button('읽어 주기', () => speak(synth, item.ko, 'ko'), { icon: 'speaker', action: 'speak' }) : '', item.frame ? frameBtn : ''));
    fit();
  }
  const fit = () => { const box = stage.querySelector<HTMLElement>('.qs-text'); if (box) fitBox(box, 1.4, 0.4); };

  const onKey = (e: KeyboardEvent) => {
    if (keyBusy(e)) return;
    if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); step(1); }
    else if (e.key === 'ArrowLeft') step(-1);
  };
  document.addEventListener('keydown', onKey);
  const onVoices = () => draw();
  synth?.addEventListener?.('voiceschanged', onVoices);
  start();
  draw();
  const stopFit = keepFit(fit);
  return () => { stopFit(); closeDialog(); synth?.cancel(); synth?.removeEventListener?.('voiceschanged', onVoices); document.removeEventListener('keydown', onKey); root.remove(); };
}

export default { mount: (el, ctx) => mountQuestion(el, ctx) } satisfies FeatureModule;
