// 초성 퀴즈의 저장 모양과 셈
import { isObj } from '../../core/tools';
import { cleanList, cleanText } from '../../core/lines';
import { DECKS, type Deck } from './words';

export const WORD_LEN = 12, WORDS_MAX = 60, DECKS_MAX = 20, NAME_LEN = 12;
export interface MyDeck { id: string; name: string; words: string[] }
export interface ChoState { mine: MyDeck[]; deck: string }

const CHO = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'];
export function chosungOf(ch: string): string {
  const n = ch.charCodeAt(0) - 0xac00;
  return n >= 0 && n < 11172 ? CHO[Math.floor(n / 588)] : ch;
}

export function parseCho(raw: unknown): ChoState {
  const r = isObj(raw) ? raw : {};
  const seen = new Set<string>(DECKS.map(d => d.id));
  const mine = (Array.isArray(r.mine) ? r.mine : []).filter(isObj)
    .map(x => ({ id: typeof x.id === 'string' ? x.id : '', name: cleanText(x.name, NAME_LEN) || '내 낱말', words: [...new Set(cleanList(x.words, WORD_LEN, WORDS_MAX))] }))
    .filter(x => x.id && x.words.length && !seen.has(x.id) && seen.add(x.id)).slice(0, DECKS_MAX);
  return { mine, deck: typeof r.deck === 'string' && seen.has(r.deck) ? r.deck : DECKS[0].id };
}

export function deckOf(s: ChoState): Deck {
  const my = s.mine.find(d => d.id === s.deck);
  return my ? { ...my, words: my.words.map(ko => ({ ko, tr: {} })) } : DECKS.find(d => d.id === s.deck) ?? DECKS[0];
}

// 다음 힌트로 열 글자: 앞에서부터, 초성과 글자가 같은 칸(빈칸·숫자)은 건너뛴다. 마지막 한 글자는 남긴다
export function nextHint(word: string, open: ReadonlySet<number>): number {
  const left = [...word].map((c, i) => [c, i] as const).filter(([c, i]) => chosungOf(c) !== c && !open.has(i));
  return left.length > 1 ? left[0][1] : -1;
}
