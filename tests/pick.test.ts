import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { contestants, planShow, raceFrame, cameraGap, RankHighlights } from '../src/features/pick/show';
import { games } from '../src/features/pick/logic';
import { mountPick } from '../src/features/pick';
import { drawNames, fitNames, forDay, packPick, parsePick, parsePickAll, replaceOne, undoDraw, type PickState } from '../src/features/pick/logic';
import { numberRoster } from '../src/core/roster';
import { readTool, writeTool } from '../src/core/tools';
import { makeCtx } from './helpers';

const IDS = ['a', 'b', 'c', 'd', 'e'];
const start = (o: Partial<PickState> = {}): PickState => ({ ...parsePick(undefined), day: 'd', ...o });
const now = () => new Date(2026, 11, 22, 10);

test('모두 한 번씩: 한 바퀴 동안 아무도 겹치지 않고, 다음에 새로 시작한다', () => {
  let s = start();
  const got: string[] = [];
  for (let i = 0; i < 5; i++) { const r = drawNames(s, IDS); s = r.state; got.push(...r.ids); }
  expect([...got].sort()).toEqual(IDS);
  const next = drawNames(s, IDS);
  expect(next.ids).toHaveLength(1);
  expect(next.state.used).toEqual(next.ids);
  expect(undoDraw(next.state).used).toEqual(s.used);
});

test('남은 친구보다 많이 뽑으면 남은 친구가 먼저, 한 번에 같은 친구는 없다', () => {
  const r = drawNames(start({ count: 3, used: ['a', 'b', 'c', 'd'] }), IDS);
  expect(r.ids[0]).toBe('e');
  expect(new Set(r.ids).size).toBe(3);
  expect(r.state.used).toEqual(r.ids.slice(1));
  expect(drawNames(start({ count: 5 }), ['a', 'b']).ids).toHaveLength(2);
});

test('이번만 빼기는 한 번만, 결석은 후보가 아니다', () => {
  const r = drawNames(start({ skip: ['a'], count: 5 }), ['a', 'b', 'c']);
  expect([...r.ids].sort()).toEqual(['b', 'c']);
  expect(r.state.skip).toEqual([]);
  expect(drawNames(start({ skip: ['a'] }), ['a']).ids).toEqual([]);
});

test('고르게 뽑는다', () => {
  const n: Record<string, number> = {};
  for (let i = 0; i < 5000; i++) { const id = drawNames(start({ mode: 'free' }), IDS).ids[0]; n[id] = (n[id] ?? 0) + 1; }
  for (const id of IDS) expect(Math.abs(n[id] - 1000)).toBeLessThan(200);
});

test('아무나는 바퀴를 건드리지 않고, 날이 바뀌면 오늘 기록만 비운다', () => {
  const r = drawNames(start({ mode: 'free', used: ['a'] }), IDS);
  expect(r.state.used).toEqual(['a']);
  expect(undoDraw(r.state).used).toEqual(['a']);
  expect(forDay(r.state, 'e')).toMatchObject({ used: ['a'], log: [], day: 'e' });
});

test('긴 이름은 아래로 쌓고 짧은 이름은 옆으로 놓아 크게 보이고, 칸을 넘지 않는다', () => {
  expect(fitNames(['가람', '나래'], 2, 86, 27, 22).cols).toBe(2);
  expect(fitNames(['응우옌 티 프엉 안', '박하늘'], 2, 86, 27, 22).cols).toBe(1);
  for (const n of ['가람', '김가나다', '알렉산드라', '응우옌 티 프엉 안']) for (let c = 1; c <= 5; c++) {
    const { cols, size } = fitNames([n], c, 86, 27, 22);
    expect(size * Math.ceil(c / cols) * 1.12).toBeLessThanOrEqual(27.01);
    expect(size).toBeGreaterThan(4);
  }
});

test('이상한 저장값에도 던지지 않는다', () => {
  for (const raw of [null, 3, 'x', [], { used: 3, log: [null, { ids: [1] }], count: 'x', skip: {} }, { count: 99 }]) {
    expect(parsePick(raw)).toMatchObject({ mode: 'once', count: 1, used: [], log: [] });
  }
});

