import { afterEach, beforeEach, expect, test } from 'vitest';
import { mountJobs } from '../src/features/jobs';
import { coverAway, duties, isDue, assignAll, evenNeeds, isAssigned, newJob, parseJobs, rotate, tidy, type JobsData } from '../src/features/jobs/model';
import type { Student } from '../src/core/types';
import { makeCtx } from './helpers';

const kids = (n: number): Student[] => Array.from({ length: n }, (_, i) => ({ id: `s${i}`, no: i + 1, name: i ? `아이${i}` : '', away: '' }));
const build = (needs: number[], n: number): JobsData => {
  const d: JobsData = { jobs: needs.map((x, i) => ({ ...newJob(`일${i}`, x), id: `j${i}` })), rest: [], pinned: [], since: '', every: 0, today: { day: '', done: [], cover: {} } };
  tidy(d, kids(n));
  assignAll(d, () => 0.3);
  return d;
};
const jobOf = (d: JobsData, id: string) => d.jobs.find(j => j.who.includes(id))?.id ?? 'rest';
const everyone = (d: JobsData) => [...d.jobs.flatMap(j => j.who), ...d.rest].filter(Boolean).sort();

test('이상한 저장값에도 던지지 않고, 처음에는 인원에 맞춘 기본 역할', () => {
  for (const bad of [undefined, null, 1, [], 'x']) expect(parseJobs(bad).jobs.length).toBeGreaterThan(0);
  expect(parseJobs({ jobs: [null, { id: 'a' }, { id: 'a', name: '칠판', need: 'x', who: [1, 's0'] }, { id: 'a', name: '또' }], rest: 3, since: 5 }))
    .toEqual({ jobs: [{ id: 'a', name: '칠판', need: 1, locked: false, who: ['s0'] }], rest: [], pinned: [], since: '', every: 0, today: { day: '', done: [], cover: {} } });
  expect(parseJobs(undefined, 30).jobs.reduce((a, j) => a + j.need, 0)).toBe(30);
});

test('나누면 빠지거나 겹치는 학생이 없고 남으면 쉰다', () => {
  const d = build([2, 2, 1], 8);
  expect(everyone(d)).toEqual(kids(8).map(s => s.id).sort());
  expect(d.rest).toHaveLength(3);
});

// 1·3·2명/6명은 둘 다 지킬 수 없는 경우: 모든 역할을 해 보는 것만 확인
test('돌리면 아무도 같은 역할에 남지 않고, 계속 돌리면 누구나 모든 역할을 한다', () => {
  for (const [needs, n] of [[[2, 2, 2, 2], 8], [[1, 3, 2], 6], [[3, 3, 2, 2, 2], 13], [[2, 1, 1], 9], [[3, 2, 2, 1, 1], 24], [Array(12).fill(2), 24]] as [number[], number][]) {
    const d = build(needs, n);
    const did = new Map(everyone(d).map(id => [id, new Set([jobOf(d, id)])]));
    for (let t = 0; t < n; t++) {
      const before = new Map([...did.keys()].map(id => [id, jobOf(d, id)]));
      rotate(d);
      for (const [id, was] of before) if (was !== 'rest' && n !== 6) expect(jobOf(d, id), `${needs}/${n}`).not.toBe(was);
      for (const [id, s] of did) s.add(jobOf(d, id));
      expect(everyone(d)).toHaveLength(n);
    }
    for (const s of did.values()) for (const j of d.jobs) expect(s.has(j.id), `${needs}/${n}`).toBe(true);
  }
});

test('고정한 학생과 역할은 돌리거나 섞어도 그대로', () => {
  const d = build([2, 2, 2], 7);
  d.jobs[0].locked = true;
  const locked = [...d.jobs[0].who], me = d.jobs[1].who[1];
  d.pinned = [me];
  for (let i = 0; i < 5; i++) { rotate(d); assignAll(d, () => i / 5); expect(d.jobs[0].who).toEqual(locked); expect(d.jobs[1].who[1]).toBe(me); }
  expect(everyone(d)).toHaveLength(7);
});

test('지워진 학생은 빈 자리, 새 학생은 쉬는 자리, 돌릴 때 빈 자리를 채운다', () => {
  const d = build([2, 2], 4);
  tidy(d, [...kids(4).slice(1), { id: 'new', no: 9, name: '새', away: '' }]);
  expect(d.jobs.flatMap(j => j.who).filter(x => !x)).toHaveLength(1);
  expect(d.rest).toEqual(['new']);
  rotate(d);
  expect(d.rest).toEqual([]);
  expect(jobOf(d, 'new')).not.toBe('rest');
});

test('학생보다 자리가 많거나 한 명뿐이어도 돌아간다', () => {
  for (const [needs, n] of [[[2, 2], 3], [[1], 1], [[3], 3], [[], 2]] as [number[], number][]) {
    const d = build(needs, n);
    rotate(d); rotate(d);
    expect(everyone(d)).toHaveLength(n);
  }
});

test('인원 고르게 맞추기', () => {
  const jobs = [newJob('가'), newJob('나'), newJob('다')];
  evenNeeds(jobs, 8);
  expect(jobs.map(j => j.need)).toEqual([3, 3, 2]);
});

