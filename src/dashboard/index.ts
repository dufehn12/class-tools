// 첫 화면(우리 반 대시보드): 시계·날씨, 지금 수업, 선생님 한마디, 시간표, 급식, 자주 쓰는 도구
import type { AppContext, FeatureDef } from '../core/registry';
import type { Settings, Translatable } from '../core/types';
import { h } from '../core/dom';
import { fullscreenButton, openBreakLazy } from '../core/shell';
import { LANGUAGES } from '../i18n/languages';
import { translationsFor } from '../i18n/multi';
import { iconEl, weatherIcon, dustFace } from '../ui/icons';
import { subjectPic } from '../ui/pics';
import { mascotSvg, mascotFor, type Expr } from '../ui/mascots';
import { dayName, dayState, nextSchoolDay, notesFor, planMessage, plannedMessage, todayRows, todaysMessage, weeklyNotes, ymd, type DayState } from './day';
import { openDayDialog } from './dayDialog';
import { dishItem, noCodes, openMeal, openWeather } from './big';
import { weatherTips } from './tips';
import { translate } from '../i18n/phrasebook';
import { watchedAllergens } from '../data/allergens';
import { toolArt } from '../ui/toolArt';
import { favoritesOf } from './favorites';
import { getWeather, getMeal, getSchoolEvents, upcoming, type DayEvent, dustGrade, weatherKind, DUST_LABEL, WEATHER_LABEL, type Weather, type Meal } from './data';
import { pageOf, parsePage } from '../data/subjects';
import { backupState, resumeBackup, BACKUP_EVENT } from '../core/backup';
import './dashboard.css';

type Fetch = (url: string) => Promise<{ ok: boolean; json(): Promise<any> }>;
export interface DashDeps { fetch: Fetch; now: () => Date; openBreak: (ctx: AppContext) => void }

