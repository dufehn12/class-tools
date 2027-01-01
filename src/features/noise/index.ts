// 조용히 화면: 교실 소리에 따라 그림이 바뀐다. 교사용 막대, 목소리 단계 표지, 오늘·이번 주 조용했던 시간
import type { AppContext, FeatureModule } from '../../core/registry';
import type { Stage, Translatable } from '../../core/types';
import { h } from '../../core/dom';
import { readTool, writeTool } from '../../core/tools';
import { holdWakeLock } from '../../core/wakeLock';
import { startMic as realStartMic, MicError, type MicErrorKind, type MicHandle } from './mic';
import { Smoother, NOISE_SMOOTHING, stageFor, displayNumber, calibrateThreshold, VOICE_LEVELS, clampLevel, levelThreshold } from './meter';
import { QuietClock, freshDay, localDay, fmtDuration, parseWeek, weekDates } from './quiet';
import { BREATH_MS, BREATHS, FOCUS_MINUTES, breathAt, focusLeft, startFocus, tickFocus, type Focus } from './focus';
import { formatRemaining } from '../break/schedule';
import { THEMES, themeById } from './themes';
import { albumCard, clearBag, keeperFor, openAlbum } from './album';
import { noiseAsset } from './themes/types';
import { renderMulti } from '../../i18n/multi';
import { iconEl } from '../../ui/icons';
import { button, openDialog, segmented } from '../../ui/tool';
import './themes/themes.css';
import './noise.css';

const CALIB_MS = 5000;
const SHUSH_MS = 4000; // 「쉿!」을 누르면 이만큼 3단계로 반응한다
const IDLE_MS = 5000; // 마우스·키를 이만큼 안 쓰면 교사용 막대가 흐려진다
const ASK_MS = 600; // 마이크가 이보다 늦게 켜지면 허용을 기다리는 중으로 보고 설명을 띄운다
const SAVE_MS = 30000; // 오늘 조용했던 시간을 이만큼마다 저장
const STAGE_CAP = { full: 3, gentle: 2, still: 0 } as const; // 시끄러울 때 장면이 올라갈 수 있는 끝 단계
const QUIET_LABEL: Record<string, string> = {
  reader: '조용히 책 읽은 시간', lake: '호수가 잔잔했던 시간', fireflies: '반딧불이 머문 시간',
  flower: '꽃이 자란 시간', dragon: '용이 푹 잔 시간',
  moon: '별을 찾은 시간', dino: '화석을 찾은 시간',
};
const CALIB_FAIL = {
  silent: ['소리가 거의 안 들어와요', '마이크를 확인한 뒤 다시 눌러 주세요.'],
  loud: ['지금은 시끄러워요', '조용할 때 다시 눌러 주세요.'],
  few: ['측정이 모자라요', '다시 눌러 주세요.'],
} as const;

const MESSAGES: Record<MicErrorKind, [string, string]> = {
  denied: ['마이크를 허용해 주세요', '주소창 왼쪽의 자물쇠 아이콘을 눌러 마이크를 "허용"으로 바꿔 주세요.'],
  nomic: ['마이크를 찾을 수 없어요', '마이크가 연결되어 있는지 확인해 주세요.'],
  unsupported: ['이 브라우저에서는 마이크를 쓸 수 없어요', 'Chrome이나 Edge로 열어 주세요.'],
};

