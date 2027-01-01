import '../../ui/classroom.css';
// 시계 공부: 바늘을 끌어 돌려 보기, 몇 시인지 읽기, 시각에 맞게 바늘 놓기
import type { AppContext, FeatureModule } from '../../core/registry';
import type { Translatable } from '../../core/types';
import type { Rnd } from '../../core/roster';
import { h } from '../../core/dom';
import { readTool, writeTool } from '../../core/tools';
import { renderMulti } from '../../i18n/multi';
import { button, segmented, soundButton, toolFrame } from '../../ui/tool';
import { playSound } from '../../ui/sound';
import { bindKeys } from '../score/keys';
import { angles, nextQuiz, parseClock, readKo, stepBy, timeText, turnHour, turnMinute, type Mode, type Step } from './model';
import '../../ui/foot.css';
import './clock.css';

const T = {
  what: { ko: '몇 시일까요?', tr: { ru: 'Который час?', vi: 'Mấy giờ rồi?' } },
  set: { ko: '바늘을 맞춰 보세요', tr: { ru: 'Поставь стрелки', vi: 'Hãy chỉnh kim đồng hồ' } },
  right: { ko: '맞았어요!', tr: { ru: 'Правильно!', vi: 'Đúng rồi!' } },
  again: { ko: '조금 더 돌려 볼까요?', tr: { ru: 'Попробуй ещё', vi: 'Thử xoay thêm nhé' } },
  short: { ko: '짧은바늘은 시', tr: { ru: 'Короткая — часы', vi: 'Kim ngắn chỉ giờ' } },
  long: { ko: '긴바늘은 분', tr: { ru: 'Длинная — минуты', vi: 'Kim dài chỉ phút' } },
} satisfies Record<string, Translatable>;

const point = (deg: number, r: number) => [Math.sin(deg * Math.PI / 180) * r, -Math.cos(deg * Math.PI / 180) * r].map(n => n.toFixed(1));

function faceSvg(minutes: boolean): SVGSVGElement {
  const ticks = Array.from({ length: 60 }, (_, i) => {
    const [x1, y1] = point(i * 6, 176), [x2, y2] = point(i * 6, i % 5 ? 168 : 160);
    return `<path d="M${x1} ${y1}L${x2} ${y2}" class="${i % 5 ? 'tick' : 'tick big'}"/>`;
  }).join('');
  const nums = Array.from({ length: 12 }, (_, i) => {
    const [x, y] = point((i + 1) * 30, 134), [mx, my] = point((i + 1) * 30, 200);
    return `<text x="${x}" y="${y}" class="num">${i + 1}</text>${minutes ? `<text x="${mx}" y="${my}" class="min">${((i + 1) * 5) % 60}</text>` : ''}`;
  }).join('');
  const t = document.createElement('template');
  t.innerHTML = `<svg class="clock-face" viewBox="-220 -220 440 440" role="img">
    <circle r="180" class="dial"/>${ticks}${nums}
    <g class="hand-hour" data-hand="hour"><path d="M0 12V-70" class="grab"/><path d="M0 12V-66" class="line"/><path d="M-9 -65H9L0 -84Z" fill="var(--hour)"/></g>
    <g class="hand-minute" data-hand="minute"><path d="M0 16V-113" class="grab"/><path d="M0 16V-112" class="line"/><path d="M-6 -111H6L0 -125Z" fill="var(--minute)"/></g>
    <circle r="11" class="pin"/></svg>`;
  return t.content.firstElementChild as SVGSVGElement;
}

