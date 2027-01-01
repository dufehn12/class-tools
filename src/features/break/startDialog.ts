// 쉬는 시간 시작 창: 맨 위 '바로 시작'은 지난번 할 일 그대로, 아래에서 바꿀 수 있다
import type { AppContext } from '../../core/registry';
import { phraseIcon } from '../../ui/classroomIcons';
import type { Phrase } from '../../core/types';
import { h } from '../../core/dom';
import { LANGUAGES } from '../../i18n/languages';
import { findNextPeriod, manualEnd } from './schedule';
import { dayPlan } from '../../core/dayPlan';
import type { BreakPlan, Place } from './types';
import { MAX_SETS, parseSets, sameSet } from './sets';
import { readTool, writeTool } from '../../core/tools';
import { cachedWeather } from '../../dashboard/data';
import { playPlace } from '../../dashboard/tips';
import { iconEl } from '../../ui/icons';
import { pageOf, parsePage } from '../../data/subjects';
import './break.css';

export function openStartDialog(ctx: AppContext, now: () => Date = () => new Date()): Promise<BreakPlan | null> {
  const s = ctx.store.get();
  const today = dayPlan(s, now());
  const next = findNextPeriod(now(), today.bell);
  let subjectId = next ? today.subjects[next.index] : null;
  if (s.subjects.find(x => x.id === subjectId)?.noBook) subjectId = null; // 창체처럼 책이 없는 시간
  // 과목이 많아서, 이번 주 시간표에 있는 과목만 먼저 보여 준다
  const used = new Set(Object.values(s.timetable).flat().filter(Boolean) as string[]);
  let showAll = used.size === 0;
  const extras = s.lastExtras.filter(id => id !== 'toilet' && s.phrases.some(p => p.id === id));
  let minutes: number | null = null;
  const bookPage = (id: string | null) => pageOf(s.subjects.find(x => x.id === id));
  let page = bookPage(subjectId);
  let adding = false;

  let place: Place | undefined;
  const advice = playPlace(cachedWeather(s.school));

  const backdrop = h('div', { className: 'dialog-backdrop' });
  document.body.append(backdrop);

  return new Promise(resolve => {
    const finish = (plan: BreakPlan | null) => { backdrop.remove(); document.removeEventListener('keydown', onKey); resolve(plan); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') finish(null); };
    document.addEventListener('keydown', onKey);
    backdrop.onclick = e => { if (e.target === backdrop) finish(null); };

    const render = () => {
      const st = ctx.store.get();
      const pick = (label: string | Node, selected: boolean, data: Record<string, string>, onclick: () => void) =>
        h('button', { className: selected ? 'chip selected' : 'chip', dataset: data, onclick: () => { onclick(); render(); } }, label);

      const header = next
        ? `다음 수업: ${next.period.label} ${next.period.start} 시작`
        : '오늘 남은 수업이 없어요. 시간을 직접 정해 주세요.';

      const subjects = h('div', { className: 'chips' },
        pick('책 없음', subjectId === null, { subject: '' }, () => { subjectId = null; page = null; }),
        ...st.subjects.filter(sub => !sub.noBook && (showAll || used.has(sub.id) || sub.id === subjectId))
          .map(sub => pick(sub.ko, subjectId === sub.id, { subject: sub.id }, () => { subjectId = sub.id; page = bookPage(sub.id); })),
        ...(used.size ? [h('button', { className: 'chip add', dataset: { action: 'all-subjects' }, onclick: () => { showAll = !showAll; render(); } },
          showAll ? '시간표 과목만' : '모든 과목 보기')] : []));

      // 입력 중에는 다시 그리지 않는다 (아래 직접 입력 분과 같은 까닭)
      const pageInput = subjectId === null ? '' : h('label', { className: 'chip page' }, h('input', { type: 'number', min: '1', max: '999', placeholder: '__',
        dataset: { field: 'page' }, value: page === null ? '' : String(page),
        oninput: e => { page = parsePage((e.target as HTMLInputElement).value); drawPlan(); } }), '쪽부터');

      if (pageInput) subjects.append(pageInput);

      const phrases = h('div', { className: 'chips' },
        ...st.phrases.filter(p => p.id !== 'toilet').map(p =>
          pick(h('span', { className: 'phrase-choice' }, phraseIcon(p), p.ko), extras.includes(p.id), { phrase: p.id }, () => {
            const i = extras.indexOf(p.id);
            i < 0 ? extras.push(p.id) : extras.splice(i, 1);
          })),
        h('button', { className: 'chip add', dataset: { action: 'add-custom' }, onclick: () => { adding = true; render(); } }, '+ 직접 입력'));

      // 할 일 묶음: 누르면 그 할 일들로 바뀐다. 지금 고른 것에 이름을 붙여 담아 둔다
      const sets = readTool(ctx, 'break', parseSets);
      const known = (ids: string[]) => ids.filter(id => id !== 'toilet' && st.phrases.some(p => p.id === id));
      const current = sets.findIndex(x => extras.length > 0 && sameSet(known(x.extras), extras));
      const setRow = h('div', { className: 'chips break-sets' },
        ...sets.map((x, i) => pick(x.name, i === current, { set: String(i) }, () => { extras.splice(0, extras.length, ...known(x.extras)); })),
        current >= 0 ? h('button', { className: 'chip add', dataset: { action: 'delete-set' }, onclick: () => {
          if (confirm(`"${sets[current].name}" 묶음을 지울까요? 할 일 문구는 남아요.`)) { writeTool(ctx, 'break', { sets: sets.filter((_, i) => i !== current) }); render(); }
        } }, '이 묶음 지우기')
          : extras.length && sets.length < MAX_SETS ? h('button', { className: 'chip add', dataset: { action: 'save-set' }, onclick: () => {
            const name = prompt('고른 할 일을 묶음으로 담아요. 이름을 적어 주세요. (예: 미술 준비)')?.trim();
            if (name) { writeTool(ctx, 'break', { sets: [...sets, { name, extras: [...extras] }] }); render(); }
          } }, '+ 고른 할 일을 묶음으로') : '');

      const places = h('div', { className: 'chips' },
        pick('안내 안 함', !place, { place: '' }, () => { place = undefined; }),
        pick('밖에서 놀아도 돼요', place === 'out', { place: 'out' }, () => { place = 'out'; }),
        pick('교실에서 놀아요', place === 'in', { place: 'in' }, () => { place = 'in'; }),
        advice ? h('span', { className: 'break-advice' }, `${advice.why}${advice.place === 'in' ? '. 교실에서 놀기를 권해요' : ''}`) : '');

      const custom = adding ? customForm() : '';

      // 입력 중에는 다시 그리지 않는다: 다시 그리면 [시작] 첫 클릭이 사라진다
      const custMin = h('input', { type: 'number', min: '1', max: '120', placeholder: '__', dataset: { field: 'minutes' },
        value: minutes && ![5, 10, 15].includes(minutes) ? String(minutes) : '',
        oninput: () => {
          const v = Math.min(120, Math.floor(Number(custMin.value)));
          minutes = v > 0 ? v : null;
          start.disabled = !next && minutes === null;
          drawPlan();
          times.querySelectorAll<HTMLElement>('[data-minutes]').forEach(b =>
            b.classList.toggle('selected', b.dataset.minutes === (minutes === null ? '' : String(minutes))));
        } });
      const times = h('div', { className: 'chips' },
        ...(next ? [pick(`시정표대로 (${next.period.start})`, minutes === null, { minutes: '' }, () => { minutes = null; })] : []),
        ...[5, 10, 15].map(m => pick(`${m}분`, minutes === m, { minutes: String(m) }, () => { minutes = m; })),
        h('label', { className: 'chip' }, '직접 ', custMin, '분'));

      const start = h('button', { className: 'btn primary break-go', dataset: { action: 'start' }, disabled: !next && minutes === null,
        onclick: () => {
          if (subjectId) ctx.store.update(st => { const b = st.subjects.find(x => x.id === subjectId); if (b) { if (page === null) delete b.page; else b.page = page; } });
          finish({ endAt: minutes !== null ? manualEnd(now(), minutes) : next!.start, subjectId, extras: [...extras], ...(place ? { place } : {}) });
        } }, iconEl('play'), '바로 시작');
      // 지금 시작하면 어떻게 되는지 한 줄로
      const plan = h('p', { className: 'break-plan' });
      function drawPlan() {
        const book = st.subjects.find(x => x.id === subjectId);
        plan.textContent = [minutes !== null ? `${minutes}분 동안` : next ? `${next.period.start}까지` : '아래에서 시간을 골라 주세요',
          book ? `${book.ko} 책${page === null ? '' : ` ${page}쪽`}` : '', place === 'out' ? '밖에서 놀기' : place === 'in' ? '교실에서 놀기' : '', '화장실', ...extras.map(id => st.phrases.find(p => p.id === id)?.ko ?? '')].filter(Boolean).join(' · ');
      }
      drawPlan();
      const cancel = h('button', { className: 'btn', dataset: { action: 'cancel' }, onclick: () => finish(null) }, '취소');

      const expanded = backdrop.querySelector('details')?.open ?? false;
      backdrop.replaceChildren(h('div', { className: 'dialog hand', role: 'dialog', ariaModal: 'true', ariaLabel: '쉬는 시간 시작' },
        h('h2', {}, iconEl('cup'), '쉬는 시간 시작'),
        h('p', { className: 'next' }, header),
        h('div', { className: 'break-start hand focal' }, plan, start),
        h('details', { className: 'break-options', open: expanded },
          h('summary', {}, '책·할 일·노는 곳 바꾸기'),
          h('h3', {}, '다음 시간 책'), subjects,
          h('h3', {}, '할 일 (화장실 다녀오기는 항상 들어가요)'), setRow, phrases, custom,
          h('div', { className: 'break-line' }, h('h3', {}, '노는 곳'), places)),
        h('div', { className: 'break-line' }, h('h3', {}, '시간'), times),
        h('div', { className: 'actions' }, cancel)));
    };

    const customForm = () => {
      const ko = h('input', { placeholder: '할 일 (한국어)', dataset: { field: 'ko' } });
      const icon = h('input', { placeholder: '📌', maxLength: 4, className: 'icon-input', dataset: { field: 'icon' } });
      const trs = ctx.langs().map(code => h('input', {
        placeholder: `${LANGUAGES.find(l => l.code === code)?.name ?? code} (선택)`, dataset: { field: `tr-${code}`, lang: code } }));
      const save = h('button', { className: 'btn', dataset: { action: 'save-custom' }, onclick: () => {
        if (!ko.value.trim()) return ko.focus();
        const tr: Record<string, string> = {};
        for (const input of trs) if (input.value.trim()) tr[input.dataset.lang!] = input.value.trim();
        const phrase: Phrase = { id: `custom-${Date.now()}`, icon: icon.value.trim() || '📌', ko: ko.value.trim(), tr, custom: true };
        ctx.store.update(st => { st.phrases.push(phrase); });
        extras.push(phrase.id);
        adding = false;
        render();
      } }, '저장');
      return h('div', { className: 'custom-form' }, icon, ko, ...trs, save);
    };

    render();
    backdrop.querySelector<HTMLElement>('[data-action="start"]')!.focus(); // Enter로 바로 시작
  });
}
