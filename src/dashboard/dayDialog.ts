// 시간표 하루만 바꾸기 창: 과목·장소·단축 수업·마지막 교시·쉬는 날. 주간 시간표는 그대로 둔다
import type { AppContext } from '../core/registry';
import { h } from '../core/dom';
import { changeOf, dayPlan, isChanged, noChange, setChange, type DayChange } from '../core/dayPlan';
import { button, openDialog, segmented } from '../ui/tool';
import { sortedBell } from '../features/break/schedule';
import { ymd } from './day';

const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
const nameOf = (d: Date) => `${d.getMonth() + 1}월 ${d.getDate()}일 ${WEEK[d.getDay()]}요일`;

export function openDayDialog(ctx: AppContext, start: Date, now: () => Date): () => void {
  let day = start;
  const body = h('div', { className: 'day-change' });
  // 평일만 오간다
  const move = (n: number) => {
    let d = day;
    do d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); while ([0, 6].includes(d.getDay()));
    if (ymd(d) >= ymd(now())) { day = d; draw(); }
  };
  const save = (fn: (c: DayChange) => void) => {
    ctx.store.update(s => { const c = changeOf(s, ymd(day)); fn(c); setChange(s, ymd(day), c, ymd(now())); });
    draw();
  };

  function draw(): void {
    const s = ctx.store.get();
    const c = changeOf(s, ymd(day));
    const plan = dayPlan(s, day);
    const bell = sortedBell(s.bellSchedule);
    const week = s.timetable[day.getDay() as 1];
    const focus = (document.activeElement as HTMLElement | null)?.dataset ?? {};
    const rows = bell.map((p, i) => {
      const off = i >= plan.bell.length;
      const now = c.subjects[i] === undefined ? week[i] ?? null : c.subjects[i];
      const select = h('select', { ariaLabel: `${p.label} 과목`, dataset: { change: String(i) }, disabled: off, onchange: () => save(x => {
        const v = select.value || null;
        if (v === (week[i] ?? null)) delete x.subjects[i]; else x.subjects[i] = v;
      }) }, h('option', { value: '' }, '(없음)'), ...s.subjects.map(b => h('option', { value: b.id, selected: b.id === now }, b.ko)));
      const note = h('input', { value: c.notes[i] ?? '', placeholder: '장소·메모 (예: 과학실)', maxLength: 20, disabled: off, ariaLabel: `${p.label} 메모`, dataset: { note: String(i) },
        onchange: () => save(x => { if (note.value.trim()) x.notes[i] = note.value.trim(); else delete x.notes[i]; }) });
      return h('div', { className: `day-row${off ? ' off' : ''}` }, h('b', {}, p.label), h('span', {}, off ? '수업 없음' : `${plan.bell[i].start}~${plan.bell[i].end}`), select, note);
    });
    const last = h('select', { ariaLabel: '마지막 교시', dataset: { field: 'last' }, onchange: () => save(x => { x.last = Number(last.value); }) },
      h('option', { value: '0' }, '시간표대로'), ...bell.map((p, i) => h('option', { value: String(i + 1), selected: c.last === i + 1 }, `${p.label}까지`)));
    body.replaceChildren(
      h('div', { className: 'row day-head' }, button('◀', () => move(-1), { action: 'day-prev', title: '전날' }), h('b', {}, nameOf(day)), button('▶', () => move(1), { action: 'day-next', title: '다음 날' }),
        isChanged(c) ? button('원래대로', () => save(x => { Object.assign(x, noChange()); }), { icon: 'undo', action: 'day-reset' }) : ''),
      ...rows,
      h('div', { className: 'row' }, '수업 길이 ', segmented('수업 길이', [['0', '그대로'], ['5', '5분씩 짧게'], ['10', '10분씩 짧게']] as const, String(c.cut) as '0' | '5' | '10', v => save(x => { x.cut = Number(v); })),
        h('label', {}, '끝나는 교시 ', last)),
      h('div', { className: 'row' }, '이날은 ', segmented('쉬는 날', [['auto', '학사일정대로'], ['school', '수업하는 날'], ['rest', '쉬는 날']] as const, c.rest === null ? 'auto' : c.rest ? 'rest' : 'school',
        v => save(x => { x.rest = v === 'auto' ? null : v === 'rest'; }))));
    const key = Object.entries(focus).find(([k]) => k !== 'value');
    if (key) body.querySelector<HTMLElement>(`[data-${key[0].replace(/[A-Z]/g, m => `-${m.toLowerCase()}`)}="${key[1]}"]`)?.focus();
  }
  draw();
  const close = openDialog('하루만 시간표 바꾸기', h('p', { className: 'hint' }, '고른 날만 바뀌어요. 주간 시간표는 그대로예요. 쉬는 시간과 알림장에도 함께 적용돼요.'), body,
    h('div', { className: 'actions' }, button('다 했어요', () => close(), { kind: 'primary', icon: 'check', action: 'day-done' })));
  body.closest('.dialog')?.classList.add('day-dialog');
  return close;
}
