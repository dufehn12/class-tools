// 공부·놀이 도구와 제출 확인·QR 시험
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeCtx } from './helpers';
import { numberRoster } from '../src/core/roster';
import { splitLines, splitWords } from '../src/core/lines';
import { FEATURES } from '../src/features';
import { hourOf, nextQuiz, parseClock, readKo, stepBy, timeText, turnHour, turnMinute } from '../src/features/clock/model';
import { mountClock } from '../src/features/clock';
import { parseDict } from '../src/features/dictation/model';
import { koreanVoice } from '../src/features/dictation/speak';
import { mountDictation } from '../src/features/dictation';
import { chosungOf, nextHint, parseCho } from '../src/features/chosung/model';
import { DECKS } from '../src/features/chosung/words';
import { mountChosung } from '../src/features/chosung';
import { draw, makeCard, parseBingo } from '../src/features/bingo/model';
import { mountBingo } from '../src/features/bingo';
import { multiples, parseNumbers, toggleMultiples } from '../src/features/numbers/model';
import { mountNumbers } from '../src/features/numbers';
import { countOf, leftText, parseCheck } from '../src/features/check/model';
import { mountCheck } from '../src/features/check';
import { fixAddress, parseQr, qrModules } from '../src/features/qr/model';
import { mountQr } from '../src/features/qr';

const $ = <T extends HTMLElement = HTMLElement>(q: string) => document.querySelector<T>(q)!;
const all = (q: string) => [...document.querySelectorAll<HTMLElement>(q)];
const click = (q: string) => $(q).click();
const space = () => document.body.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', key: ' ', bubbles: true }));
const fill = (q: string, value: string) => { $<HTMLInputElement>(q).value = value; };

let ctx: ReturnType<typeof makeCtx>, off = () => {};
const host = () => { document.body.innerHTML = '<div id="a"></div>'; return $('#a'); };
const saved = (id: string) => ctx.store.get().tools[id] as any;
beforeEach(() => { vi.useFakeTimers(); ctx = makeCtx(); });
afterEach(() => { off(); off = () => {}; vi.useRealTimers(); vi.restoreAllMocks(); });

const JUNK = [undefined, null, 1, 'x', [], { sets: 3, lists: [null, 1], items: {}, mine: 'a', marks: [1], words: [1, null], called: {}, at: 'x', step: 7 },
  { sets: [{ id: 'a', lines: [1] }], lists: [{ id: 'a', done: [1, 'b', 'b'] }], items: [{ id: 'q' }], mine: [{ id: 'animal', words: ['가'] }], marks: { 0: 'pink', 5: 'red', 7: 'sky' } }];
it('이상한 저장값에도 던지지 않고 쓸 수 있는 모양이 나온다', () => {
  for (const x of JUNK) {
    expect([60, 30, 5, 1]).toContain(parseClock(x).step);
    expect(parseDict(x).sets[0].lines.length).toBeGreaterThan(0);
    expect(parseCho(x).mine).toEqual([]);
    expect(parseBingo(x).called).toEqual([]);
    expect(Object.values(parseNumbers(x).marks).every(c => c === 'sky')).toBe(true);
    expect(parseCheck(x).lists.every(l => new Set(l.done).size === l.done.length)).toBe(true);
    expect(parseQr(x).items).toEqual([]);
  }
});
it('도구 id가 겹치지 않고 모두 열린다', async () => {
  expect(new Set(FEATURES.map(f => f.id)).size).toBe(FEATURES.length);
  for (const id of ['clock', 'dictation', 'chosung', 'bingo', 'numbers', 'check', 'qr'])
    expect(typeof (await FEATURES.find(f => f.id === id)!.load()).mount).toBe('function');
});
it('줄과 낱말 나누기: 앞 번호·빈 줄·겹친 낱말을 정리한다', () => {
  expect(splitLines('1. 나비가 날아요.\n\n 2) 하늘  \n3월이에요', 40, 10)).toEqual(['나비가 날아요.', '하늘', '3월이에요']);
  expect(splitWords('봄, 여름\n봄\n가을', 10, 10)).toEqual(['봄', '여름', '가을']);
});