let off = () => {};
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { off(); vi.useRealTimers(); vi.unstubAllGlobals(); document.body.innerHTML = ''; });
function screen(n = 4, still = false) {
  vi.stubGlobal('matchMedia', () => ({ matches: still }));
  const ctx = makeCtx();
  ctx.store.update(s => { s.roster = numberRoster(n); });
  const el = document.createElement('div');
  document.body.append(el);
  off = mountPick(el, ctx, { now });
  const $ = (q: string) => el.querySelector<HTMLElement>(q)!;
  return { ctx, el, $, state: () => readTool(ctx, 'pick', parsePick) };
}
const space = (t: EventTarget = document) => t.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }));

test('바로 모드에서 Space로 뽑고 1.2초 안에 공개하며, 도는 동안 또 눌러도 한 번이다', () => {
  const { ctx, el, $, state } = screen();
  $('[data-style="quick"]').click();
  space(); space();
  expect(state().log).toHaveLength(1); // 공개 전에 이미 저장
  expect($('.pick-names').className).toContain('spin');
  vi.advanceTimersByTime(1200);
  const id = state().log[0].ids[0];
  expect($('.pick-names').textContent).toBe(`${ctx.store.get().roster.find(s => s.id === id)!.no}번`);
  expect($('.pick-left').textContent).toContain('3명');
  off(); off = mountPick(el, ctx, { now }); // 새로고침
  expect($('.pick-names').textContent).toMatch(/번$/);
  $('[data-action="undo"]').click();
  expect(state()).toMatchObject({ used: [], log: [] });
});

test('뽑으면 이름판을 접고, 이름판 버튼으로 다시 펼치고, 되돌려 아무도 없으면 펼친다', () => {
  const { $ } = screen(4, true);
  const wide = () => $('.pick-layout').classList.contains('wide');
  expect(wide()).toBe(false);
  space(); expect(wide()).toBe(true);
  expect($('[data-action="board"]').textContent).toBe('남은 친구 3명');
  $('[data-action="board"]').click(); expect(wide()).toBe(false);
  space(); expect(wide()).toBe(true);
  $('[data-action="undo"]').click(); $('[data-action="undo"]').click(); expect(wide()).toBe(false);
});

test('움직임 줄이기면 바로 보여 준다', () => {
  const { $ } = screen(3, true);
  $('[data-action="draw"]').click();
  expect($('.pick-names').textContent).toMatch(/번$/);
  expect($('.pick-names').className).not.toContain('spin');
});

test('이름을 눌러 이번만 빼고, 결석으로 바꾸면 명단에 오늘 날짜가 남는다', () => {
  const { ctx, el, $, state } = screen();
  const id = ctx.store.get().roster[1].id;
  $(`[data-student="${id}"]`).click();
  expect(state().skip).toEqual([id]);
  el.querySelector<HTMLElement>('[data-value="away"]')!.click();
  $(`[data-student="${id}"]`).click();
  expect(ctx.store.get().roster[1].away).toBe('2026-12-22');
  expect($(`[data-student="${id}"]`).textContent).toContain('결석');
  $(`[data-student="${id}"]`).click();
  expect(ctx.store.get().roster[1].away).toBe('');
});

test('창이 열려 있으면 Space를 무시하고, 지워진 학생이 저장돼 있어도 열린다', () => {
  const { ctx, el, state } = screen();
  writeTool(ctx, 'pick', { used: ['gone'], day: '2026-12-22', log: [{ ids: ['gone'], once: true }] });
  off(); off = mountPick(el, ctx, { now });
  expect(el.querySelector('.pick-left')!.textContent).toContain('4명');
  const d = document.createElement('div'); d.className = 'dialog-backdrop'; document.body.append(d);
  space();
  expect(state().log).toHaveLength(1);
});