const DAYS = ['일', '월', '화', '수', '목', '금', '토'];
const hm = (d: Date) => `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
const html = (s: string) => { const t = document.createElement('template'); t.innerHTML = s.trim(); return t.content.firstElementChild!; };

// 아이들이 보는 고정 문구
const TALK = {
  before: { ko: '곧 시작해요', tr: { ru: 'Скоро начнём', vi: 'Sắp bắt đầu rồi' } },
  break: { ko: '쉬는 시간', tr: { ru: 'Перемена', vi: 'Giờ ra chơi' } },
  lunch: { ko: '점심시간', tr: { ru: 'Обед', vi: 'Giờ ăn trưa' } },
  soon: { ko: '자리에 앉아요', tr: { ru: 'Садимся на места', vi: 'Về chỗ ngồi nào' } },
  after: { ko: '수업 끝!', tr: { ru: 'Уроки закончились', vi: 'Hết giờ học rồi' } },
  weekend: { ko: '즐거운 주말', tr: { ru: 'Хороших выходных', vi: 'Cuối tuần vui vẻ' } },
  holiday: { ko: '즐거운 쉬는 날', tr: { ru: 'Хорошего отдыха', vi: 'Ngày nghỉ vui vẻ' } },
} satisfies Record<string, Translatable>;

// 글자를 max(u)부터 줄여 가며 칸에 들어가는 가장 큰 크기를 찾는다
function fit(el: HTMLElement, max: number, min: number, over: () => boolean): void {
  el.classList.remove('squeezed');
  const set = (size: number) => { el.style.fontSize = 'calc(var(--u) * ' + size.toFixed(1) + ')'; };
  set(max);
  if (!over()) return;
  let lo = min, hi = max;
  while (hi - lo > 0.18) {
    const mid = (hi + lo) / 2;
    set(mid);
    if (over()) hi = mid;
    else lo = mid;
  }
  set(lo);
  if (over()) el.classList.add('squeezed'); // 가장 작게 해도 넘치면 낱말 중간에서라도 줄을 바꾼다
}
const wide = (el: HTMLElement) => el.scrollWidth > el.clientWidth + 1;
const tall = (el: HTMLElement) => el.scrollHeight > el.clientHeight + 1;

const defaultDeps: DashDeps = {
  fetch: u => fetch(u),
  now: () => new Date(),
  openBreak: openBreakLazy,
};

export function mountDashboard(el: HTMLElement, ctx: AppContext, features: FeatureDef[], deps: DashDeps = defaultDeps): () => void {
  const root = h('div', { className: 'dash' });
  el.append(root);

  const top = h('header', { className: 'dash-top' });
  const now = h('section', { className: 'dash-now hand focal', ariaLive: 'polite' });
  const msg = h('section', { className: 'dash-msg hand' });
  const tt = h('section', { className: 'dash-tt hand' });
  const meal = h('section', { className: 'dash-meal hand' });
  const tools = h('nav', { className: 'dash-tools', ariaLabel: '수업 도구' });
  root.append(top, now, msg, h('div', { className: 'dash-bottom' }, tt, meal), tools);

  let weather: Weather | null | 'loading' | 'error' = 'loading';
  let mealData: Meal | null | 'loading' | 'error' = 'loading';
  let mealDay = '';
  let schoolEvents: DayEvent[] = [];
  let eventsDay = '';
  let editing = false;
  const s = () => ctx.store.get();
  const hasSchool = () => !!s().school.code;
  const subjectOf = (id: string | null) => s().subjects.find(x => x.id === id);

  let closeBig = () => {};
  // 학사일정의 쉬는 날 (첫 화면에서 숨긴 행사는 뺀다)
  const offDays = () => new Set(schoolEvents.filter(e => e.off && !s().hiddenEvents.includes(e.name)).map(e => e.date));
  const stateOf = (d: Date) => dayState(d, s(), offDays().has(ymd(d)));

  // 수업이 끝난 뒤와 주말에는 시간표·급식·준비물이 다음 수업일로 넘어간다. null = 한동안 수업 없음
  const target = (d: Date): { day: Date | null; name: string } => {
    const { kind } = stateOf(d);
    if (kind !== 'after' && kind !== 'weekend') return { day: d, name: '오늘' };
    const day = nextSchoolDay(d, offDays(), s());
    return { day, name: day ? dayName(d, day) : '오늘' };
  };

  // ── 맨 위: 반 이름 · 날짜 · 시계 / 날씨
  const renderTop = () => {
    const d = deps.now();
    const ampm = d.getHours() < 12 ? '오전' : '오후';
    const time = (d.getHours() % 12 || 12) + ':' + String(d.getMinutes()).padStart(2, '0');
    const when = h('div', { className: 'dash-when' },
      h('span', { className: 'dash-clock' }, h('small', {}, ampm), time),
      h('div', { className: 'dash-today' },
        h('span', { className: 'dash-date' }, `${d.getMonth() + 1}월 ${d.getDate()}일 ${DAYS[d.getDay()]}요일`),
        h('span', { className: 'dash-class' }, s().classroom.name || '우리 반')));
    top.replaceChildren(when, renderDays(), renderWeather());
  };

  // 다가오는 날: 선생님이 넣은 날 + 나이스 학사일정. 학교 행사는 눌러서 숨길 수 있다
  const renderDays = (): Node | string => {
    const list = upcoming([...s().events, ...schoolEvents.map(e => ({ ...e, school: true }))], s().hiddenEvents, ymd(deps.now()), 2); // 맨 위 줄이 두 줄로 넘치지 않게 2개
    if (!list.length) return '';
    return h('div', { className: 'dash-days' }, ...list.map(e => {
      // 이름이 길면 이름만 … 으로 줄이고 D-숫자는 늘 보이게
      const label = () => [iconEl('calendar'), h('span', { className: 'dash-day-name', title: e.name }, e.name), ' ', h('b', {}, e.days === 0 ? 'D-DAY' : `D-${e.days}`)];
      if (!e.school) return h('span', { className: 'dash-day' }, ...label());
      return h('button', { className: 'dash-day', title: '눌러서 첫 화면에서 숨기기',
        onclick: () => { if (confirm(`"${e.name}"을(를) 첫 화면에서 숨길까요?`)) ctx.store.update(st => { st.hiddenEvents.push(e.name); }); } },
        ...label());
    }));
  };

  const renderWeather = (): HTMLElement => {
    const box = h('div', { className: 'dash-weather' });
    const fresh = !s().school.code && !s().roster.length && !Object.values(s().timetable).flat().some(Boolean);
    if (fresh) { // 처음 켠 컴퓨터
      box.append(h('a', { className: 'dash-hint', href: '#/settings' }, iconEl('school'), '설정에서 학교를 고르면 날씨와 급식이 나와요. 쓰던 백업도 불러와요'));
      return box;
    }
    if (!hasSchool()) {
      box.append(h('a', { className: 'dash-hint', href: '#/settings' }, iconEl('school'), '설정에서 학교를 고르면 날씨와 급식이 나와요'));
      return box;
    }
    if (weather === 'loading') { box.append(h('span', { className: 'dash-faint' }, '날씨 불러오는 중…')); return box; }
    if (!weather || weather === 'error') { box.append(h('span', { className: 'dash-faint' }, '날씨를 불러오지 못했어요')); return box; }
    const kind = weatherKind(weather.code);
    const w = weather;
    const row = h('button', { type: 'button', className: 'dash-wx', title: '눌러서 날씨 크게 보기', dataset: { action: 'big-weather' }, onclick: () => { closeBig = openWeather(ctx, w, deps.now()); } });
    box.append(row);
    row.append(html(weatherIcon(kind)), h('span', { className: 'dash-temp', title: WEATHER_LABEL[kind] }, `${weather.temp}°`),
      h('span', { className: 'dash-range' }, `낮 ${weather.max}° · 밤 ${weather.min}°`));
    const g = dustGrade(weather.pm10, weather.pm25);
    if (g !== null) {
      const chip = h('span', { className: `dash-dust g${g}`, title: `PM10 ${weather.pm10 ?? '-'} · PM2.5 ${weather.pm25 ?? '-'} ㎍/㎥` });
      chip.append(html(dustFace(g)), `미세먼지 ${DUST_LABEL[g]}`);
      row.append(chip);
    }
    const tip = weatherTips(w, deps.now(), ymd(deps.now())).find(t => t.notable);
    if (tip) box.append(h('span', { className: 'dash-tip' }, tip.ko));
    return box;
  };

  // ── 지금 칸: 몇 교시 · 무슨 수업
  const nowContent = (st: DayState, d: Date): { kind: string; label: string; big: string; sub?: string; tr?: Translatable; bar?: number; left?: string; expr: Expr } => {
    switch (st.kind) {
      case 'class': {
        const subj = subjectOf(st.slot.subjectId);
        const total = st.endsAt.getTime() - st.startsAt.getTime();
        const leftMs = st.endsAt.getTime() - d.getTime();
        return { kind: 'class', label: `${subj ? `지금은 ${st.slot.period.label}` : '지금은'}${st.slot.note ? ` · ${st.slot.note}` : ''}`, big: subj?.ko ?? st.slot.period.label,
          tr: subj,
          bar: leftMs / total, sub: `${hm(st.endsAt)}까지`, left: `${Math.max(1, Math.ceil(leftMs / 60e3))}분 남음`, expr: 'happy' };
      }
      case 'break': case 'lunch': case 'before': {
        const subj = subjectOf(st.next.subjectId);
        const next = `${st.next.period.label}${subj ? ` ${subj.ko}` : ''}${st.next.note ? ` (${st.next.note})` : ''}`;
        const mins = Math.max(1, Math.ceil((st.startsAt.getTime() - d.getTime()) / 60e3));
        // 1분 전: 칸 색과 말을 바꿔 자리에 앉게 한다
        if (st.startsAt.getTime() - d.getTime() <= 60e3) return { kind: 'soon', label: `곧 ${next}`, big: TALK.soon.ko, tr: TALK.soon, sub: `${hm(st.startsAt)}에 시작`, left: '1분 전', expr: 'happy' };
        if (st.kind === 'before') return { kind: 'before', label: TALK.before.ko, big: next, tr: TALK.before, sub: `${hm(st.startsAt)}에 시작`, left: `${mins}분 뒤`, expr: 'happy' };
        if (st.kind === 'lunch') return { kind: 'lunch', label: '맛있게 먹어요', big: TALK.lunch.ko, tr: TALK.lunch, sub: `다음은 ${next}`, left: `${hm(st.startsAt)} 시작`, expr: 'happy' };
        return { kind: 'break', label: '잠깐 쉬어요', big: TALK.break.ko, tr: TALK.break, sub: `다음은 ${next}`, left: `${mins}분 뒤 시작`, expr: 'happy' };
      }
      case 'last-lunch': return { kind: 'lunch', label: '맛있게 먹어요', big: TALK.lunch.ko, tr: TALK.lunch, sub: '먹고 나면 집에 갈 준비를 해요', left: `${hm(st.endsAt)}까지`, expr: 'happy' };
      case 'after': return { kind: 'after', label: '오늘도 수고했어요', big: TALK.after.ko, tr: TALK.after, sub: meet(d), expr: 'happy' };
      default: return { kind: 'weekend', label: '오늘은 쉬는 날', big: (st.holiday ? TALK.holiday : TALK.weekend).ko, tr: st.holiday ? TALK.holiday : TALK.weekend, sub: meet(d), expr: 'sleep' };
    }
  };

  const meet = (d: Date) => {
    const t = target(d);
    return !t.day ? '건강하게 지내요' : t.name === '내일' ? '내일 또 만나요' : `${t.name}에 만나요`;
  };
  // 번역 줄: 국기 + 글자
  const trLine = (item: Translatable) => h('div', { className: 'dash-now-tr' }, ...translationsFor(item, ctx.langs()).map(t => {
    const flag = LANGUAGES.find(l => l.code === t.lang)?.flag;
    return h('span', { lang: t.lang }, flag ? h('img', { className: 'flag', src: flag, alt: '' }) : '', t.text);
  }));

  // 책 쪽수: 눌러서 바로 고친다 (쉬는 시간 창을 안 연 날을 위해)
  const pageButton = (id: string, name: string, page: number | null) => h('button', {
    className: 'dash-page' + (page === null ? ' empty' : ''), dataset: { action: 'page' }, title: '눌러서 쪽수 고치기',
    onclick: () => {
      const v = prompt(`${name} 몇 쪽부터 할까요? (비우면 지워요)`, page === null ? '' : String(page));
      if (v === null) return;
      const p = parsePage(v);
      ctx.store.update(st => { const b = st.subjects.find(x => x.id === id); if (b) { if (p === null) delete b.page; else b.page = p; } });
    } }, page === null ? '쪽수 적기' : `${page}쪽`);

  const renderNow = () => {
    const d = deps.now();
    const st = stateOf(d);
    const c = nowContent(st, d);
    now.dataset.state = c.kind;
    const bookId = st.kind === 'class' ? st.slot.subjectId : st.kind === 'break' || st.kind === 'lunch' || st.kind === 'before' ? st.next.subjectId : null;
    const book = subjectOf(bookId);
    const pageBtn = book && !book.noBook ? pageButton(book.id, book.ko, pageOf(book)) : null;
    const big = h('div', { className: 'dash-now-big' }, c.big);
    // 아침·점심·하교 때는 그때 할 일(하루 습관) 화면으로 바로 갈 수 있다
    const habit = { before: '아침에 할 일', lunch: '점심에 할 일', after: '집에 갈 때' }[c.kind];
    const label = h('div', { className: 'dash-now-label' }, c.label);
    if (habit && features.some(f => f.id === 'routine')) label.append(h('a', { className: 'dash-habit', href: '#/f/routine' }, iconEl('list'), habit));
    const kids: Node[] = [label, st.kind === 'class' && pageBtn ? h('div', { className: 'dash-now-bigrow' }, big, pageBtn) : big];
    if (c.tr && translationsFor(c.tr, ctx.langs()).length) kids.push(trLine(c.tr));
    const line = h('div', { className: 'dash-now-line' });
    if (c.sub) line.append(h('span', { className: 'dash-now-sub' }, c.sub));
    if (st.kind !== 'class' && pageBtn) line.append(pageBtn);
    if (c.bar !== undefined) {
      const bar = h('span', { className: 'dash-bar', role: 'progressbar', ariaLabel: '남은 수업 시간', ariaValueNow: String(Math.round(c.bar * 100)), ariaValueMin: '0', ariaValueMax: '100' });
      bar.append(h('i', { style: `width:${Math.min(100, Math.max(2, c.bar * 100))}%` } as any));
      line.append(bar);
    }
    if (c.left) line.append(h('span', { className: 'dash-now-left' }, c.left));
    const art = html(mascotSvg(mascotFor(s().mascot, d), { pose: ['break','weekend','after'].includes(c.kind) ? 'play' : ['before','soon'].includes(c.kind) ? 'sit' : 'read', expr: c.expr, cls: 'dash-mascot' }));
    now.replaceChildren(h('div', { className: 'dash-now-body' }, h('div', { className: 'dash-now-text' }, ...kids), art), line);
    fitNow();
  };
  const fitNow = () => {
    const box = now.querySelector<HTMLElement>('.dash-now-text')!, big = now.querySelector<HTMLElement>('.dash-now-big')!;
    fit(big, 10, 3, () => tall(box) || wide(box) || wide(big));
  };

  // ── 선생님 한마디: 누르면 그 자리에서 고친다. 오늘 하루만 보이고, 안 쓰면 기본 문구가 돌아간다
  // 수업 중에는 오늘·내일 안내, 끝난 뒤에는 다음 수업일 준비물. 같은 날 것은 한 줄로 모은다
  const notes = (d: Date): [string, string][] => {
    const t = target(d);
    const list = t.name === '오늘' ? weeklyNotes(s(), d) : notesFor(s(), d, t.day!);
    const by = new Map<string, string[]>();
    for (const n of list) by.set(n.label, [...(by.get(n.label) ?? []), n.text]);
    return [...by].map(([label, texts]) => [label, texts.join(', ')]);
  };
  const msgKey = (d: Date) => JSON.stringify([todaysMessage(s(), d), notes(d)]);
  let shownMsg = '';

  const renderMsg = () => {
    const d = deps.now();
    shownMsg = msgKey(d);
    const m = todaysMessage(s(), d);
    const title = h('h2', { className: 'dash-msg-title' }, iconEl('chat'), '선생님 한마디');
    if (!editing) {
      const text = h('button', { className: 'dash-msg-text', title: '눌러서 오늘의 한마디 쓰기', dataset: { action: 'edit-message' },
        onclick: () => { editing = true; renderMsg(); } }, h('span', {}, m.text));
      title.append(h('span', { className: 'dash-msg-hint' }, iconEl('pencil'), m.custom ? '눌러서 고치기' : '눌러서 쓰기'));
      const list = notes(d);
      const tr = (ko: string) => (ctx.langs().length ? translationsFor(translate(s(), ko), ctx.langs()) : []).map(x => h('span', { lang: x.lang }, x.text));
      const said = tr(m.text);
      msg.replaceChildren(title, text, said.length ? h('div', { className: 'dash-msg-tr' }, ...said) : '',
        list.length ? h('ul', { className: 'dash-weekly' }, ...list.map(([label, t]) => { const x = tr(t); return h('li', {}, h('b', {}, `${label}:`), ` ${t}`, x.length ? h('small', {}, ...x) : ''); })) : '');
      fitMsg();
      return;
    }
    const area = h('textarea', { className: 'dash-msg-input', value: m.custom ? m.text : '', placeholder: m.text, rows: 3, maxLength: 80, dataset: { field: 'message' } });
    const done = () => { editing = false; renderMsg(); };
    const save = () => {
      const v = area.value.trim();
      editing = false;
      const day = ymd(deps.now());
      ctx.store.update(st => { st.message.text = v; st.message.date = v ? day : ''; planMessage(st, day, '', day); });
      renderMsg();
    };
    // 다음 수업일에 보일 한마디를 미리 쓴다. 비우고 누르면 미리 쓴 것을 지운다
    const next = nextSchoolDay(deps.now(), offDays(), s());
    const nextName = next ? dayName(deps.now(), next) : '';
    const planned = next ? plannedMessage(s(), ymd(next)) : '';
    const plan = () => { editing = false; ctx.store.update(st => planMessage(st, ymd(next!), area.value, ymd(deps.now()))); renderMsg(); };
    // 기본 문구를 차례로 넣어 본다
    const ideas = s().message.defaults.filter(x => x.trim());
    let idea = -1;
    area.onkeydown = e => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); save(); }
      if (e.key === 'Escape') done();
    };
    const actions = h('div', { className: 'dash-msg-actions' },
      ideas.length ? h('button', { className: 'btn quiet', dataset: { action: 'idea-message' }, onclick: () => { idea = (idea + 1) % ideas.length; area.value = ideas[idea]; area.focus(); } }, '문구 고르기') : '',
      h('button', { className: 'btn quiet', onclick: done }, '취소'),
      m.custom ? h('button', { className: 'btn quiet', dataset: { action: 'clear-message' }, onclick: () => { area.value = ''; save(); } }, '기본 문구로') : '',
      next ? h('button', { className: 'btn', dataset: { action: 'plan-message' }, title: `${nextName}에 보일 한마디로 미리 써 두기`, onclick: plan }, `${nextName === '내일' ? '내일' : `${nextName}에`} 보이기`) : '',
      h('button', { className: 'btn primary', dataset: { action: 'save-message' }, onclick: save }, iconEl('check'), '오늘 한마디로'));
    msg.replaceChildren(title, area, h('p', { className: 'dash-msg-note' }, planned ? `${nextName}에 보일 한마디: ${planned}` : '하루만 보여요. Enter 저장, Esc 취소'), actions);
    area.focus();
  };

  const fitMsg = () => {
    const box = msg.querySelector<HTMLElement>('.dash-msg-text'), text = box?.querySelector<HTMLElement>('span');
    if (box && text) fit(text, 3.65, 2, () => text.offsetHeight > box.clientHeight || wide(text));
  };

  // ── 왼쪽 아래: 오늘 시간표 (수업이 끝나면 다음 수업일)
  const renderTT = () => {
    const d = deps.now();
    const st = stateOf(d);
    const t = target(d);
    const today = t.name === '오늘';
    const title = h('h2', { className: 'dash-corner-title' }, iconEl('calendar'), `${t.name} 시간표`,
      h('button', { type: 'button', className: 'dash-tt-edit', dataset: { action: 'change-day' }, onclick: () => { closeBig = openDayDialog(ctx, st.kind === 'weekend' && !st.holiday ? t.day ?? d : st.kind === 'after' ? t.day ?? d : d, deps.now); } }, iconEl('pencil'), '하루만 바꾸기'));
    tt.classList.toggle('next-day', !today);
    if (!t.day) { tt.replaceChildren(title, h('p', { className: 'dash-faint' }, '한동안 수업이 없어요')); return; }
    if (!today && !/^\d/.test(t.name)) title.append(h('span', { className: 'dash-tt-date' }, `${t.day.getMonth() + 1}월 ${t.day.getDate()}일 ${DAYS[t.day.getDay()]}요일`));
    const rows = todayRows(t.day, s());
    if (!rows.some(r => r.kind === 'period' && r.slot.subjectId)) title.append(h('a', { className: 'dash-tt-date', href: '#/settings' }, '설정에서 시간표를 넣어 주세요'));
    const curIdx = st.kind === 'class' ? st.slot.index : -1;
    const nextIdx = st.kind === 'break' || st.kind === 'lunch' || st.kind === 'before' ? st.next.index : -1;
    const lastDone = !today ? -1 : st.kind === 'class' ? st.slot.index : st.kind === 'last-lunch' ? 99 : nextIdx;
    const list = h('ol', { className: 'dash-tt-list' });
    for (const row of rows) {
      if (row.kind === 'lunch') {
        const lunchNow = st.kind === 'lunch' || st.kind === 'last-lunch';
        list.append(h('li', { className: `lunch${lunchNow ? ' cur' : ''}` }, h('span', {}, '점심'), h('small', {}, row.start)));
        continue;
      }
      const i = row.slot.index;
      const subj = subjectOf(row.slot.subjectId);
      const cls = i === curIdx ? 'cur' : i === nextIdx ? 'next' : i < lastDone ? 'done' : '';
      const art = i === curIdx || i === nextIdx ? subjectPic(subj?.id) : null; // 지금과 다음 과목에만
      list.append(h('li', { className: cls, ariaCurrent: i === curIdx ? 'step' : null } as any, art ?? '', h('span', {}, subj?.ko ?? '—'), h('small', {}, row.slot.note || row.slot.period.label), row.slot.changed ? h('i', { className: 'dash-tt-new' }, '바뀜') : ''));
    }
    tt.replaceChildren(title, list);
    fitTT();
  };
  const fitTT = () => {
    const items = [...tt.querySelectorAll<HTMLElement>('li')];
    for (const li of items) {
      li.querySelector('span')!.style.fontSize = 'calc(var(--u) * 2.9)';
      const art = li.querySelector<HTMLElement>('.subj-pic');
      if (art) art.hidden = false;
    }
    for (const li of items) {
      const name = li.querySelector('span')!;
      const art = li.querySelector<HTMLElement>('.subj-pic');
      if (wide(name) || tall(li) || name.classList.contains('squeezed')) fit(name, 2.9, 1.4, () => wide(name) || tall(li));
      if (art) art.hidden = art.offsetHeight < art.offsetWidth * 0.6; // 두 줄짜리 이름처럼 자리가 없으면 글자만
    }
  };

  // ── 오른쪽 아래: 급식
  const renderMeal = () => {
    const { name } = target(deps.now());
    const title = h('h2', { className: 'dash-corner-title' }, iconEl('bowl'), `${name} 급식`);
    if (!hasSchool()) { meal.replaceChildren(title, h('a', { className: 'dash-faint', href: '#/settings' }, '설정에서 학교를 골라 주세요')); return; }
    if (mealData === 'loading') { meal.replaceChildren(title, h('p', { className: 'dash-faint' }, '불러오는 중…')); return; }
    if (mealData === 'error') { meal.replaceChildren(title, h('p', { className: 'dash-faint' }, '급식을 불러오지 못했어요')); return; }
    if (!mealData) { meal.replaceChildren(title, h('p', { className: 'dash-faint' }, `${name}은 급식이 없어요`)); return; }
    const watch = watchedAllergens(s()), data = mealData;
    if (noCodes(data, watch)) title.append(h('span', { className: 'dash-kcal' }, '알레르기 번호 없음'));
    else if (mealData.kcal) title.append(h('span', { className: 'dash-kcal' }, `${mealData.kcal} kcal`));
    meal.replaceChildren(title, h('ul', { className: 'dash-meal-list' }, ...data.dishes.map((_, i) => dishItem(data, i, watch))),
      h('button', { type: 'button', className: 'dash-meal-open', title: '눌러서 이번 주 급식 크게 보기', ariaLabel: '이번 주 급식 크게 보기', dataset: { action: 'big-meal' },
        onclick: () => { closeBig = openMeal(ctx, target(deps.now()).day ?? deps.now(), deps.fetch); } }));
    fitMeal();
  };
  const fitMeal = () => {
    const ul = meal.querySelector<HTMLElement>('.dash-meal-list');
    if (!ul) return;
    ul.style.gridTemplateRows = `repeat(${Math.ceil(ul.children.length / 2)}, auto)`;
    fit(ul, 2.6, 1.4, () => tall(ul) || ([...ul.children] as HTMLElement[]).some(wide));
  };

  // ── 맨 아래: 꺼내 둔 도구와 도구 모음
  const full = fullscreenButton();
  full.classList.add('quiet', 'dash-tool');
  const languageButton = h('button', { type: 'button', className: 'btn dash-tool lang-open',
    dataset: { action: 'languages' }, title: '번역 언어 고르기', ariaHasPopup: 'dialog' });
  const languageDialog = h('dialog', { className: 'language-picker', role: 'dialog', ariaLabel: '번역 언어 고르기' });
  languageDialog.onclose = () => { if (!languageDialog.open) languageDialog.remove(); };
  languageButton.onclick = () => {
    const choices = LANGUAGES.map(l => {
      const input = h('input', { type: 'checkbox', value: l.code, checked: s().languages.includes(l.code) });
      const label = h('label', {}, input, h('img', { src: l.flag, alt: '' }),
        h('strong', {}, l.code === 'ru' ? '러시아어' : l.code === 'vi' ? '베트남어' : l.name),
        h('span', { lang: l.code }, l.name));
      return { label, input };
    });
    const apply = (codes: string[]) => {
      languageDialog.close();
      ctx.store.update(st => { st.languages = codes; });
      languageButton.focus();
    };
    languageDialog.replaceChildren(
      h('div', { className: 'lang-heading' }, h('h2', {}, '함께 볼 언어'),
        h('button', { type: 'button', className: 'btn quiet', onclick: () => languageDialog.close() }, '닫기')),
      h('p', {}, '한국어 아래에 표시할 번역을 골라 주세요.'),
      ...choices.map(x => x.label),
      h('div', { className: 'lang-actions' },
        h('button', { type: 'button', className: 'btn', onclick: () => apply([]) }, '한국어만'),
        h('button', { type: 'button', className: 'btn primary', onclick: () => apply(choices.filter(x => x.input.checked).map(x => x.input.value)) }, '적용하기')));
    root.append(languageDialog);
    languageDialog.showModal();
  };
  const renderTools = () => {
    const count = ctx.langs().length;
    languageButton.replaceChildren(iconEl('globe'), count ? '번역 ' + count : '번역 추가');
    tools.replaceChildren(
      ...favoritesOf(s(), features).map(f => h('a', { className: 'btn dash-tool', href: `#/f/${f.id}` }, toolArt(f.icon), f.title.ko)),
      h('a', { className: 'btn dash-tool all', href: '#/tools' }, iconEl('grid'), '도구 모음'),
      h('button', { className: 'btn dash-tool rest', dataset: { action: 'break' }, onclick: () => deps.openBreak(ctx) }, toolArt('cup'), '쉬는 시간'),
      h('a', { className: 'btn quiet dash-tool', href: '#/settings' }, iconEl('gear'), '설정'),
      languageButton, full,
      backupNotice());
  };

  // 백업이 멈췄을 때만 작게 알린다 (알림장 기록 보호)
  const backupNotice = (): Node | string => {
    const b = backupState();
    if (b.state === 'needs-permission')
      return h('button', { className: 'btn quiet dash-tool warn', dataset: { action: 'resume-backup' }, onclick: () => void resumeBackup(ctx) }, '백업 이어 가기');
    if (b.state === 'error' || (b.state === 'ok' && b.at !== null && deps.now().getTime() - b.at > 24 * 3600e3))
      return h('a', { className: 'btn quiet dash-tool warn', href: '#/settings' }, '백업 확인');
    return '';
  };

  const loadWeather = async () => {
    if (!hasSchool()) return;
    const { code } = s().school;
    const got = (await getWeather(s().school, deps.fetch)) ?? 'error';
    if (code !== s().school.code) return; // 그사이 학교를 바꿨다
    weather = got;
    renderTop();
  };
  const loadMeal = async () => {
    const d = deps.now();
    const day = ymd(target(d).day ?? d);
    if (!hasSchool() || day === mealDay) return;
    mealDay = day;
    if (mealData !== 'error') mealData = 'loading';
    renderMeal();
    const { code } = s().school;
    const got = await getMeal(s().school, day, deps.fetch);
    if (mealDay !== day || code !== s().school.code) return;
    mealData = got;
    if (got === 'error') mealDay = ''; // 다음 분에 다시 시도
    renderMeal();
  };

  const loadEvents = async () => {
    const day = ymd(deps.now());
    if (!hasSchool() || day === eventsDay) return;
    eventsDay = day;
    const r = await getSchoolEvents(s().school, s().classroom.grade, day, deps.fetch);
    if (r === 'error') { eventsDay = ''; return; } // 다음 tick에 다시 시도
    schoolEvents = r;
    renderAll(); // 쉬는 날을 알게 되면 다음 수업일이 달라진다
    loadMeal();
  };

  const renderAll = () => { renderTop(); renderNow(); if (!editing) renderMsg(); renderTT(); renderMeal(); renderTools(); };
  renderAll();
  loadWeather();
  loadMeal();
  loadEvents();

  // 1초마다 보되 분이 바뀔 때만 다시 그린다. 한마디·매주 안내는 내용이 달라졌을 때만(자정, 낮 12시, 수업 끝)
  const minuteOf = (d: Date) => `${ymd(d)} ${hm(d)}`;
  let shown = minuteOf(deps.now());
  const tick = setInterval(() => {
    const d = deps.now();
    if (minuteOf(d) === shown) return;
    shown = minuteOf(d);
    renderTop(); renderNow(); renderTT(); renderTools();
    if (!editing && msgKey(d) !== shownMsg) renderMsg();
    loadMeal(); loadEvents();
    if (weather === 'error') loadWeather();
  }, 1e3);
  const wx = setInterval(loadWeather, 30 * 60e3);
  let lastSchool = s().school.code;
  let lastGrade = s().classroom.grade;
  const unsub = ctx.store.subscribe((st: Settings) => {
    if (st.school.code !== lastSchool || st.classroom.grade !== lastGrade) { lastGrade = st.classroom.grade; schoolEvents = []; eventsDay = ''; loadEvents(); }
    if (st.school.code !== lastSchool) { lastSchool = st.school.code; mealDay = ''; weather = 'loading'; mealData = 'loading'; loadWeather(); loadMeal(); }
    renderAll();
    loadMeal(); // 하루만 바꾸기로 보여 줄 날이 달라졌을 수 있다
  });

  // 창 크기나 글꼴이 바뀌면 글자 크기를 다시 맞춘다
  const refit = () => { fitNow(); fitMsg(); fitTT(); fitMeal(); };
  window.addEventListener('resize', refit);
  document.fonts?.addEventListener('loadingdone', refit);
  window.addEventListener(BACKUP_EVENT, renderTools);
  return () => { closeBig(); window.removeEventListener('resize', refit); document.fonts?.removeEventListener('loadingdone', refit); clearInterval(tick); clearInterval(wx); unsub(); window.removeEventListener(BACKUP_EVENT, renderTools); root.remove(); };
}