describe('시계 공부', () => {
  it('바늘을 12 너머로 돌리면 시도 바뀐다', () => {
    expect(turnMinute(3 * 60 + 55, 0, 5)).toBe(240);
    expect(turnMinute(180, 330, 5)).toBe(2 * 60 + 55);
    expect(turnMinute(0, 354, 1)).toBe(719);
    expect(turnHour(90, 60)).toBe(180);
    expect(turnHour(359, 60)).toBe(0);
  });
  it('더하고 빼면 다음 눈금으로 간다', () => {
    expect(stepBy(190, 30, 1)).toBe(210);
    expect(stepBy(190, 30, -1)).toBe(180);
    expect(stepBy(0, 5, -1)).toBe(715);
  });
  it('시각을 읽는 말', () => {
    expect(hourOf(10)).toBe(12);
    expect(timeText(210).ko).toBe('3시 30분');
    expect([readKo(0), readKo(210), readKo(11 * 60 + 5), readKo(130)]).toEqual(['열두 시', '세 시 삼십 분', '열한 시 오 분', '두 시 십 분']);
    for (let i = 0; i < 50; i++) expect(nextQuiz(60, 60, Math.random)).not.toBe(60);
  });
  it('시각 읽기: 정답을 보기 전에는 답이 화면과 설명글에 없다', () => {
    off = mountClock(host(), ctx, { now: () => new Date(), rnd: () => 0.5 });
    click('[data-value=read]');
    expect($('.clock-time')).toBeNull();
    expect($('.clock-face').getAttribute('aria-label')).toBe('시계 문제');
    space();
    expect($('.clock-time .ko').textContent).toMatch(/시/);
    space();
    expect($('.clock-time')).toBeNull();
  });
  it('바늘 맞추기: 틀리면 다시, 맞으면 다음 문제', () => {
    off = mountClock(host(), ctx, { now: () => new Date(), rnd: () => 0.17 });
    click('[data-value="60"]'); click('[data-value=set]');
    expect($('.clock-time .ko').textContent).toBe('2시');
    click('[data-action=go]');
    expect($('.clock-say').classList).toContain('again');
    click('[data-action=hour-plus]'); click('[data-action=hour-plus]'); click('[data-action=go]');
    expect($('.clock-say').classList).toContain('right');
    expect($('[data-action=go]').textContent).toBe('다음 문제');
  });
  it('지금 시각', () => {
    off = mountClock(host(), ctx, { now: () => new Date('2026-12-28T14:07'), rnd: Math.random });
    click('[data-action=now]');
    expect($('.clock-time .ko').textContent).toBe('2시 7분');
  });
});

describe('받아쓰기', () => {
  it('듣고 쓰기에는 문장이 나오지 않고, 답 맞추기에서 한 줄씩 보인다', () => {
    off = mountDictation(host(), ctx);
    expect($('.dict-no').textContent).toBe('1번');
    expect(document.body.textContent).not.toContain('나비가');
    click('[data-value=study]');
    expect(document.body.textContent).toContain('나비가 날아요.');
    click('[data-value=write]');
    expect(document.body.textContent).not.toContain('나비가');
    for (let i = 0; i < 10; i++) click('[data-action=next]');
    click('[data-action=to-answer]');
    expect(document.body.textContent).not.toContain('나비가');
    space();
    expect($('[data-line="0"] span').textContent).toBe('나비가 날아요.');
    expect(all('.dict-line.closed')).toHaveLength(9);
  });
  it('새로 만들고 지운다', () => {
    off = mountDictation(host(), ctx);
    click('[data-action=new-set]'); fill('[data-field=lines]', '1. 가나다\n2. 라마바'); click('[data-action=save-set]');
    expect($('.dict-line')).toBeNull();
    click('[data-value=study]');
    expect(all('.dict-line span').map(x => x.textContent)).toEqual(['가나다', '라마바']);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    click('[data-action=edit-set]');
    expect($('[data-field=lines]')).toBeNull();
    click('[data-action=reveal-private]'); click('[data-action=delete-set]');
    expect($('.dict-line')).toBeNull();
    expect(saved('dictation').sets).toHaveLength(1);
  });
  it('글이 밖으로 나가지 않게 컴퓨터 안의 한국어 목소리만 고른다', () => {
    const v = (lang: string, localService: boolean) => ({ lang, localService }) as SpeechSynthesisVoice;
    expect(koreanVoice([v('en-US', true), v('ko-KR', false)])).toBeNull();
    expect(koreanVoice([v('ko-KR', false), v('ko-KR', true)])?.localService).toBe(true);
  });
});