test('명단이 없으면 넣기를 안내하고, 나가면 타이머와 키를 정리한다', () => {
  const { ctx, el, state } = screen(0);
  expect(el.querySelector('.tool-empty')).not.toBeNull();
  ctx.store.update(s => { s.roster = numberRoster(3); });
  off(); space();
  expect(state().log).toHaveLength(0);
});

test('다른 친구로 바꾸면 바뀐 친구는 남은 친구로 돌아가고 횟수도 옮겨 간다', () => {
  const s = drawNames(start({ used: ['c', 'd', 'e'] }), IDS).state;
  const [id] = s.log[0].ids, other = id === 'a' ? 'b' : 'a';
  const r = replaceOne(s, IDS, id)!;
  expect(r.log).toEqual([{ ids: [other], once: true }]);
  expect(r.used).toEqual(['c', 'd', 'e', other]);
  expect(r.total).toEqual({ [other]: 1 });
  expect(undoDraw(r)).toMatchObject({ used: ['c', 'd', 'e'], total: {}, log: [] });
  expect(replaceOne(start({ used: IDS, log: [{ ids: ['a'], once: true }] }), IDS, 'a')).toBeNull(); // 남은 친구가 없다
});

test('전부터 쓰던 저장값은 친구 뽑기로 그대로 이어진다', () => {
  const old = { mode: 'once', count: 2, used: ['a'], skip: [], day: 'd', log: [{ ids: ['a'], once: true }] };
  const a = parsePickAll(old);
  expect(a.student).toMatchObject(old);
  expect(a.view).toBe('student');
  expect(parsePick(packPick(a))).toMatchObject(old);
});

test('모둠 뽑기는 친구 뽑기 기록을 건드리지 않고, 모둠이 없으면 만들러 가게 한다', () => {
  const { ctx, el, $, state } = screen(4, true);
  space();
  const before = state();
  $('[data-value="group"]').click();
  expect($('[data-action="go-groups"]')).not.toBeNull();
  ctx.store.update(s => { s.tools.groups = { groups: [{ name: '해', ids: [] }, { name: '달', ids: [] }] }; });
  off(); off = mountPick(el, ctx, { now });
  space();
  expect(['해', '달']).toContain($('.pick-names').textContent);
  expect(state()).toEqual(before);
  expect(readTool(ctx, 'pick', parsePickAll).group.log).toHaveLength(1);
});

test('발표 순서: 결석을 빼고 한 번씩 섞고, 차례를 넘기고, 지워진 친구가 있어도 차례가 맞다', () => {
  const { ctx, el, $ } = screen(4, true);
  ctx.store.update(s => { s.roster[0].away = '2026-12-22'; });
  $('[data-value="order"]').click();
  space();
  const order = () => readTool(ctx, 'pick', parsePickAll).order;
  expect([...order().ids].sort()).toEqual(ctx.store.get().roster.slice(1).map(s => s.id).sort());
  space(); space();
  expect(order().at).toBe(2);
  const third = $('.order-list .now').textContent!.slice(1);
  ctx.store.update(s => { s.roster = s.roster.filter(x => x.id !== order().ids[0]); });
  off(); off = mountPick(el, ctx, { now });
  expect($('.order-list .now').textContent!.slice(1)).toBe(third);
  space(); space(); // 끝난 뒤에는 넘어가지 않는다
  expect(el.querySelector('.order-list .now')).toBeNull();
  expect($('.order-now').textContent).toContain('모두 발표했어요');
});

test('발표 횟수는 확인 뒤에만 열리고 닫았다가 다시 열면 가려진다', () => {
  const { $ } = screen();
  const counts = () => document.querySelector('.pick-counts');
  $('[data-action=all]').click();
  expect(counts()).toBeNull();
  document.querySelector<HTMLButtonElement>('[data-action=reveal-private]')!.click();
  expect(counts()).not.toBeNull();
  document.querySelector<HTMLButtonElement>('.dialog .primary')!.click();
  $('[data-action=all]').click();
  expect(counts()).toBeNull();
  document.querySelector<HTMLButtonElement>('.dialog .quiet')!.click();
});

