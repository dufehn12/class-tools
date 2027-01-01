// 쉬는 시간 화면: 남은 시간, 할 일, 끝나기 1분 전 준비, 끝 화면
import type { AppContext } from '../../core/registry';
import { classroomIcon, phraseIcon } from '../../ui/classroomIcons';
import type { Translatable } from '../../core/types';
import { h } from '../../core/dom';
import { holdWakeLock } from '../../core/wakeLock';
import { UI } from '../../i18n/ui';
import { fillTemplate, renderMulti } from '../../i18n/multi';
import { findNextPeriod, formatRemaining } from './schedule';
import { dayPlan } from '../../core/dayPlan';
import { playChime } from './chime';
import type { BreakPlan } from './types';
import { iconEl } from '../../ui/icons';
import { pageOf } from '../../data/subjects';
import { subjectPic } from '../../ui/pics';
import { mascotSvg, mascotFor } from '../../ui/mascots';
import './break.css';
import './breakScreen.css';

const RING = 2 * Math.PI * 90;

export function showBreakScreen(ctx: AppContext, plan: BreakPlan, now: () => Date = () => new Date()): () => void {
  const s = ctx.store.get();
  const langs = ctx.langs();
  let endAt = plan.endAt.getTime();
  let total = Math.max(1, endAt - now().getTime());

  const tasks: { icon: Element | string; text: Translatable; free?: boolean }[] = []; // free: 해도 되는 일(놀이 안내)
  const subject = s.subjects.find(x => x.id === plan.subjectId);
  const page = pageOf(subject);
  const withPage = (tpl: Translatable) => { const n = String(page); return fillTemplate(tpl, { subject: subject!, page: { ko: n, tr: Object.fromEntries(langs.map(l => [l, n])) } }); };
  if (subject && !subject.noBook) {
    const icon = subjectPic(subject.id, () => iconEl('book')) ?? iconEl('book');
    tasks.push({ icon, text: page !== null ? withPage(UI.bookPageTask) : fillTemplate(UI.bookTask, { subject }) });
  }
  for (const id of ['toilet', ...plan.extras]) {
    const p = s.phrases.find(x => x.id === id);
    if (p) tasks.push({ icon: phraseIcon(p), text: p });
  }
  if (plan.place) {
    const key = plan.place === 'out' ? 'sun' : 'home';
    tasks.push({ icon: classroomIcon(key) ?? iconEl(key), text: plan.place === 'out' ? UI.playOut : UI.playIn, free: true });
  }

  // 끝 화면에 보일 다음 과목. 창체처럼 책이 없는 시간은 시간표에서 찾는다
  const today = dayPlan(s, now());
  const upcoming = findNextPeriod(now(), today.bell);
  const planned = upcoming && s.subjects.find(x => x.id === today.subjects[upcoming.index]);
  const nextId = page !== null || subject ? subject?.id : planned?.noBook ? planned.id : null;
  const nextUp: Translatable | null = page !== null ? withPage(UI.endPage) : subject ?? (planned?.noBook ? planned : null);

  // 다음 수업 안내: 시계와 시정표가 맞을 때만 시작 시각을 함께 보인다
  const comingSubject = subject ?? planned;
  const nextInfo = h('div', { className: 'break-next' });
  const startAt = upcoming ? h('div', { className: 'break-next-at' }, upcoming.period.start + ' 시작') : null;
  if (upcoming && comingSubject) nextInfo.append(renderMulti({ ...comingSubject, ko: upcoming.period.label + ' ' + comingSubject.ko }, langs, 'break-next-name'), startAt!);

  const time = h('div', { className: 'break-time' });
  const ns = 'http://www.w3.org/2000/svg';
  const ring = document.createElementNS(ns, 'svg');
  ring.setAttribute('viewBox', '0 0 200 200');
  ring.classList.add('break-ring');
  ring.innerHTML = `<circle cx="100" cy="100" r="90" class="track"/><circle cx="100" cy="100" r="90" class="bar" stroke-dasharray="${RING}"/><circle cx="100" cy="100" r="98" class="edge"/><circle cx="100" cy="100" r="82" class="edge"/>`;
  const bar = ring.querySelector('.bar') as SVGCircleElement;

  const mascotId = mascotFor(s.mascot, now());
  const art = (pose: 'play' | 'sit' = 'play') => { const t = document.createElement('template'); t.innerHTML = mascotSvg(mascotId, { pose, cls: 'break-mascot' }); return t.content.firstElementChild!; };
  const overlay = h('div', { className: 'break-overlay' });
  const until = h('div', { className: 'break-until' }, renderMulti(UI.untilClass, langs));
  const pillLabel = h('div', { className: 'break-pill-label' }, '쉬는 시간');
  const reminder = subject && !subject.noBook
    ? (page !== null ? withPage(UI.bookPageTask) : fillTemplate({ ...UI.bookTask, ko: '{subject} 책을 꺼내요' }, { subject }))
    : nextUp;
  const ready = h('div', { className: 'break-ready' }, art('sit'),
    renderMulti({ ko: '자리에 앉아요', tr: { ru: 'Садимся на свои места', vi: 'Ngồi vào chỗ của mình' } }, langs),
    reminder ? h('div', { className: 'ready-book' }, renderMulti(reminder, langs)) : '');
  ready.hidden = true;
  const main = h('div', { className: 'break-main' },
    ready, renderMulti(UI.breakTitle, langs, 'break-title'),
    h('div', { className: 'break-hero' }, h('div', { className: 'break-clock' }, ring, h('div', { className: 'break-face' }, until, time)), pillLabel, h('div', { className: 'break-foot' }, art(), nextInfo)),
    h('div', { className: 'tasks', dataset: { size: tasks.length <= 3 ? 'l' : tasks.length <= 5 ? 'm' : tasks.length <= 8 ? 's' : 'xs' } }, ...tasks.map(t => {
      const card = h('button', { type: 'button', className: t.free ? 'task hand thin free' : 'task hand thin', title: '다 했으면 눌러요', onclick: () => { card.setAttribute('aria-pressed', String(card.classList.toggle('done'))); } },
        h('span', { className: 'task-icon' }, t.icon), renderMulti(t.text, langs), h('span', { className: 'task-done' }, iconEl('check')));
      card.setAttribute('aria-pressed', 'false');
      return card;
    })));
  const shift = (min: number) => (e: Event) => { e.stopPropagation(); endAt += min * 60e3; total = Math.max(1, total + min * 60e3); update(); };
  const minus = h('button', { className: 'btn', dataset: { action: 'minus' }, title: '1분 줄이기', ariaLabel: '1분 줄이기', onclick: shift(-1) }, iconEl('minus'), '1분');
  const controls = h('div', { className: 'break-controls' },
    minus,
    h('button', { className: 'btn', dataset: { action: 'plus' }, title: '1분 더하기', ariaLabel: '1분 더하기', onclick: shift(1) }, iconEl('plus'), '1분'),
    h('button', { className: 'btn', dataset: { action: 'minimize' }, title: '작게 접기', onclick: e => { e.stopPropagation(); overlay.classList.add('minimized'); } }, iconEl('fold'), '접기'),
    h('button', { className: 'btn', dataset: { action: 'close' }, title: '쉬는 시간 끝내기', ariaLabel: '쉬는 시간 끝내기', onclick: e => { e.stopPropagation(); close(); } }, iconEl('close'), '끝내기'));
  overlay.append(main, controls);
  // 접힌 상태에서는 남은 시간만 보이고, 누르면 다시 펼친다
  overlay.onclick = () => overlay.classList.remove('minimized');
  document.body.append(overlay);

  const release = holdWakeLock();
  let ended = false;
  let soon = false;
  let autoClose: ReturnType<typeof setTimeout> | undefined;

  const update = () => {
    const left = endAt - now().getTime();
    time.textContent = formatRemaining(left);
    time.classList.toggle('long', time.textContent.length > 5);
    bar.style.strokeDashoffset = String(RING * (1 - Math.min(1, Math.max(0, left) / total)));
    minus.disabled = left <= 60e3;
    overlay.classList.toggle('near', left <= 180e3 && total > 300e3);
    if (startAt) startAt.hidden = Math.abs(endAt - upcoming!.start.getTime()) >= 60e3;
    if (left > 0 && soon !== (left <= 60e3)) { // 1분 전: 색과 글자로 알린다
      soon = left <= 60e3;
      ready.hidden = !soon;
      main.querySelector<HTMLElement>('.tasks')!.hidden = soon;
      main.querySelector('.break-title')!.replaceWith(renderMulti(soon
        ? { ko: '수업 준비', tr: { ru: 'Готовимся к уроку', vi: 'Chuẩn bị vào học' } }
        : UI.breakTitle, langs, 'break-title'));
      overlay.classList.toggle('soon', soon);
      until.replaceChildren(renderMulti(soon ? UI.untilStart : UI.untilClass, langs));
      pillLabel.textContent = soon ? '앉을 준비' : '쉬는 시간';
    }
    if (left <= 0 && !ended) {
      ended = true;
      clearInterval(timer);
      overlay.classList.remove('minimized');
      overlay.replaceChildren(h('div', { className: 'break-end', onclick: close }, art('sit'), renderMulti(UI.classStart, langs),
        nextUp ? h('div', { className: 'break-end-next hand' }, subjectPic(nextId) ?? '', renderMulti(nextUp, langs)) : ''));
      autoClose = setTimeout(() => { close(); ctx.goHome(); }, 60e3);
      if (ctx.store.get().break.chime) playChime();
    }
  };
  const timer = setInterval(update, 250);
  update();

  function close() {
    clearInterval(timer);
    clearTimeout(autoClose);
    release();
    overlay.remove();
  }
  return close;
}
