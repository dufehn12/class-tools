// 쉬는 시간 화면: 남은 시간, 할 일, 끝나기 1분 전 준비, 끝 화면
import type { AppContext } from '../../core/registry';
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

const RING = 2 * Math.PI * 90;

export function showBreakScreen(ctx: AppContext, plan: BreakPlan, now: () => Date = () => new Date()): () => void {
  const s = ctx.store.get();
  const langs = ctx.langs();
  let endAt = plan.endAt.getTime();
  let total = Math.max(1, endAt - now().getTime());

  const taskIcon = (key: string) => {
    const drawing = {
      home: '<path fill="#ffe3a3" d="M12 29h40v26H12z"/><path fill="#ed946b" d="M5 30 32 7l27 23Z"/><path fill="#9cd7cb" d="M25 55V37h14v18"/><circle cx="32" cy="21" r="3" fill="white"/>',
      sun: '<path d="M32 3v7m0 44v7M3 32h7m44 0h7M11 11l5 5m32 32 5 5M11 53l5-5m32-32 5-5"/><circle cx="32" cy="32" r="17" fill="#ffd360"/><path d="M26 30v1m12-1v1m-9 6q3 3 6 0"/>',
      '🚻': '<rect x="4" y="5" width="56" height="54" rx="12" fill="#9bd8e6"/><g fill="#fff9e9" stroke-width="2.4"><circle cx="20" cy="19" r="5"/><circle cx="44" cy="19" r="5"/><path d="M16 49V38h-3V27h14v11h-3v11zM40 49v-8h-5l5-14h8l5 14h-5v8z"/></g>',
    }[key];
    if (!drawing) return key === 'book' ? iconEl(key) : key;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox','0 0 64 64');
    svg.innerHTML = '<g stroke="#654637" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">' + drawing + '</g>';
    return svg;
  };
  const tasks: { icon: string; text: Translatable; subjectId?: string }[] = [];
  const subject = s.subjects.find(x => x.id === plan.subjectId);
  const page = pageOf(subject);
  const withPage = (tpl: Translatable) => { const n = String(page); return fillTemplate(tpl, { subject: subject!, page: { ko: n, tr: Object.fromEntries(langs.map(l => [l, n])) } }); };
  if (page !== null) {
    tasks.push({ icon: 'book', text: withPage(UI.bookPageTask), subjectId: subject!.id });
  } else if (subject && !subject.noBook) tasks.push({ icon: 'book', text: fillTemplate(UI.bookTask, { subject }), subjectId: subject.id });
  if (plan.place) tasks.push({ icon: plan.place === 'out' ? 'sun' : 'home', text: plan.place === 'out' ? UI.playOut : UI.playIn });
  for (const id of ['toilet', ...plan.extras]) {
    const p = s.phrases.find(x => x.id === id);
    if (p) tasks.push({ icon: p.icon, text: p });
  }

  // 끝 화면에 보일 다음 과목. 창체처럼 책이 없는 시간은 시간표에서 찾는다
  const today = dayPlan(s, now());
  const upcoming = findNextPeriod(now(), today.bell);
  const planned = upcoming && s.subjects.find(x => x.id === today.subjects[upcoming.index]);
  const nextId = page !== null || subject ? subject?.id : planned?.noBook ? planned.id : null;
  const nextUp: Translatable | null = page !== null ? withPage(UI.endPage) : subject ?? (planned?.noBook ? planned : null);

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
    h('div', { className: 'break-hero' }, h('div', { className: 'break-clock' }, ring, time), pillLabel, until, art()),
    h('div', { className: 'tasks', dataset: { size: tasks.length <= 3 ? 'l' : tasks.length <= 5 ? 'm' : tasks.length <= 8 ? 's' : 'xs' } }, ...tasks.map(t => {
      const card = h('button', { type: 'button', className: 'task hand thin', title: '다 했으면 눌러요', onclick: () => { card.setAttribute('aria-pressed', String(card.classList.toggle('done'))); } },
        h('span', { className: 'task-icon' }, subjectPic(t.subjectId, () => iconEl(t.icon)) ?? taskIcon(t.icon)), renderMulti(t.text, langs), h('span', { className: 'task-done' }, iconEl('check')));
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
    if (left > 0 && soon !== (left <= 60e3)) { // 1분 전: 색과 글자로 알린다
      soon = left <= 60e3;
      ready.hidden = !soon;
      main.querySelector<HTMLElement>('.tasks')!.hidden = soon;
      main.querySelector('.break-title')!.replaceWith(renderMulti(soon
        ? { ko: '수업 준비', tr: { ru: 'Готовимся к уроку', vi: 'Chuẩn bị vào học' } }
        : UI.breakTitle, langs, 'break-title'));
      overlay.classList.toggle('soon', soon);
      until.replaceChildren(renderMulti(soon ? UI.sitReady : UI.untilClass, langs));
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