test('개인 연출에는 이번에 뽑힐 수 있는 번호만 등장하고 새 바퀴에서는 다시 참여한다', () => {
  expect(contestants(start({ used: ['a','b'], skip: ['c'] }), IDS)).toEqual(['d','e']);
  expect(contestants(start({ used: IDS, skip: ['c'] }), IDS)).toEqual(['a','b','d','e']);
  expect(contestants(start({ mode: 'free', used: IDS, skip: ['c'] }), IDS)).toEqual(['a','b','d','e']);
});

test('5종 모두 9초 이내에 저장된 한 명만 결승에 도달한다', () => {
  for (const n of [2, 3, 5, 6, 9, 10, 13, 15, 16, 21, 24, 30, 40]) {
    const list = numberRoster(n);
    for (const key of games) {
      const plan = planShow(key, undefined, list.map(s => s.id), list[n-1].id, list, () => .52)!;
      expect(plan.duration).toBeLessThanOrEqual(9000);
      expect(plan.visits.at(-1)).toBe(plan.winner);
      expect(plan.players[plan.winner].badge).toBe(String(n));
      expect(new Set(plan.players.map(p => p.animal)).size).toBe(Math.min(n,15));
      expect(plan.players.every(p=>p.animal>=0 && p.animal<15)).toBe(true);
      expect(raceFrame(plan, 1).points.filter(p => p.x === 1).map(p => p.i)).toEqual([n-1]);
      expect(raceFrame(plan, 1).lead).toBe(plan.winner);
      const next = planShow('mix', key, list.map(s => s.id), list[0].id, list, () => .52)!;
      expect(next.game).not.toBe(key);
    }
  }
});

test('한 명, 중복 번호, 바로 모드는 경주하지 않는다', () => {
  for (const n of [1, 2]) {
    const list = numberRoster(n);
    if (n === 2) list[1].no = list[0].no;
    expect(planShow('mix', undefined, list.map(s => s.id), list[0].id, list)).toBeNull();
  }
  expect(parsePickAll({ style: 'unknown', previous: 'quick' })).toMatchObject({ style: 'mix', previous: undefined });
});

test('연출을 넘기거나 종료해도 같은 친구가 한 번만 기록되고 연출 선택이 남는다', () => {
  const context = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  try {
    const { ctx, $, el, state } = screen(15);
    for (const style of games) {
      $('[data-style="' + style + '"]').click();
      space();
      expect(document.querySelector('.pick-show')?.getAttribute('data-game')).toBe(style);
      const id = state().log.at(-1)!.ids[0];
      if (style === 'ufo') vi.advanceTimersByTime(8100);
      else if (style === 'car') document.querySelector<HTMLButtonElement>('.pick-skip')!.click();
      else space();
      expect(document.querySelector('.pick-show')).toBeNull();
      expect($('.pick-names').textContent).toBe(ctx.store.get().roster.find(s => s.id === id)!.no + '번');
      expect(state().total[id]).toBe(1);
    }
    expect(state().log).toHaveLength(5);
    space();
    off();
    expect(document.querySelector('.pick-show')).toBeNull();
    off = mountPick(el, ctx, { now });
    expect($('[data-style="ufo"]').getAttribute('aria-pressed')).toBe('true');
    expect(state().log).toHaveLength(6);
  } finally { context.mockRestore(); }
});

test('마지막 한 명은 즉시 공개하고 여러 명 뽑기는 기존 방식을 쓴다', () => {
  const { $, state } = screen(2);
  const context = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  try {
    space(); space(); space();
    expect(document.querySelector('.pick-show')).toBeNull();
    expect(state().log).toHaveLength(2);
    expect($('.pick-names').textContent).toMatch(/번$/);
    $('[data-value="2"]').click();
    expect($('.pick-styles').hidden).toBe(true);
    space();
    vi.advanceTimersByTime(1200);
    expect(state().log.at(-1)?.ids).toHaveLength(2);
  } finally { context.mockRestore(); }
});