describe('초성 퀴즈', () => {
  it('초성과 힌트', () => {
    expect([...'떡볶이 1'].map(chosungOf).join('')).toBe('ㄸㅂㅇ 1');
    expect(nextHint('토끼', new Set())).toBe(0);
    expect(nextHint('토끼', new Set([0]))).toBe(-1);
  });
  it('기본 낱말은 겹치지 않고 번역이 모두 있다', () => {
    for (const d of DECKS) {
      expect(new Set(d.words.map(w => w.ko)).size).toBe(16);
      expect(d.words.every(w => w.tr.ru && w.tr.vi)).toBe(true);
    }
  });
  it('정답은 눌러야 나오고, 끝나면 다시 할 수 있다', () => {
    off = mountChosung(host(), ctx);
    click('[data-action=new-deck]'); fill('[data-field=words]', '학교\n교실'); click('[data-action=save-deck]');
    expect($('.cho-box').textContent).not.toMatch(/학교|교실/);
    space();
    expect($('.cho-tiles').textContent).toMatch(/학교|교실/);
    space(); space(); space();
    expect($('.cho-end .ko').textContent).toBe('모두 풀었어요!');
    space();
    expect(all('.cho-tile')).toHaveLength(2);
  });
});

describe('빙고', () => {
  it('나온 것은 다시 나오지 않고, 판은 겹치지 않는다', () => {
    const s = parseBingo({ max: 25, called: Array.from({ length: 24 }, (_, i) => String(i + 1)) });
    expect(draw(s, Math.random)).toBe('25');
    s.called.push('25');
    expect(draw(s, Math.random)).toBeNull();
    const card = makeCard(Array.from({ length: 50 }, (_, i) => String(i)), 5, Math.random);
    expect(new Set(card).size).toBe(25);
    expect(makeCard(['가', '나'], 3, Math.random).filter(Boolean).sort()).toEqual(['가', '나']);
  });
  it('뽑고, 눌러 표시하고, 되돌린다', () => {
    off = mountBingo(host(), ctx, () => 0);
    space(); vi.advanceTimersByTime(700);
    expect($('.bingo-now strong').textContent).toBe('1');
    click('[data-item="7"]');
    expect(saved('bingo').called).toEqual(['1', '7']);
    click('[data-action=undo]');
    expect(all('.bingo-cell.on').map(x => x.textContent)).toEqual(['1']);
  });
  it('뽑는 중에 나가도 뒤늦게 바뀌지 않는다', () => {
    off = mountBingo(host(), ctx, () => 0);
    space(); off(); vi.advanceTimersByTime(1000);
    expect(saved('bingo')).toBeUndefined();
  });
  it('인쇄한 판은 끝나면 치운다', () => {
    const print = vi.fn(); vi.stubGlobal('print', print);
    off = mountBingo(host(), ctx);
    click('[data-action=print]'); fill('[data-field=count]', '3'); click('[data-action=print-go]');
    expect(print).toHaveBeenCalled();
    expect(all('.bingo-card')).toHaveLength(3);
    window.dispatchEvent(new Event('afterprint'));
    expect(all('.bingo-print')).toHaveLength(0);
    vi.unstubAllGlobals();
  });
});

describe('수 배열판', () => {
  it('뛰어 세기 칠하기는 다시 누르면 지워진다', () => {
    const s = parseNumbers({});
    toggleMultiples(s, 5);
    expect(Object.keys(s.marks)).toHaveLength(20);
    toggleMultiples(s, 5);
    expect(s.marks).toEqual({});
    expect(multiples(3, 9)).toEqual([3, 6, 9]);
  });
  it('칠하기, 가리기, 다시 보기', () => {
    off = mountNumbers(host(), ctx);
    click('[data-n="12"]');
    expect(saved('numbers').marks).toEqual({ 12: 'pink' });
    click('[data-value=hide]'); click('[data-n="12"]');
    expect($('[data-n="12"]').textContent).toBe('');
    click('[data-n="12"]');
    expect($('[data-n="12"]').className).toContain('pink');
  });
  it('곱셈구구는 묶음 그림의 점이 답과 같다', () => {
    off = mountNumbers(host(), ctx);
    click('[data-value=times]'); click('[data-value="7"]'); click('[data-k="6"]');
    expect(all('.times-group i')).toHaveLength(42);
    click('[data-action=toggle-all]');
    expect($('.times-eq').textContent).toBe('7 × 6 = ?');
    space();
    expect($('.times-eq').textContent).toBe('7 × 1 = 7');
  });
});