const THUMB: Record<string, string> = {
  reader: 'reader-thumb.webp', lake: 'lake2-thumb.webp', fireflies: 'fireflies2-thumb.webp', flower: 'flower2-thumb.webp', dragon: 'dragon-0.webp',
  moon: 'moon-thumb.webp', dino: 'dino-thumb.webp',
};
const T = {
  levels: [
    { ko: '조용히', tr: { ru: 'Тишина', vi: 'Im lặng' } },
    { ko: '속삭임', tr: { ru: 'Шёпотом', vi: 'Nói thì thầm' } },
    { ko: '모둠 이야기', tr: { ru: 'Разговор в группе', vi: 'Nói trong nhóm' } },
    { ko: '발표', tr: { ru: 'Выступление', vi: 'Phát biểu' } },
  ],
  quiet: { ko: '조용히 해 주세요', tr: { ru: 'Тише, пожалуйста', vi: 'Hãy giữ im lặng nhé' } },
  voice: { ko: '평소 목소리로 이야기해 주세요', tr: { ru: 'Поговорите обычным голосом', vi: 'Hãy nói chuyện bằng giọng bình thường' } },
  focus: { ko: '집중 시간', tr: { ru: 'Время тишины', vi: 'Giờ tập trung' } },
  focusEnd: { ko: '집중 시간이 끝났어요', tr: { ru: 'Время тишины закончилось', vi: 'Hết giờ tập trung rồi' } },
  breathIn: { ko: '천천히 들이쉬어요', tr: { ru: 'Медленно вдохни', vi: 'Hít vào từ từ' } },
  breathOut: { ko: '천천히 내쉬어요', tr: { ru: 'Медленно выдохни', vi: 'Thở ra từ từ' } },
  breathEnd: { ko: '마음이 편안해졌어요', tr: { ru: 'Теперь мы спокойны', vi: 'Lòng mình bình yên rồi' } },
  goal: { ko: '목표 달성!', tr: { ru: 'Цель достигнута!', vi: 'Đạt mục tiêu rồi!' } },
} satisfies Record<string, Translatable | Translatable[]>;

// 여러 단추 중 고른 것 표시 (다시 그리지 않아 초점이 그대로 있다)
function markPicked(box: HTMLElement, value: string) {
  for (const b of box.querySelectorAll<HTMLElement>('[data-value]')) {
    b.classList.toggle('selected', b.dataset.value === value);
    b.setAttribute('aria-pressed', String(b.dataset.value === value));
  }
}