test('핀볼은 5열을 유지하고 달리기, 자동차, 오리는 한 줄에서 동시에 출발한다', () => {
  const roster = numberRoster(15);
  roster[2].name = '김가나다라마';
  roster[7].name = roster[8].name = '이하늘';
  const ids = roster.map(s => s.id);
  for (const id of ids) {
    const show = planShow('run', undefined, ids, id, [...roster].reverse(), () => .3)!;
    expect(show.players.map(p => Number(p.badge))).toEqual(roster.map(s => s.no));
    expect(show.players[2].name).toBe('김가나다라마');
    expect(show.players[7].name).toBe('8 이하늘');
    expect(show.players[8].name).toBe('9 이하늘');
    expect(show.rows).toBe(15);
    expect(raceFrame(show,0).points.every(p => p.x === 0)).toBe(true);
    expect(raceFrame(show,2/3).lead).toBe(show.rival);
    expect(raceFrame(show,1).lead).toBe(show.winner);
    expect(new Set([1,2,3,4,5,6].map(k => raceFrame(show,k/6).lead)).size).toBeGreaterThanOrEqual(4);
  }
  expect(planShow('pin',undefined,ids,ids[0],roster)!.rows).toBe(5);
});

test('거리 순으로 5명만 중계하고 미니맵의 모든 학생은 앞으로만 이동한다', () => {
  for (let n=2; n<=40; n++) {
    const roster = numberRoster(n);
    const ids = roster.map(s => s.id);
    for (const game of ['run','car','duck'] as const) {
      const show = planShow(game,undefined,ids,ids[n-1],roster,()=>game==='car' ? .76 : .3)!;
      let previous = raceFrame(show,0);
      for (let j=1;j<=150;j++) {
        const frame = raceFrame(show,j/150);
        const top = frame.lanes.map(l => l.i).sort();
        expect(top).toEqual(frame.order.slice(0,5).sort());
        expect(frame.points.every((p,i) => p.x>=previous.points[i].x && p.row===i)).toBe(true);
        expect(frame.lanes.every((l,i) => !previous.lanes.some(q=>q.i===l.i) || previous.lanes[i].i===l.i)).toBe(true);
        previous = frame;
      }
      expect(previous.lead).toBe(show.winner);
    }
  }
});

test('출발은 변동 없이, 연속 추월은 합산하고 순위가 떨어지면 방향을 바로 바꾼다', () => {
  const signals = new RankHighlights();
  expect(signals.update([0,1,2], 0).map(s=>s.delta)).toEqual([0,0,0]);
  expect(signals.update([0,2,1], 80).map(s=>s.delta)).toEqual([0,-1,1]);
  expect(signals.update([2,0,1], 220).map(s=>s.delta)).toEqual([-1,-1,2]);
  expect(signals.update([2,0,1], 850).map(s=>s.delta)).toEqual([0,0,2]);
  expect(signals.update([0,2,1], 865).map(s=>s.delta)).toEqual([1,0,-1]);
  expect(signals.update([0,2,1], 1650).every(s=>s.opacity===0)).toBe(true);
});

test('선두 교체 알림은 실제 1위 학생과 일치하고 느린 화면에서도 최종 역전을 놓치지 않는다', () => {
  const roster=numberRoster(15), ids=roster.map(s=>s.id);
  for (const game of ['run','car','duck'] as const) {
    const show=planShow(game,undefined,ids,ids[14],roster,()=>.42)!;
    const signals=new RankHighlights();
    let last=-1, count=0;
    for(let ms=0;ms<show.duration;ms+=85) {
      const t=(ms/show.duration-.137)/.795;
      if(t<=0) continue;
      const {order,lead}=raceFrame(show,t);
      const changes=signals.update(order,ms);
      if(last!==-1 && last!==lead) {
        expect(changes[lead].age).toBe(0);
        expect(changes[lead].delta).toBeGreaterThan(0);
        expect(changes[last].delta).toBeLessThan(0);
        count++;
      }
      last=lead;
    }
    expect(count).toBeGreaterThanOrEqual(4);
    expect(last).toBe(show.winner);
  }
});

