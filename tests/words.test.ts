import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { mountWords } from '../src/features/words';
import { GROUPS, WORDS, searchWords } from '../src/features/words/data';
import { wordIcon } from '../src/features/words/pics';
import { makeCtx } from './helpers';

let ctx: ReturnType<typeof makeCtx>, box: HTMLElement, off = () => {};
const $ = <T extends HTMLElement = HTMLButtonElement>(s: string) => document.querySelector(s) as T;
const key = (k: string) => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
const cards = () => [...document.querySelectorAll<HTMLElement>('.wd-card')].map(x => x.dataset.word);
beforeEach(() => { document.body.innerHTML = ''; ctx = makeCtx(); box = document.createElement('div'); document.body.append(box); });
afterEach(() => { off(); off = () => {}; vi.unstubAllGlobals(); });

function fakeSynth(...langs: string[]) {
  let list = langs.map(lang => ({ lang }) as SpeechSynthesisVoice);
  const s = Object.assign(new EventTarget(), { getVoices: () => list, speak: vi.fn(), cancel: vi.fn(), set: (...l: string[]) => { list = l.map(lang => ({ lang }) as SpeechSynthesisVoice); s.dispatchEvent(new Event('voiceschanged')); } });
  vi.stubGlobal('SpeechSynthesisUtterance', class { constructor(public text: string) {} });
  return s as typeof s & SpeechSynthesis;
}

test('묶음마다 8개, 모두 그림과 러시아어·베트남어가 있다', () => {
  for (const [g] of GROUPS) expect(WORDS.filter(w => w.group === g)).toHaveLength(8);
  expect(new Set(WORDS.map(w => w.id)).size).toBe(WORDS.length);
  for (const w of WORDS) {
    expect(w.tr.ru, w.id).toMatch(/^[А-яё ,.!?]+$/i);
    expect(w.tr.vi, w.id).toBeTruthy();
    expect(wordIcon(w.icon).childElementCount, w.icon).toBeGreaterThan(0);
  }
});

test('러시아어에 성별이 드러나는 1인칭 과거형·형용사가 없다', () => {
  for (const w of WORDS) expect(w.tr.ru, w.id).not.toMatch(/(^|\s)(закончила?|понял[аи]?|устала?|готова?|болен|больна|рада?|должн[аы]|сама?|первый|первая)(?=[\s,.!?]|$)/i);
});

test('찾기: 한국어 띄어쓰기, 러시아어, 성조 없는 베트남어', () => {
  expect(searchWords('다시말해').map(w => w.id)).toEqual(['again']);
  expect(searchWords('туалет').map(w => w.id)).toEqual(['toilet']);
  expect(searchWords('ve sinh').map(w => w.id)).toEqual(['toilet']);
  expect(searchWords('  ')).toEqual([]);
});

test('묶음을 고르면 기억하고, 찾기 칸은 전체에서 찾는다', () => {
  off = mountWords(box, ctx);
  $('[data-value="feel"]').click();
  expect(cards()).toContain('sad');
  expect(ctx.store.get().tools.words).toEqual({ group: 'feel' });
  const input = $<HTMLInputElement>('input[type="search"]');
  input.value = '화장실'; input.dispatchEvent(new Event('input'));
  expect(cards()).toEqual(['toilet']);
  input.value = 'zzz'; input.dispatchEvent(new Event('input'));
  expect($('.wd-none')).not.toBeNull();
});

test('이상한 저장값이면 도움 묶음', () => {
  for (const bad of [null, 5, 'x', { group: 'nope' }]) {
    ctx.store.get().tools.words = bad;
    off = mountWords(box, ctx);
    expect(cards()).toContain('help');
    off();
  }
});

test('크게 보기: 앞뒤로 넘기고 Esc로 돌아온다. 목소리가 없으면 듣기 버튼이 없다', () => {
  off = mountWords(box, ctx, { synth: fakeSynth() });
  $('[data-word="dontknow"]').click();
  expect($('.wd-big .ko').textContent).toBe('모르겠어요');
  expect($('[data-action^="speak"]')).toBeNull();
  key('ArrowLeft');
  expect($('.wd-big .ko').textContent).toBe('다 했어요');
  key('Escape');
  expect(cards()).toHaveLength(8);
  $('[data-word="dontknow"]').click(); $('.wd-big').click(); // 큰 카드를 다시 눌러도 돌아온다
  expect(cards()).toHaveLength(8);
});

test('있는 목소리만 듣기 버튼이 되고, 늦게 온 목소리도 나타난다', () => {
  const synth = fakeSynth('ko-KR', 'en-US');
  off = mountWords(box, ctx, { synth });
  $('[data-word="toilet"]').click();
  expect($('[data-action="speak-ru"]')).toBeNull();
  synth.set('ko-KR', 'ru_RU');
  expect($('[data-action="speak-vi"]')).toBeNull();
  $('[data-action="speak-ru"]').click();
  expect(synth.speak.mock.calls[0][0]).toMatchObject({ text: 'Можно в туалет?', lang: 'ru_RU' });
  synth.cancel.mockClear();
  off(); off = () => {};
  expect(synth.cancel).toHaveBeenCalled();
});