export function mountClock(el: HTMLElement, ctx: AppContext, deps: { now: () => Date; rnd: Rnd } = { now: () => new Date(), rnd: Math.random }): () => void {
  const s = readTool(ctx, 'clock', parseClock);
  const save = () => writeTool(ctx, 'clock', s);
  const { root, bar, stage } = toolFrame('clock', 'clock', '시계 공부', ctx);
  let quiz = -1;       // 지금 문제의 시각
  let shown = false;   // 읽기: 정답을 보였는지
  let result: 'right' | 'again' | null = null; // 맞추기: 확인한 결과
  let paint = () => {};
  let go = () => {};
  let dragging: 'hour' | 'minute' | null = null;

  const canTurn = () => s.mode !== 'read';
  const setAt = (t: number) => { if (t !== s.at) { s.at = t; result = null; paint(); } };

  function newQuiz() {
    quiz = nextQuiz(s.step, quiz, deps.rnd);
    shown = false; result = null;
    s.at = s.mode === 'read' ? quiz : 0;
    // 맞추기 문제가 12시면 처음부터 맞아 있으므로 다른 곳에서 시작한다
    if (s.mode === 'set' && quiz === 0) s.at = 180;
    paint();
  }

  function build() {
    bar.replaceChildren(
      segmented('활동', [['free', '돌려 보기'], ['read', '시각 읽기'], ['set', '바늘 맞추기']] as const, s.mode, (v: Mode) => { s.mode = v; save(); start(); }),
      segmented('단위', [['60', '몇 시'], ['30', '30분'], ['5', '5분'], ['1', '1분']] as const, String(s.step) as '60', v => { s.step = Number(v) as Step; save(); start(); }),
      soundButton(ctx));

    const face = faceSvg(s.minutes);
    const hands = { hour: face.querySelector('.hand-hour')!, minute: face.querySelector('.hand-minute')! };
    const degAt = (e: PointerEvent) => {
      const r = face.getBoundingClientRect();
      return Math.atan2(e.clientX - (r.left + r.width / 2), -(e.clientY - (r.top + r.height / 2))) * 180 / Math.PI;
    };
    const turn = (e: PointerEvent) => setAt(dragging === 'hour' ? turnHour(degAt(e), s.step) : turnMinute(s.at, degAt(e), s.step));
    face.addEventListener('pointerdown', e => {
      if (!canTurn() || e.button) return;
      // 바늘을 잡으면 그 바늘, 숫자판을 누르면 긴바늘이 따라온다. '몇 시' 단위에서는 짧은바늘만 움직인다
      const on = (e.target as Element).closest<SVGElement>('[data-hand]')?.dataset.hand as 'hour' | 'minute' | undefined;
      dragging = s.step === 60 ? 'hour' : on ?? 'minute';
      face.setPointerCapture?.(e.pointerId);
      turn(e);
    });
    face.addEventListener('pointermove', e => { if (dragging) turn(e); });
    const drop = () => { if (dragging) { dragging = null; if (s.mode === 'free') save(); } };
    face.addEventListener('pointerup', drop);
    face.addEventListener('pointercancel', drop);

    const side = h('div', { className: 'clock-side' });
    side.setAttribute('role', 'status');
    const main = button('', () => go(), { kind: 'primary', action: 'go' });
    const skip = button('다른 문제', newQuiz, { icon: 'redo', action: 'skip' });
    const nudge = (label: string, step: number, dir: 1 | -1, action: string) =>
      button(label, () => { setAt(step === 60 ? (s.at + dir * 60 + 720) % 720 : stepBy(s.at, step, dir)); if (s.mode === 'free') save(); }, { icon: dir > 0 ? 'plus' : 'minus', action });
    const nudges = h('div', { className: 'clock-nudges' },
      h('div', { className: 'hour' }, nudge('1시간', 60, -1, 'hour-minus'), nudge('1시간', 60, 1, 'hour-plus')),
      ...(s.step === 60 ? [] : [h('div', { className: 'minute' }, nudge(`${s.step}분`, s.step, -1, 'min-minus'), nudge(`${s.step}분`, s.step, 1, 'min-plus'))]));
    const minutes = h('input', { type: 'checkbox', checked: s.minutes, dataset: { field: 'minutes' }, onchange: () => { s.minutes = minutes.checked; save(); build(); } });
    const foot = h('div', { className: 'foot' }, h('label', {}, minutes, '분 숫자 보이기'));
    if (s.mode === 'free') foot.append(button('지금 시각', () => { const d = deps.now(); setAt((d.getHours() % 12) * 60 + d.getMinutes()); save(); }, { icon: 'timer', action: 'now' }));
    foot.append(h('span', { className: 'foot-note' }, s.mode === 'free' ? '바늘을 마우스로 끌어 돌려요' : 'Space 키로도 넘어가요'));

    stage.replaceChildren(
      h('div', { className: 'clock-main' },
        h('div', { className: `clock-box hand focal ${canTurn() ? 'turn' : ''}` }, face),
        h('div', { className: `clock-panel hand ${s.mode}` }, side, ...(canTurn() ? [nudges] : []), ...(s.mode === 'free' ? [] : [h('div', { className: 'clock-go' }, main, skip)]))),
      foot);

    paint = () => {
      const a = angles(s.at);
      hands.hour.setAttribute('transform', `rotate(${a.hour})`);
      hands.minute.setAttribute('transform', `rotate(${a.minute})`);
      const hidden = s.mode === 'read' && !shown;
      face.setAttribute('aria-label', hidden ? '시계 문제' : `시계 ${timeText(s.at).ko}`);
      const time = (t: number) => [renderMulti(timeText(t), ctx.langs(), 'clock-time'), h('p', { className: 'clock-read' }, readKo(t))];
      if (s.mode === 'free') side.replaceChildren(...time(s.at),
        h('div', { className: 'clock-key' }, renderMulti(T.short, ctx.langs(), 'hour'), renderMulti(T.long, ctx.langs(), 'minute')));
      if (s.mode === 'read') {
        side.replaceChildren(...(shown ? time(quiz) : [renderMulti(T.what, ctx.langs(), 'clock-ask')]));
        main.textContent = shown ? '다음 문제' : '정답 보기';
        skip.style.visibility = shown ? 'hidden' : '';
      }
      if (s.mode === 'set') {
        side.replaceChildren(...time(quiz), renderMulti(result === 'right' ? T.right : result === 'again' ? T.again : T.set, ctx.langs(), `clock-say ${result ?? ''}`));
        main.textContent = result === 'right' ? '다음 문제' : '확인하기';
        skip.style.visibility = result === 'right' ? 'hidden' : '';
      }
    };
    go = () => {
      if (s.mode === 'free') return;
      if (s.mode === 'read' ? shown : result === 'right') return newQuiz();
      if (s.mode === 'read') shown = true;
      else result = s.at === quiz ? 'right' : 'again';
      if (result !== 'again') playSound(ctx, 'pop');
      paint();
    };
    paint();
  }

  function start() {
    if (s.mode !== 'free') { quiz = -1; build(); newQuiz(); return; }
    s.at = Math.round(s.at / s.step) * s.step % 720; // 고른 단위의 눈금에 맞춘다
    build();
  }

  start();
  el.replaceChildren(root);
  const unbind = bindKeys(root, () => ({ space: () => go() }));
  return () => { unbind(); el.replaceChildren(); };
}

export default { mount: (el, ctx) => mountClock(el, ctx) } satisfies FeatureModule;