test('2~40명 전원이 결승 직선 전에 상위 5명 중계에 등장하고 화면 교체는 한 명씩 일어난다', () => {
  for(let n=2;n<=40;n++) {
    const roster=numberRoster(n), ids=roster.map(s=>s.id);
    for(const value of [.01,.39,.68,.99]){
      const show=planShow('run',undefined,ids,ids[0],roster,()=>value)!;
      const legs=show.slots.length;
      const field=Array.from({length:legs-1},(_,k)=>raceFrame(show,(k+1)/legs));
      expect(new Set(field.flatMap(f=>f.order.slice(0,5))).size).toBe(n);
      expect(new Set(field.map(f=>f.lead)).size).toBeGreaterThanOrEqual(Math.min(4,n));
      for(const passes of show.exchanges){
        for(const pass of passes.slice(1)){
          expect(pass.phase-passes[passes.indexOf(pass)-1].phase).toBeGreaterThan(.15);
        }
      }
      const frame=field[1];
      if(n>=13){
        expect(frame.order.slice(0,5)).toContain(field[0].order[n-2]);
        expect(frame.order.indexOf(field[0].order[4])).toBeGreaterThanOrEqual(5);
        const ranks=Array.from({length:81},(_,j)=>raceFrame(show,(1+j/80)/legs));
        const gaps=ranks.map(f=>cameraGap((f.points[f.lead].x-f.points[f.order[1]].x)*legs/6));
        expect(Math.min(...gaps)).toBeLessThan(.02);
        expect(Math.max(...gaps)).toBeGreaterThan(.33);
      }
    }
  }
});

test('결승 전까지 동선은 당첨자와 독립적이며 모든 앞자리와 뒷자리에서 역전 가능하다', () => {
  for (const n of [13,14,15,21,24,40]){
    const roster=numberRoster(n), ids=roster.map(p=>p.id);
    for(const game of ['run','car','duck'] as const){
      const early:number[][]=[];
      const ranks=new Set<number>();
      for(const id of ids) {
        let seed=31;
        const show=planShow(game,undefined,ids,id,roster,()=> (seed=seed*16807%2147483647)/2147483647)!;
        for(let k=1;k<show.slots.length;k++){
          const frame=raceFrame(show,k/show.slots.length);
          if(!early[k])early[k]=frame.order;
          expect(frame.order).toEqual(early[k]);
          if(k===show.slots.length-1)ranks.add(frame.order.indexOf(show.winner)+1);
        }
        expect(raceFrame(show,1).lead).toBe(show.winner);
      }
      expect(ranks.size).toBe(n);
    }
  }
});

test('추월 직전에 한 자리 밀려도 상단 화살표와 하단 자막은 같은 등수를 기준으로 삼는다', () => {
  const signals=new RankHighlights();
  signals.update([0,1,2,3,4,5,6],0);
  signals.update([0,1,2,3,4,6,5],100);
  const pass={incoming:5,outgoing:4,from:6,phase:.3};
  const moves=signals.update([5,0,1,2,3,6,4],260,pass);
  expect(moves[5].delta).toBe(5);
  expect(moves[4].delta).toBe(-2);
});

test('기본 24명에서 세 명을 뽑고 21명이 남아도 다섯 연출이 보이고 기존 기록을 지킨다', () => {
  const context=vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue(null);
  try {
    const { $,state }=screen(24);
    for(let i=0;i<3;i++){
      expect($('.pick-styles').hidden).toBe(false);
      space();
      expect(document.querySelector('.pick-show')).toBeTruthy();
      space();
    }
    expect($('.pick-left').textContent).toContain('21명');
    const used=state().used.slice();
    for(const game of games){
      expect($('.pick-styles').hidden).toBe(false);
      $('[data-style="'+game+'"]').click();
      space();
      expect(document.querySelector('.pick-show')?.getAttribute('data-game')).toBe(game);
      expect(used).not.toContain(state().log.at(-1)!.ids[0]);
      space();
      $('[data-action="undo"]').click();
      expect(state().used).toEqual(used);
    }
  }finally{ context.mockRestore(); }
});
