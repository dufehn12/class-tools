// 첫 화면의 날씨·급식을 화면 가득 크게 보는 창
import type { AppContext } from '../core/registry';
import { h } from '../core/dom';
import { renderMulti } from '../i18n/multi';
import { allergenName, watchedAllergens } from '../data/allergens';
import { dustFace, iconEl, weatherIcon } from '../ui/icons';
import { dustPic, weatherPic } from '../ui/pics';
import { button } from '../ui/tool';
import { ymd } from './day';
import { DUST_LABEL, WEATHER_LABEL, dustGrade, getMealWeek, weatherKind, type Meal, type Weather } from './data';
import { hoursLeft, weatherTips } from './tips';

type Fetch = Parameters<typeof getMealWeek>[2];
const DAYS = ['월', '화', '수', '목', '금'];
const TITLE = {
  weather: { ko: '오늘 날씨', tr: { ru: 'Погода сегодня', vi: 'Thời tiết hôm nay' } },
  meal: { ko: '급식', tr: { ru: 'Школьный обед', vi: 'Bữa trưa ở trường' } },
};
const html = (s: string) => { const t = document.createElement('template'); t.innerHTML = s.trim(); return t.content.firstElementChild!; };

// Esc나 [닫기]로 닫힌다. 반환값 = 닫기
function openBig(cls: string, title: Node, body: HTMLElement): () => void {
  const before = document.activeElement as HTMLElement | null;
  const close = () => { view.remove(); document.removeEventListener('keydown', onKey, true); before?.focus?.(); };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  const x = button('닫기', close, { icon: 'close', action: 'close-big' });
  const view = h('div', { className: `big-view ${cls}`, role: 'dialog', ariaModal: 'true' }, h('header', {}, title, x), body);
  document.addEventListener('keydown', onKey, true);
  document.body.append(view);
  x.focus();
  return close;
}

export function openWeather(ctx: AppContext, w: Weather, now: Date): () => void {
  const langs = ctx.langs();
  const kind = weatherKind(w.code), g = dustGrade(w.pm10, w.pm25);
  const hours = hoursLeft(w, now, ymd(now));
  const step = hours.length > 8 ? 2 : 1;
  const wx = (k: typeof kind) => weatherPic(k, () => html(weatherIcon(k)));
  const dust = g === null ? '' : h('span', { className: `dash-dust g${g}` }, dustPic(g, () => html(dustFace(g))), `미세먼지 ${DUST_LABEL[g]}`);
  const tips = weatherTips(w, now, ymd(now));
  // 지금 눈이 내리면 오후 비 예보보다 빙판 안내를 먼저 보여 준다.
  if (kind === 'snow') tips.sort((a, b) => Number(b.icon === 'snow') - Number(a.icon === 'snow'));
  const tipList = h('ul', { className: 'big-tips' }, ...tips.map(t =>
    h('li', { className: 'hand' }, t.icon === 'snow' ? wx('snow') : iconEl(t.icon), renderMulti(t, langs))));
  const pages = h('div', { className: 'weather-advice' }, tipList);
  // 번역을 함께 보면 한 장에 한 안내만 보여 긴 문장도 끝까지 읽을 수 있게 한다.
  const perPage = langs.length ? 1 : 2;
  if (tips.length > perPage) {
    let page = 0;
    const total = Math.ceil(tips.length / perPage);
    const more = button('', () => { page = (page + 1) % total; draw(); }, { action: 'next-tip' });
    const draw = () => {
      [...tipList.children].forEach((li, i) => { (li as HTMLElement).hidden = Math.floor(i / perPage) !== page; });
      more.textContent = `다음 안내  ${page + 1} / ${total}`;
    };
    tipList.setAttribute('aria-live', 'polite');
    pages.append(more);
    draw();
  }
  return openBig('big-weather', renderMulti(TITLE.weather, langs, 'big-title'), h('div', { className: 'big-body' },
    h('div', { className: 'big-now' }, wx(kind), h('b', {}, `${w.temp}°`),
      h('div', { className: 'big-now-side' }, h('span', {}, WEATHER_LABEL[kind]), h('span', {}, `가장 높을 때 ${w.max}°, 가장 낮을 때 ${w.min}°`), dust)),
    pages,
    hours.length ? h('ol', { className: 'big-hours' }, ...hours.filter((_, i) => i % step === 0).map(x => h('li', {}, h('span', {}, `${x.h}시`), wx(weatherKind(x.code)), h('b', {}, `${x.temp}°`),
      h('small', {}, x.pop >= 30 ? `비·눈 ${x.pop}%` : '')))) : ''));
}

// 음식 이름 + 우리 반이 살펴보는 알레르기
export function dishItem(meal: Meal, i: number, watch: number[]): HTMLElement {
  const hit = (meal.codes?.[i] ?? []).filter(n => watch.includes(n));
  return h('li', hit.length ? { className: 'allergy' } : {}, h('span', {}, meal.dishes[i]), ...(hit.length ? [' ', h('b', { title: '알레르기 표시' }, hit.map(allergenName).join('·'))] : []));
}
// 살펴볼 번호를 골랐는데 급식표에 번호가 하나도 없으면, 안전하다고 잘못 알지 않게 알린다
export const noCodes = (meal: Meal, watch: number[]) => watch.length > 0 && !(meal.codes ?? []).some(c => c.length);

export function openMeal(ctx: AppContext, day: Date, fetchFn: Fetch): () => void {
  const monday = new Date(day.getFullYear(), day.getMonth(), day.getDate() - ((day.getDay() + 6) % 7));
  const dates = DAYS.map((_, i) => new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i));
  let pick = ymd(day);
  let week: Record<string, Meal> | 'error' | null = null;
  const tabs = h('div', { className: 'big-days' });
  const box = h('div', { className: 'big-meal-box hand' });
  const draw = () => {
    tabs.replaceChildren(...dates.map((d, i) => {
      const b = h('button', { type: 'button', className: ymd(d) === pick ? 'selected' : '', dataset: { mealDay: ymd(d) }, onclick: () => { pick = ymd(d); draw(); } },
        h('b', {}, DAYS[i]), h('span', {}, `${d.getMonth() + 1}/${d.getDate()}`));
      b.setAttribute('aria-pressed', String(ymd(d) === pick));
      return b;
    }));
    if (!week) return box.replaceChildren(h('p', {}, '불러오는 중…'));
    if (week === 'error') return box.replaceChildren(h('p', {}, '급식을 불러오지 못했어요'));
    const meal = week[pick], watch = watchedAllergens(ctx.store.get());
    if (!meal) return box.replaceChildren(h('p', {}, '이날은 급식이 없어요'));
    box.replaceChildren(h('ul', { className: meal.dishes.length > 6 ? 'many' : '' }, ...meal.dishes.map((_, i) => dishItem(meal, i, watch))),
      h('footer', {}, meal.kcal ? h('span', {}, `${meal.kcal} kcal`) : '',
        noCodes(meal, watch) ? h('b', {}, '급식표에 알레르기 번호가 없어요. 급식 안내문을 확인해 주세요.')
          : watch.length ? h('span', {}, `알레르기 살펴보기: ${watch.map(allergenName).join(', ')}`) : ''));
  };
  draw();
  void getMealWeek(ctx.store.get().school, ymd(monday), fetchFn).then(r => { week = r; draw(); });
  return openBig('big-meal', renderMulti(TITLE.meal, ctx.langs(), 'big-title'), h('div', { className: 'big-body' }, tabs, box));
}
