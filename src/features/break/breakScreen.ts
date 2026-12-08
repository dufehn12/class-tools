import type { AppContext } from '../../core/registry';
import type { Translatable } from '../../core/types';
import { h } from '../../core/dom';
import { holdWakeLock } from '../../core/wakeLock';
import { UI } from '../../i18n/ui';
import { fillTemplate, renderMulti } from '../../i18n/multi';
import { formatRemaining } from './schedule';
import { playChime } from './chime';
import type { BreakPlan } from './types';
import { iconEl } from '../../ui/icons';
import { pageOf } from '../../data/subjects';
import { mascotSvg, mascotFor } from '../../ui/mascots';
import './break.css';

const RING = 2 * Math.PI * 90;

export function showBreakScreen(ctx: AppContext, plan: BreakPlan, now: () => Date = () => new Date()): () => void {
  const s = ctx.store.get();
  const langs = ctx.langs();
  const total = Math.max(1, plan.endAt.getTime() - now().getTime());

  const tasks: { icon: string; text: Translatable }[] = [];
  const subject = s.subjects.find(x => x.id === plan.subjectId);
  const page = pageOf(subject);
  if (page !== null) {
    const n = String(page);
    tasks.push({ icon: 'book', text: fillTemplate(UI.bookPageTask, { subject: subject!, page: { ko: n, tr: Object.fromEntries(langs.map(l => [l, n])) } }) });
  } else if (subject && !subject.noBook) tasks.push({ icon: 'book', text: fillTemplate(UI.bookTask, { subject }) });
  for (const id of ['toilet', ...plan.extras]) {
    const p = s.phrases.find(x => x.id === id);
    if (p) tasks.push({ icon: p.icon, text: p });
  }

  const time = h('div', { className: 'break-time' });
  const ns = 'http://www.w3.org/2000/svg';
  const ring = document.createElementNS(ns, 'svg');
  ring.setAttribute('viewBox', '0 0 200 200');
  ring.classList.add('break-ring');
  ring.innerHTML = `<circle cx="100" cy="100" r="90" class="track"/><circle cx="100" cy="100" r="90" class="bar" stroke-dasharray="${RING}"/><circle cx="100" cy="100" r="98" class="edge"/><circle cx="100" cy="100" r="82" class="edge"/>`;
  const bar = ring.querySelector('.bar') as SVGCircleElement;

  const mascotId = mascotFor(s.mascot, now());
  const art = (prop: 'cup' | 'wave') => { const t = document.createElement('template'); t.innerHTML = mascotSvg(mascotId, { prop, cls: 'break-mascot' }); return t.content.firstElementChild!; };
  const overlay = h('div', { className: 'break-overlay' });
  const main = h('div', { className: 'break-main' },
    renderMulti(UI.breakTitle, langs, 'break-title'),
    h('div', { className: 'break-hero' }, h('div', { className: 'break-clock' }, ring, time), art('cup')),
    renderMulti(UI.untilClass, langs, 'break-until'),
    h('div', { className: 'tasks' }, ...tasks.map(t => h('div', { className: 'task hand thin' },
      h('span', { className: 'task-icon' }, t.icon === 'book' ? iconEl('book') : t.icon), renderMulti(t.text, langs)))));
  const controls = h('div', { className: 'break-controls' },
    h('button', { className: 'btn', dataset: { action: 'minimize' }, title: '작게 접기', onclick: e => { e.stopPropagation(); overlay.classList.add('minimized'); } }, iconEl('fold'), '접기'),
    h('button', { className: 'btn', dataset: { action: 'close' }, title: '쉬는 시간 끝내기', ariaLabel: '쉬는 시간 끝내기', onclick: e => { e.stopPropagation(); close(); } }, iconEl('close'), '끝내기'));
  overlay.append(main, controls);
  // 접힌 상태에서는 남은 시간만 보이고, 누르면 다시 펼친다
  overlay.onclick = () => overlay.classList.remove('minimized');
  document.body.append(overlay);

  const release = holdWakeLock();
  let ended = false;

  const update = () => {
    const left = plan.endAt.getTime() - now().getTime();
    time.textContent = formatRemaining(left);
    time.classList.toggle('long', time.textContent.length > 5);
    bar.style.strokeDashoffset = String(RING * (1 - Math.max(0, left) / total));
    if (left <= 0 && !ended) {
      ended = true;
      clearInterval(timer);
      overlay.classList.remove('minimized');
      overlay.replaceChildren(h('div', { className: 'break-end', onclick: close }, art('wave'), renderMulti(UI.classStart, langs)));
      if (ctx.store.get().break.chime) playChime();
    }
  };
  const timer = setInterval(update, 250);
  update();

  function close() {
    clearInterval(timer);
    release();
    overlay.remove();
  }
  return close;
}
