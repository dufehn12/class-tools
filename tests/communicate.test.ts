// 알림장·쉬는 시간·말 카드·설정·도구 모음의 새 기능
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { mountNotice } from '../src/features/notice';
import { loadNotices } from '../src/features/notice/store';
import { openStartDialog } from '../src/features/break/startDialog';
import { showBreakScreen } from '../src/features/break/breakScreen';
import { mountWords } from '../src/features/words';
import { mountSettings } from '../src/settings';
import { parseTimetable } from '../src/settings/parseTimetable';
import { toolsPage } from '../src/dashboard/tools';
import { FEATURES } from '../src/features';
import { DEFAULT_SUBJECTS } from '../src/data/subjects';
import { makeCtx } from './helpers';

const at = (hm: string) => new Date(2026, 11, 8, Number(hm.slice(0, 2)), Number(hm.slice(3)));
let ctx: ReturnType<typeof makeCtx>, box: HTMLElement, off = () => {};
const $ = <T extends HTMLElement = HTMLButtonElement>(s: string) => document.querySelector(s) as T;
const fill = (sel: string, v: string) => { const i = $<HTMLInputElement>(sel); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); };
beforeEach(() => { document.body.innerHTML = ''; ctx = makeCtx(); box = document.createElement('div'); document.body.append(box); });
afterEach(() => { off(); off = () => {}; vi.restoreAllMocks(); vi.unstubAllGlobals(); });

test('알림장: 번역 함께 복사는 보낸 글로 기록되고, 번역 없는 줄은 한국어로 둔다', async () => {
  const writeText = vi.fn(async (_: string) => {});
  vi.stubGlobal('navigator', { clipboard: { writeText } });
  off = mountNotice(box, ctx, () => at('14:00'));
  fill('[data-line="0"]', '일기 쓰기\n모르는 문장');
  $('[data-action="copy-multi"]').click();
  await vi.waitFor(() => expect(loadNotices()['2026-12-08'].copies).toHaveLength(1));
  const sent = writeText.mock.calls[0][0];
  expect(sent).toContain('1. 일기 쓰기');
  expect(sent).toContain('[Русский]');
  expect(sent).toContain('1. Viết nhật ký\n2. 모르는 문장');
  expect(loadNotices()['2026-12-08'].copies[0].text).toBe(sent);
  expect($('.notice-status').textContent).toContain('번역 없는 줄 1개');
});

test('알림장: 줄에서 번역을 적으면 같이 읽기에 보인다', () => {
  off = mountNotice(box, ctx, () => at('14:00'));
  fill('[data-line="0"]', '색종이 가져오기');
  $('[data-action="translate"]').click();
  $<HTMLInputElement>('[data-tr="ru"]').value = 'Принеси цветную бумагу';
  $('[data-action="save-tr"]').click();
  $('[data-value="read"]').click();
  expect($('.notice-tr').textContent).toBe('Принеси цветную бумагу');
  $('[data-action="show-tr"]').click();
  expect($('.notice-tr')).toBeNull();
});

test('알림장: 다 쓴 친구를 누르면 남은 수가 줄고, 결석은 빼고 센다', () => {
  ctx.store.update(s => { s.roster = [1, 2, 3].map(no => ({ id: `s${no}`, no, name: '', away: no === 3 ? '2026-12-08' : '' })); });
  off = mountNotice(box, ctx, () => at('14:00'));
  $('[data-action="done-list"]').click();
  expect($('.notice-left').textContent).toContain('2명');
  $('[data-done="s1"]').click(); $('[data-done="s2"]').click();
  expect($('.notice-left').textContent).toBe('모두 다 썼어요!');
});