export function mountNoise(host: HTMLElement, ctx: AppContext, deps = { startMic: realStartMic }): () => void {
  let disposed = false;
  let mic: MicHandle | null = null;
  let smoother: Smoother | null = null;
  let noMic = false;
  let shushUntil = 0;
  let raf = 0;
  let attempt = 0;
  const release = holdWakeLock();
  const cfg = () => ctx.store.get().noise;

  const root = h('div', { className: 'noise' });
  const scene = h('div', { className: 'noise-scene' });
  // 달 기지·공룡 박물관: 모은 것을 저장하고 오른쪽 작은 판과 도감에 보여 준다
  let closeAlbum = () => {};
  const find = albumCard(ctx, () => { closeAlbum = openAlbum(ctx, themeById(cfg().theme).id, () => makeTheme(true)); });
  const mountTheme = () => {
    const { id, create } = themeById(cfg().theme);
    const made = create(scene, keeperFor(ctx, id, () => find.render(id)));
    find.render(id);
    return made;
  };
  let theme = mountTheme();
  const makeTheme = (clear = false) => {
    theme.destroy(); // 모으던 것을 저장한 뒤에 비운다
    if (clear) clearBag(ctx, themeById(cfg().theme).id);
    theme = mountTheme();
    shown = -1; // 새 장면에 지금 단계를 바로 알린다
  };

  // 왼쪽 위: 아이들이 보는 목소리 단계 표지. 누르거나 막대·숫자 키 0~3으로 바꾼다
  const levelBtn = h('button', { type: 'button', className: 'noise-level', title: '누르거나 숫자 키 0~3으로 바꿔요' });
  const levelPick = segmented('목소리 단계', VOICE_LEVELS.map((_, i) => [String(i), String(i)] as const), '', v => setLevel(Number(v)));
  levelPick.querySelectorAll('button').forEach((b, i) => { b.title = `${VOICE_LEVELS[i].name} (숫자 키 ${i})`; b.setAttribute('aria-label', `${i}단계 ${VOICE_LEVELS[i].name}`); });
  const renderLevel = () => {
    const lv = clampLevel(cfg().level);
    levelBtn.replaceChildren(h('b', {}, String(lv)), renderMulti(T.levels[lv], ctx.langs()));
    levelBtn.dataset.level = String(lv);
    markPicked(levelPick, String(lv));
  };
  const setLevel = (n: number) => { ctx.store.update(s => { s.noise.level = clampLevel(n); }); renderLevel(); };
  levelBtn.onclick = () => setLevel((clampLevel(cfg().level) + 1) % 4);
  renderLevel();

  // 오른쪽 위: 오늘 조용했던 시간과 목표
  const clock = new QuietClock(freshDay(cfg().today, localDay(new Date())));
  const goalLabel = h('span', { className: 'noise-goal-label' });
  const goalTime = h('b', { className: 'noise-goal-time' });
  const goalFill = h('i');
  const goalBar = h('span', { className: 'noise-goal-bar' }, goalFill);
  const week = h('div', { className: 'noise-week' });
  week.setAttribute('role', 'img');
  const weekly = h('details', { className: 'noise-weekly' }, h('summary', {}, '이번 주'), week);
  const goal = h('div', { className: 'noise-goal' }, goalLabel, goalTime, goalBar, weekly);
  const renderGoalLabel = () => { goalLabel.textContent = QUIET_LABEL[themeById(cfg().theme).id] ?? '조용히 한 시간'; };
  renderGoalLabel();
  let shownSec = -1;
  const renderGoal = () => {
    const sec = Math.floor(clock.day.quietSec);
    if (sec === shownSec) return;
    shownSec = sec;
    const goalMin = cfg().goalMin;
    goal.classList.toggle('done', clock.day.done);
    goalTime.textContent =
      clock.day.done ? `${fmtDuration(sec)} · 목표 달성!` : goalMin > 0 ? `${fmtDuration(sec)} / ${goalMin}분` : fmtDuration(sec);
    goalBar.hidden = goalMin <= 0;
    goalFill.style.width = `${Math.min(100, (sec / (goalMin * 60)) * 100)}%`;
    goal.title = clock.day.bestSec >= 60 ? `가장 오래 이어서 ${fmtDuration(clock.day.bestSec)}` : '';
  };
  // 이번 주 월~금 막대 5개. 가장 긴 막대(적어도 목표 시간)를 끝까지로 본다
  const weekNow = () => {
    const w = readTool(ctx, 'noise-week', raw => parseWeek(raw, clock.day.date));
    const sec = Math.floor(clock.day.quietSec);
    if (sec > 0 && weekDates(clock.day.date).includes(clock.day.date)) w[clock.day.date] = sec;
    return w;
  };
  const renderWeek = () => {
    const w = weekNow();
    const full = Math.max(60, cfg().goalMin * 60, ...Object.values(w));
    const days = weekDates(clock.day.date).map((date, i) => ({ date, name: '월화수목금'[i], sec: w[date] ?? 0 }));
    week.replaceChildren(...days.map(d => {
      const bar = h('i');
      bar.style.height = `${(d.sec / full) * 100}%`;
      return h('span', { className: `noise-week-day${d.date === clock.day.date ? ' today' : ''}`, title: `${d.name}요일 ${fmtDuration(d.sec)}` },
        h('span', { className: 'noise-week-track' }, bar), d.name);
    }));
    week.setAttribute('aria-label', `이번 주 조용했던 시간: ${days.map(d => `${d.name} ${fmtDuration(d.sec)}`).join(', ')}`);
  };
  const saveDay = () => {
    const today = localDay(new Date());
    if (clock.day.date !== today) { clock.day = freshDay(clock.day, today); shownSec = -1; }
    const day = { ...clock.day };
    ctx.store.update(s => { s.noise.today = day; });
    writeTool(ctx, 'noise-week', weekNow());
    renderWeek();
  };
  const saveTimer = setInterval(saveDay, SAVE_MS);

  // 소리 막대: 설정에서 켜면 늘 보인다
  const meter = h('div', { className: 'noise-meter', hidden: !cfg().showNumber });
  const fill = h('i', { className: 'noise-meter-fill' });
  const line = h('i', { className: 'noise-meter-line' });
  const num = h('span', { className: 'noise-number' });
  meter.append(fill, line, num);

  // 맨 위 한 줄: 교사용 막대 (쉿! · 목소리 단계 · 장면 · 소리 맞추기와 민감도)
  const shush = () => { shushUntil = performance.now() + SHUSH_MS; };
  const shushBtn = button('쉿!', shush, { kind: 'primary', action: 'shush' });
  shushBtn.title = 'H 키나 리모컨 앞·뒤 키로도 돼요';
  const setTheme = (id: string) => {
    if (id === themeById(cfg().theme).id) return;
    theme.destroy();
    ctx.store.update(s => { s.noise.theme = id; });
    theme = mountTheme();
    shown = -1; // 새 장면에 지금 단계를 바로 알린다
    renderGoalLabel();
    markPicked(themePick, id);
  };
  const themePick = h('div', { className: 'noise-themes', role: 'group', ariaLabel: '장면' }, ...THEMES.map(t => {
    const b = h('button', { type: 'button', title: t.title.ko, dataset: { value: t.id }, onclick: () => setTheme(t.id) },
      h('img', { src: noiseAsset(THUMB[t.id]), alt: '' }));
    b.setAttribute('aria-label', t.title.ko);
    return b;
  }));
  markPicked(themePick, themeById(cfg().theme).id);
  const calibBtn = button('교실 소리 맞추기', () => startCalib(), { action: 'calibrate' });
  calibBtn.title = '5초 조용히, 5초 평소 목소리로 교실 소리를 재서 시끄러움 기준을 맞춰요';
  // 오른쪽일수록 민감하게: 값은 기준(dB)의 부호를 뒤집은 것
  const slider = h('input', { type: 'range', min: '10', max: '60', step: '1', value: String(-cfg().thresholdDb), ariaLabel: '소리 민감도',
    title: '소리 민감도 (막대가 너무 쉽게 차면 왼쪽, 잘 안 오르면 오른쪽)' });
  slider.oninput = () => ctx.store.update(s => { s.noise.thresholdDb = -Number(slider.value); });
  const sens = h('label', { className: 'noise-sens' }, '둔하게', slider, '민감하게');
  const micBtn = button('마이크 켜기', () => void start(), { icon: 'mic', action: 'mic' });
  const focusBtn = button('집중', () => (focus ? endFocus(false) : pickFocus()), { icon: 'timer', action: 'focus' });
  const breathBtn = button('숨 고르기', () => startBreath(), { action: 'breath', title: '숨 고르기: 다 같이 다섯 번 천천히 숨 쉬어요 (40초)' });
  const settings = h('details', { className: 'noise-options' },
    h('summary', {}, '장면·소리 설정'),
    h('div', { className: 'noise-options-panel' }, themePick, sens, calibBtn));
  const dismiss = (e: Event) => {
    if (!settings.contains(e.target as Node)) settings.open = false;
  };
  document.addEventListener('pointerdown', dismiss);
  settings.addEventListener('keydown', e => {
    if (e.key === 'Escape' && settings.open) {
      e.stopPropagation(); settings.open = false; settings.querySelector('summary')!.focus();
    }
  });
  themePick.addEventListener('click', () => { settings.open = false; });
  calibBtn.addEventListener('click', () => { settings.open = false; });
  const bar = h('div', { className: 'noise-bar', role: 'toolbar', ariaLabel: '선생님 도구' },
    shushBtn, focusBtn, breathBtn, h('span', { className: 'noise-bar-group' }, '목소리', levelPick), settings, micBtn);
  // 마우스로 누른 단추에 초점이 남아 막대가 계속 떠 있거나 Space로 다시 눌리지 않게 한다
  bar.addEventListener('click', e => { if (e.detail > 0) (document.activeElement as HTMLElement | null)?.blur(); });

  // 5초 동안 마우스·키를 안 쓰면 막대가 흐려진다 (키보드 초점이 막대 안에 있으면 CSS가 그대로 둔다)
  let idleTimer: ReturnType<typeof setTimeout> | undefined;
  const wakeBar = () => {
    root.classList.remove('idle');
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => root.classList.add('idle'), IDLE_MS);
  };
  for (const type of ['pointermove', 'pointerdown', 'keydown'] as const) document.addEventListener(type, wakeBar);
  wakeBar();

  const renderMeter = (db: number, thresholdDb: number) => {
    const n = displayNumber(db);
    fill.style.width = `${Math.min(100, n)}%`;
    line.style.left = `${Math.min(100, displayNumber(thresholdDb))}%`;
    meter.dataset.state = db >= thresholdDb ? 'loud' : db >= thresholdDb - 10 ? 'near' : 'ok';
    num.textContent = `약 ${n}`;
  };

  // 집중 시간: 정한 시간 동안 남은 시간을 왼쪽에 크게 보여 준다
  let focus: Focus | null = null;
  const focusTime = h('b', { role: 'timer' });
  const focusFill = h('i');
  const focusBox = h('div', { className: 'noise-focus', hidden: true }, renderMulti(T.focus, ctx.langs()), focusTime, h('span', { className: 'noise-goal-bar' }, focusFill));
  const drawFocus = () => {
    focusBox.hidden = !focus;
    focusBtn.replaceChildren(iconEl(focus ? 'close' : 'timer'), focus ? '집중 끝내기' : '집중');
    focusBtn.title = focus ? '집중 시간 그만두기' : '정한 시간 동안 조용히 집중해요';
  };
  const beginFocus = (min: number) => { focus = startFocus(min, performance.now()); drawFocus(); paintFocus(performance.now()); };
  const paintFocus = (now: number) => {
    if (!focus) return;
    const left = focusLeft(focus, now), text = formatRemaining(left);
    if (focusTime.textContent !== text) { focusTime.textContent = text; focusFill.style.width = `${left / focus.totalMs * 100}%`; }
  };
  const endFocus = (done: boolean) => {
    const f = focus;
    focus = null;
    drawFocus();
    if (!f || !done) return;
    const min = Math.round(f.totalMs / 60e3);
    showMsg('mint', iconEl('star', 'noise-msg-icon'), renderMulti(T.focusEnd, ctx.langs(), 'noise-say'),
      h('p', {}, noMic || !mic ? `${min}분 동안 함께 집중했어요` : `${min}분 가운데 ${focusText(f.quietMs)} 동안 조용했어요`),
      btns(button('확인', hideMsg, { kind: 'primary', icon: 'check', action: 'focus-ok' }), button('한 번 더', () => { hideMsg(); beginFocus(min); }, { icon: 'undo', action: 'focus-again' })));
    saveDay();
  };
  const focusText = (ms: number) => { const s = Math.round(ms / 1000), m = Math.floor(s / 60); return [m ? `${m}분` : '', s % 60 || !m ? `${s % 60}초` : ''].filter(Boolean).join(' '); };
  let closePick = () => {};
  const pickFocus = () => {
    closePick = openDialog('몇 분 동안 집중할까요?', h('p', { className: 'hint' }, '남은 시간이 크게 보이고, 끝나면 조용했던 시간을 알려 줘요. 소리는 나지 않아요.'),
      h('div', { className: 'row' }, ...FOCUS_MINUTES.map(m => button(`${m}분`, () => { closePick(); beginFocus(m); }, { action: `focus-${m}` }))),
      h('div', { className: 'actions' }, button('취소', () => closePick(), { kind: 'quiet' })));
  };
  drawFocus();

  // 숨 고르기: 커졌다 작아지는 원을 따라 다 같이 숨 쉰다
  let breath: ReturnType<typeof setInterval> | undefined;
  const startBreath = () => {
    cancelCalib();
    const ball = h('div', { className: 'noise-breath' }), say = h('div', {}), count = h('span', {});
    ball.append(count);
    showMsg('sky', ball, say, btns(button('그만하기', hideMsg, { action: 'breath-stop' })));
    let at = -1;
    const step = () => {
      const b = breathAt(++at * BREATH_MS);
      if (!b) {
        showMsg('mint', iconEl('check', 'noise-msg-icon'), renderMulti(T.breathEnd, ctx.langs(), 'noise-say'));
        noteTimer = setTimeout(hideMsg, 4000);
        return;
      }
      ball.classList.toggle('in', b.phase === 'in');
      count.textContent = `${b.round} / ${BREATHS}`;
      say.replaceChildren(renderMulti(b.phase === 'in' ? T.breathIn : T.breathOut, ctx.langs(), 'noise-say'));
    };
    void ball.offsetWidth; // 작은 원에서 시작해 커지게
    step();
    breath = setInterval(step, BREATH_MS);
  };

  const alertEdge = h('div', { className: 'noise-alert', ariaHidden: 'true' });
  const msg = h('div', { className: 'noise-msg', hidden: true });
  root.append(scene, alertEdge, bar, h('div', { className: 'noise-left' }, levelBtn, focusBox), h('div', { className: 'noise-side' }, goal, meter, find.el), msg);
  host.append(root);

  // 화면을 덮는 안내 한 장. tone = 면 색
  let noteTimer: ReturnType<typeof setTimeout> | null = null;
  const hideMsg = () => {
    clearInterval(breath);
    breath = undefined;
    if (noteTimer !== null) { clearTimeout(noteTimer); noteTimer = null; }
    msg.hidden = true;
  };
  const showMsg = (tone: string, ...kids: (Node | string)[]) => {
    hideMsg();
    msg.replaceChildren(h('div', { className: `noise-card hand focal ${tone}`, role: 'status' }, ...kids));
    msg.hidden = false;
  };
  const useWithoutMic = () => { noMic = true; root.classList.add('no-mic'); hideMsg(); };
  const withoutBtn = () => button('마이크 없이 쓰기', useWithoutMic, { action: 'no-mic' });
  const btns = (...b: Node[]) => h('div', { className: 'noise-msg-btns' }, ...b);
  const WITHOUT_HINT = '마이크 없이 쓰면 시끄러울 때 선생님이 「쉿!」 단추(H 키)로 알려 줘요.';

  const showAsk = () => showMsg('sky', iconEl('mic', 'noise-msg-icon'), h('h2', {}, '마이크를 켜고 있어요'),
    h('p', {}, '주소창 아래에 창이 뜨면 "허용"을 눌러 주세요.'), btns(withoutBtn()),
    h('small', {}, '소리 크기만 재요. 녹음하거나 어디로 보내지 않아요.'));
  const showError = (kind: MicErrorKind) => {
    const [title, sub] = MESSAGES[kind];
    showMsg('pink', iconEl('mic', 'noise-msg-icon'), h('h2', {}, title), h('p', {}, sub),
      btns(button('다시 시도', () => void start(), { kind: 'primary' }), withoutBtn()), h('small', {}, WITHOUT_HINT));
  };

  // '교실 소리 맞추기': 5초 조용히, 5초 평소 목소리. 0.1초마다 재서 시끄러움 기준을 정한다
  let calib: { iv: ReturnType<typeof setInterval>; to: ReturnType<typeof setTimeout> } | null = null;
  const cancelCalib = () => {
    if (calib) { clearInterval(calib.iv); clearTimeout(calib.to); calib = null; }
  };
  const stopCalib = () => { cancelCalib(); hideMsg(); };
  const startCalib = () => {
    if (!mic || calib) return;
    const m = mic;
    const quiet: number[] = [];
    const voice: number[] = [];
    let phase = quiet;
    const count = h('div', { className: 'noise-count' });
    const step = (n: 1 | 2) => {
      count.textContent = '5';
      showMsg(n === 1 ? 'sky' : 'butter', h('div', { className: 'noise-step' }, iconEl(n === 1 ? 'mute' : 'chat'), `교실 소리 맞추기 ${n} / 2`),
        renderMulti(n === 1 ? T.quiet : T.voice, ctx.langs(), 'noise-say'), count, btns(button('그만두기', stopCalib)));
    };
    const fail = (reason: keyof typeof CALIB_FAIL) => showMsg('pink', iconEl('mic', 'noise-msg-icon'), h('h2', {}, CALIB_FAIL[reason][0]), h('p', {}, CALIB_FAIL[reason][1]),
      btns(button('다시 재기', startCalib, { kind: 'primary' }), button('닫기', hideMsg)), h('small', {}, '지금 기준은 그대로 두었어요.'));
    step(1);
    const iv = setInterval(() => {
      phase.push(m.readDbfs());
      count.textContent = String(Math.max(1, Math.ceil((CALIB_MS - phase.length * 100) / 1000)));
    }, 100);
    const finish = () => {
      cancelCalib();
      const r = calibrateThreshold(quiet, voice);
      if (!r.ok) return fail(r.reason);
      ctx.store.update(st => { st.noise.thresholdDb = r.thresholdDb; });
      slider.value = String(-r.thresholdDb);
      showMsg('mint', iconEl('check', 'noise-msg-icon'), h('h2', {}, '기준을 맞췄어요'), h('p', {}, '우리 교실 소리에 맞춰 반응해요'));
      noteTimer = setTimeout(hideMsg, 2500);
    };
    const to = setTimeout(() => {
      const first = calibrateThreshold(quiet);
      if (!first.ok) { cancelCalib(); return fail(first.reason); }
      phase = voice;
      step(2);
      calib!.to = setTimeout(finish, CALIB_MS);
    }, CALIB_MS);
    calib = { iv, to };
  };

  const celebrate = () => {
    showMsg('butter', iconEl('star', 'noise-msg-icon'), renderMulti(T.goal, ctx.langs(), 'noise-say'), h('p', {}, `우리 반이 오늘 ${cfg().goalMin}분 동안 조용히 했어요`));
    noteTimer = setTimeout(hideMsg, 6000);
    saveDay();
  };

  // 한 루프가 마이크·「쉿!」·목표 시간을 모두 맡는다
  let last = performance.now();
  let shown: Stage | -1 = -1;
  const tick = (now: number) => {
    const dt = Math.max(0, Math.min(now - last, 1000)); // 탭이 숨었다 돌아와도 한꺼번에 쌓지 않게
    last = now;
    const n = cfg();
    const thresholdDb = levelThreshold(n.thresholdDb, n.level);
    let raw: Stage = 0;
    if (mic && smoother) {
      const db = smoother.update(mic.readDbfs(), dt);
      raw = stageFor(db, thresholdDb);
      renderMeter(db, thresholdDb);
    }
    if (now < shushUntil) raw = 3;
    if (mic || noMic) {
      const stage = Math.min(raw, STAGE_CAP[n.loud] ?? 3) as Stage;
      if (stage !== shown) theme.setStage((shown = stage));
      alertEdge.classList.toggle('on', n.alertBorder && raw >= 2);
      if (focus && !breath) tickFocus(focus, dt, raw <= 1);
      if (breath === undefined && clock.tick(dt / 1000, raw <= 1 && !calib, n.goalMin)) celebrate(); // 숨 고르기는 끊지 않는다
      renderGoal();
    }
    if (focus) {
      paintFocus(now);
      if (!breath && !calib && focusLeft(focus, now) === 0) endFocus(true);
    }
    raf = requestAnimationFrame(tick);
  };
  renderGoal();
  renderWeek();
  raf = requestAnimationFrame(tick);

  // 탭이 숨어 있던 동안의 옛 평균을 버리고 돌아온 지금 소리부터 다시 잰다
  const onVisible = () => {
    if (document.hidden) return;
    last = performance.now();
    if (mic && smoother) {
      smoother.value = mic.readDbfs();
      num.textContent = `약 ${displayNumber(smoother.value)}`;
    }
  };
  document.addEventListener('visibilitychange', onVisible);

  const onKey = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement | null;
    if (e.isComposing || e.ctrlKey || e.altKey || e.metaKey || t?.closest?.('input:not([type=range]), textarea, select, [contenteditable]')) return;
    if (e.key === 'Escape' && calib) { stopCalib(); return; }
    if (e.key === 'Escape' && breath) { hideMsg(); return; }
    if (['0', '1', '2', '3'].includes(e.key)) { setLevel(Number(e.key)); e.preventDefault(); }
    else if (e.code === 'KeyH' || e.key === 'PageUp' || e.key === 'PageDown') { shush(); e.preventDefault(); }
  };
  document.addEventListener('keydown', onKey);

  let askTimer: ReturnType<typeof setTimeout> | undefined;
  async function start() {
    const my = ++attempt; // 허용을 기다리는 사이 다시 누르면 앞의 것은 버린다
    noMic = false;
    root.classList.remove('no-mic');
    hideMsg();
    const ask = setTimeout(showAsk, ASK_MS);
    askTimer = ask;
    try {
      const m = await deps.startMic({ bandFilter: cfg().bandFilter });
      if (disposed || my !== attempt) return m.stop();
      clearTimeout(ask);
      hideMsg();
      mic = m;
      noMic = false;
      root.classList.remove('no-mic');
      smoother = new Smoother({ ...NOISE_SMOOTHING, initial: m.readDbfs() });
      last = performance.now();
      num.textContent = `약 ${displayNumber(smoother.value)}`;
      m.onEnd?.(() => {
        if (disposed) return;
        cancelCalib();
        m.stop();
        mic = null;
        showError('nomic');
      });
    } catch (e) {
      // 기다리는 동안 '마이크 없이 쓰기'를 골랐으면 그대로 둔다
      if (!disposed && my === attempt && !noMic) showError(e instanceof MicError ? e.kind : 'unsupported');
    } finally {
      clearTimeout(ask);
    }
  }
  void start();

  return () => {
    document.removeEventListener('pointerdown', dismiss);
    disposed = true;
    cancelAnimationFrame(raf);
    cancelCalib();
    hideMsg();
    closePick();
    closeAlbum();
    clearTimeout(askTimer);
    clearTimeout(idleTimer);
    for (const type of ['pointermove', 'pointerdown', 'keydown'] as const) document.removeEventListener(type, wakeBar);
    clearInterval(saveTimer);
    saveDay();
    document.removeEventListener('visibilitychange', onVisible);
    document.removeEventListener('keydown', onKey);
    mic?.stop();
    release();
    theme.destroy();
  };
}

export default { mount: (el, ctx) => mountNoise(el, ctx) } satisfies FeatureModule;