describe('제출 확인', () => {
  const now = () => new Date('2026-12-28T10:00');
  it('결석한 친구는 기다리지 않지만, 냈으면 센다', () => {
    const roster = numberRoster(3);
    roster[0].away = '2026-12-28';
    const l = { id: 'l', name: '숙제', date: '', done: [roster[1].id, 'gone'] };
    expect(countOf(l, roster, '2026-12-28')).toMatchObject({ done: 1, all: 2 });
    expect(leftText(l, countOf(l, roster, '2026-12-28').left)).toBe('숙제 아직 안 낸 사람 (1명): 3번');
    l.done.push(roster[0].id);
    expect(countOf(l, roster, '2026-12-28')).toMatchObject({ done: 2, all: 3 });
  });
  it('만들고, 누르고, 다시 열어도 남는다', () => {
    ctx.store.update(s => { s.roster = numberRoster(2); });
    off = mountCheck(host(), ctx, now);
    click('[data-action=new-list]'); fill('[data-field=name]', '동의서'); click('[data-action=save-list]');
    const [a, b] = ctx.store.get().roster;
    click(`[data-student="${a.id}"]`); click(`[data-student="${b.id}"]`);
    expect($('.check-say .ko').textContent).toBe('모두 냈어요!');
    click(`[data-student="${b.id}"]`); off();
    off = mountCheck(host(), ctx, now);
    expect($('.check-count').textContent).toBe('1 / 2명');
    expect(($('[data-field=numbers]') as HTMLInputElement).checked).toBe(true);
    click('[data-action=count-only]');
    expect($('.check-grid')).toBeNull();
    off(); off = mountCheck(host(), ctx, now);
    expect($('.check-grid')).toBeNull();
    click('[data-action=count-only]');
    expect(all('.check-cell')).toHaveLength(2);
  });
  it('명단이 없으면 명단부터 넣게 한다', () => {
    off = mountCheck(host(), ctx, now);
    expect($('[data-action=roster]')).not.toBeNull();
  });
});

describe('QR', () => {
  it('주소만 고치고 다른 글은 그대로 둔다', () => {
    expect(fixAddress(' padlet.com/abc ')).toBe('https://padlet.com/abc');
    for (const x of ['http://a.kr', 'mailto:a@b.com', '안녕하세요. 반가워요', '3.5']) expect(fixAddress(x)).toBe(x);
  });
  it('가장 긴 한글도 만들 수 있다', () => {
    const m = qrModules('가'.repeat(500));
    expect(m.length).toBe(m[0].length);
    expect(m[0].slice(0, 7).every(Boolean)).toBe(true);
  });
  it('만들고 고르고 지운다', () => {
    off = mountQr(host(), ctx);
    click('[data-action=new-qr]'); fill('[data-field=text]', 'example.com/a'); click('[data-action=save-qr]');
    expect($('.qr-address').textContent).toBe('example.com/a');
    expect($('.qr-code svg')).not.toBeNull();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    click('[data-action=edit-qr]'); click('[data-action=delete-qr]');
    expect(saved('qr').items).toEqual([]);
  });
});

it('묶음을 바꾸면 미리 보기에서 듣고 쓰기로 돌아간다', () => {
  ctx.store.update(s => { s.tools.dictation = { sets: [{ id: 'a', lines: ['첫 문장'] }, { id: 'b', lines: ['둘째 문장'] }] }; });
  off = mountDictation(host(), ctx);
  click('[data-value=study]');
  expect($('.dict-line').textContent).toContain('첫 문장');
  const set = $<HTMLSelectElement>('[data-field=set]');
  set.value = 'b';
  set.dispatchEvent(new Event('change'));
  expect($('.dict-no').textContent).toBe('1번');
  expect(document.body.textContent).not.toContain('둘째 문장');
});

it('두 답이 가능한 초성은 주제와 각기 다른 번역 단서를 보여 준다', () => {
  for (const [id, initial, topic] of [['animal', 'ㄱㄹ', '동물'], ['food', 'ㄷㄱ', '음식']]) {
    ctx.store.update(s => { s.tools.chosung = { deck: id }; });
    off = mountChosung(host(), ctx);
    const clues = new Set<string>();
    for (let i = 0; i < 16; ++i) {
      expect($('.cho-topic').textContent).toBe(topic);
      if ($('.cho-tiles').textContent === initial) {
        clues.add($('.cho-under .ko').textContent!);
        expect(all('.cho-under .tr')).toHaveLength(2);
      }
      click('[data-action=skip]');
    }
    expect(clues.size).toBe(2);
    off();
  }
});

it('기존 이름 표시 설정을 보존하고 민감한 항목은 처음부터 인원만 표시한다', () => {
  ctx.store.update(s => { s.roster = [{ id: 'a', no: 1, name: '가람', away: '' }]; s.tools.check = { numbers: false }; });
  off = mountCheck(host(), ctx);
  click('[data-action=new-list]'); fill('[data-field=name]', '동의서'); click('[data-field=count-only]'); click('[data-action=save-list]');
  expect(document.body.textContent).not.toContain('가람');
  click('[data-action=count-only]');
  expect($('.check-cell').textContent).toBe('가람');
});