test('쉬는 시간: 할 일 묶음을 담아 두고 다시 고르고, 노는 곳을 알린다', async () => {
  ctx.store.update(s => { s.lastExtras = ['scissors', 'glue']; });
  vi.spyOn(window, 'prompt').mockReturnValue('미술 준비');
  const p = openStartDialog(ctx, () => at('10:33'));
  $('[data-action="save-set"]').click();
  $('[data-phrase="scissors"]').click(); $('[data-phrase="water"]').click();
  expect($('[data-set="0"]').className).not.toContain('selected');
  $('[data-set="0"]').click();
  $('[data-place="in"]').click();
  $('[data-action="start"]').click();
  const plan = (await p)!;
  expect(plan).toMatchObject({ extras: ['scissors', 'glue'], place: 'in' });
  const close = showBreakScreen(ctx, plan, () => at('10:33'));
  expect($('.tasks').textContent).toContain('교실에서 놀아요');
  $('.task').click();
  expect($('.task').getAttribute('aria-pressed')).toBe('true');
  close();
});

test('말 카드: 직접 만들기, 고치기, 가리고 맞히기', () => {
  off = mountWords(box, ctx);
  $('[data-value="mine"]').click();
  $('[data-action="add-word"]').click();
  $<HTMLInputElement>('[data-field="word-ko"]').value = '색종이';
  $('[data-pic="scissors"]').click();
  $('[data-action="save-word"]').click();
  expect($('.wd-card .ko').textContent).toBe('색종이');
  $('[data-action="quiz"]').click();
  expect($('.wd-card').textContent).toBe('');
  $('.wd-card').click();
  expect($('.wd-big').textContent).not.toContain('색종이');
  $('[data-action="answer"]').click();
  expect($('.wd-big').textContent).toContain('색종이');
  off();
  ctx.store.get().tools.words = { group: 'mine', mine: [3, { id: 'a' }, { id: 'b', ko: '풀', icon: 'glue', tr: { ru: 1 } }] };
  off = mountWords(box, ctx);
  expect(document.querySelectorAll('.wd-card[data-word]')).toHaveLength(1);
});

test('시간표 붙여 넣기: 머리줄·교시 칸·점심 줄을 알아서 거른다', () => {
  const t = parseTimetable('교시\t월\t화\t수\t목\t금\n1\t국어\t수학\t\t창의적 체험활동\t국어\n점심\t\t\t\t\t\n2\t통합\t국어\t수학\t체육\t-\n', DEFAULT_SUBJECTS);
  expect(t.rows).toEqual([['국어', '수학', null, '창의적 체험활동', '국어'], ['통합', '국어', '수학', '체육', null]]);
  expect(t.fresh).toEqual(['통합']);
  expect(parseTimetable('국어 수학 음악 미술 체육', DEFAULT_SUBJECTS).rows).toEqual([['국어', '수학', '음악', '미술', '체육']]);
  expect(parseTimetable('\t국어\t수학\t음악\t미술\n', DEFAULT_SUBJECTS).rows[0]).toEqual([null, '국어', '수학', '음악', '미술']);
  expect(parseTimetable('', DEFAULT_SUBJECTS).rows).toEqual([]);
});

test('설정: 시간표를 붙여 넣고, 알레르기와 번역을 적는다', () => {
  off = mountSettings(box, ctx, vi.fn());
  fill('[data-field="table-text"]', '국어\t수학\t음악\t미술\t새과목');
  $('[data-action="parse-table"]').click();
  $('[data-action="apply-table"]').click();
  const s = ctx.store.get();
  expect(s.timetable[1]).toEqual(['korean', null, null, null, null, null]);
  expect(s.subjects.find(x => x.id === s.timetable[5][0])?.ko).toBe('새과목');
  $('[data-allergen="2"]').click();
  expect(s.tools.allergy).toEqual({ watch: [2] });
  fill('[data-field="phrase-ko"]', '색종이'); fill('[data-field="phrase-ru"]', 'Цветная бумага');
  $('[data-action="add-phrase-tr"]').click();
  expect(s.tools.phrasebook).toEqual([{ ko: '색종이', tr: { ru: 'Цветная бумага' } }]);
});

test('도구 모음: 찾기는 맞는 도구만 남긴다', () => {
  off = toolsPage(FEATURES).mount(box, ctx);
  fill('[data-field="find-tool"]', '알림');
  expect([...document.querySelectorAll('.tile:not([hidden]) b')].map(b => b.textContent)).toEqual(['알림장']);
  fill('[data-field="find-tool"]', 'zz');
  expect($('.tools-none').hidden).toBe(false);
});
