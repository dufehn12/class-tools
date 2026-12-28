// 빙고의 저장 모양과 셈
import { isObj } from '../../core/tools';
import { cleanList } from '../../core/lines';
import { shuffle, type Rnd } from '../../core/roster';
import { clampInt } from '../score/model';

export const WORD_LEN = 10, WORDS_MAX = 50;
export const MAXES = [25, 50] as const;
export interface BingoState { kind: 'number' | 'word'; size: 3 | 4 | 5; max: number; words: string[]; called: string[] }

export function itemsOf(s: Pick<BingoState, 'kind' | 'max' | 'words'>): string[] {
  return s.kind === 'number' ? Array.from({ length: s.max }, (_, i) => String(i + 1)) : s.words;
}

export function parseBingo(raw: unknown): BingoState {
  const r = isObj(raw) ? raw : {};
  const s: BingoState = {
    kind: r.kind === 'word' ? 'word' : 'number',
    size: clampInt(r.size, 3, 5, 5) as 3 | 4 | 5,
    max: r.max === 50 ? 50 : 25,
    words: [...new Set(cleanList(r.words, WORD_LEN, WORDS_MAX))],
    called: [],
  };
  const items = itemsOf(s);
  s.called = [...new Set(cleanList(r.called, WORD_LEN, WORDS_MAX))].filter(x => items.includes(x));
  return s;
}

export function draw(s: BingoState, rnd: Rnd): string | null {
  const left = itemsOf(s).filter(x => !s.called.includes(x));
  return left.length ? left[Math.floor(rnd() * left.length)] : null;
}

// 아이마다 다른 빙고 판. 낱말이 칸보다 모자라면 남는 칸은 빈칸
export function makeCard(items: string[], size: number, rnd: Rnd): string[] {
  const n = size * size;
  return shuffle([...shuffle(items, rnd).slice(0, n), ...Array(Math.max(0, n - items.length)).fill('')], rnd);
}