// --- 화면
let ctx: ReturnType<typeof makeCtx>, box: HTMLElement, off = () => {};
const $ = <T extends HTMLElement = HTMLButtonElement>(s: string) => document.querySelector(s) as T;
const saved = () => parseJobs(ctx.store.get().tools.jobs);
const start = (n: number) => { ctx.store.update(s => { s.roster = kids(n); }); off = mountJobs(box, ctx, { now: () => new Date('2026-12-22T09:00:00'), rnd: () => 0.4 }); };
beforeEach(() => { document.body.innerHTML = ''; ctx = makeCtx(); box = document.createElement('div'); document.body.append(box); });
afterEach(() => { off(); off = () => {}; });

test('명단이 없으면 안내, 있으면 한 번 눌러 나누고 다음 차례로 돌린다', () => {
  start(0);
  expect($('[data-action="roster"]')).not.toBeNull();
  off(); start(24);
  expect($('[data-action="rotate"]')).toBeNull();
  $('[data-action="assign"]').click();
  expect(isAssigned(saved())).toBe(true);
  expect($('.jb-since').textContent).toBe('12월 22일부터');
  const before = saved().jobs;
  $('[data-action="rotate"]').click();
  expect(saved().jobs).not.toEqual(before);
  $('[data-action="undo"]').click();
  expect(saved().jobs).toEqual(before);
});

test('이름 없는 학생은 번호로, 오늘 결석은 글자로 표시한다', () => {
  start(12);
  ctx.store.update(s => { s.roster[0].away = '2026-12-22'; s.roster[1].away = '2026-12-21'; });
  $('[data-action="assign"]').click();
  expect(document.querySelectorAll('.jb-who.away')).toHaveLength(1);
  expect($('.jb-who.away').textContent).toBe('1번결석');
});

test('두 이름을 차례로 눌러 맞바꾸고, 고정하고, 다시 열어도 남는다', () => {
  start(12);
  $('[data-action="assign"]').click();
  const [a, b] = saved().jobs;
  $(`[data-spot="${a.id}:0"]`).click();
  $(`[data-spot="${b.id}:0"]`).click();
  expect(saved().jobs[0].who[0]).toBe(b.who[0]);
  $(`[data-spot="${a.id}:0"]`).click();
  $('[data-action="pin"]').click();
  $('[data-action="rotate"]').click();
  expect(saved().jobs[0].who[0]).toBe(b.who[0]);
  off(); off = mountJobs(box, ctx);
  expect($(`[data-spot="${a.id}:0"] .icon`)).not.toBeNull();
});

test('역할을 넣고 저장한다. 취소하면 그대로', () => {
  start(12);
  $('[data-action="edit"]').click();
  $<HTMLInputElement>('[data-field="job-new"]').value = '<i>새 일</i>';
  $('[data-action="job-add"]').click();
  $('[data-action="job-save"]').click();
  expect($('.jb-card:last-child .ko').textContent).toBe('<i>새 일</i>');
  const n = saved().jobs.length;
  $('[data-action="edit"]').click();
  $('.jb-row [title$="지우기"]').click();
  $('.tool-dialog .actions .quiet').click();
  expect(saved().jobs).toHaveLength(n);
});

test('크게 보기와 Esc', () => {
  start(12);
  $('[data-action="big"]').click();
  expect($('[data-action="edit"]')).toBeNull();
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  expect($('[data-action="edit"]')).not.toBeNull();
});

test('결석한 자리는 쉬는 친구가 먼저 대신하고, 대신할 친구도 결석이면 다시 정한다', () => {
  const d = build([1, 1], 4);
  const [x, y] = d.jobs.map(j => j.who[0]);
  coverAway(d, [x], () => 0.4);
  const sub = d.today.cover[x];
  expect(d.rest).toContain(sub);
  expect(duties(d, [x])).toEqual([x, y]);
  coverAway(d, [x, sub], () => 0.4);
  expect(d.today.cover[x]).toBe(d.rest.find(id => id !== sub));
});

test('바꿀 때는 정한 날이 지나면 알린다', () => {
  const d = { ...build([1], 2), since: '2026-12-15' };
  expect(isDue(d, '2026-12-22')).toBe(false); // 알리지 않기
  d.every = 7;
  expect([isDue(d, '2026-12-21'), isDue(d, '2026-12-22')]).toEqual([false, true]);
});

test('오늘 확인: 이름을 눌러 표시하고, 모두 하면 알리고, 다음 날에는 비운다', () => {
  start(2);
  ctx.store.update(s => { s.tools.jobs = { jobs: [{ id: 'a', name: '가', need: 1, who: ['s0'] }, { id: 'b', name: '나', need: 1, who: ['s1'] }] }; });
  off(); start(2);
  $('[data-action="check"]').click();
  $('[data-spot="a:0"]').click();
  expect($('.jb-foot').textContent).toContain('1 / 2');
  expect(saved().jobs[0].who).toEqual(['s0']);
  $('[data-spot="b:0"]').click();
  expect($('.jb-foot').textContent).toContain('맡은 일을 모두 했어요');
  off(); off = mountJobs(box, ctx, { now: () => new Date('2026-12-23T09:00:00') });
  expect(document.querySelector('.jb-who.done')).toBeNull();
});
